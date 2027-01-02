import { migrationSql } from "./support.mjs";

export const down = false;

export async function up(pgm) {
  const sql = migrationSql(pgm);
  // Trip Leaders may use the assistant with their own lower limits. The numbers match
  // LEADER_LIMITS in lib/v1/assistant-policy.mjs; a personal setting replaces them.
  await sql`CREATE OR REPLACE FUNCTION assistant_effective_policy(actor TEXT) RETURNS JSONB LANGUAGE plpgsql AS $$
  DECLARE d RECORD; o JSONB; result JSONB; actor_role TEXT; leads BOOLEAN;
  BEGIN
    SELECT * INTO d FROM assistant_policy_defaults WHERE id=TRUE FOR SHARE;
    SELECT policy INTO o FROM assistant_policy_overrides WHERE email=actor;
    SELECT role INTO actor_role FROM users WHERE email=actor FOR SHARE;
    result := d.policy || jsonb_build_object('isOwner',actor=d.owner_email);
    IF actor=d.owner_email THEN
      RETURN result || jsonb_build_object('enabled',true,'daily',null,'weekly',null);
    END IF;
    leads := EXISTS(SELECT 1 FROM trip_participants WHERE user_email=actor AND role='leader');
    result := result || jsonb_build_object('enabled',(COALESCE(actor_role='admin',false) OR leads) AND (d.policy->>'enabled')::BOOLEAN AND COALESCE((o->>'enabled')::BOOLEAN,true));
    IF actor_role IS DISTINCT FROM 'admin' THEN
      result := result || jsonb_build_object('daily',LEAST((d.policy->>'daily')::INTEGER,10),'weekly',LEAST((d.policy->>'weekly')::INTEGER,40));
    END IF;
    IF o IS NOT NULL THEN
      IF o->>'daily' IS DISTINCT FROM 'inherit' THEN result := jsonb_set(result,'{daily}',o->'daily'); END IF;
      IF o->>'weekly' IS DISTINCT FROM 'inherit' THEN result := jsonb_set(result,'{weekly}',o->'weekly'); END IF;
      IF o->>'model' <> 'inherit' THEN result := result || jsonb_build_object('model',o->'model','effort',o->'effort'); END IF;
    END IF;
    RETURN result;
  END; $$`;
  await sql`CREATE OR REPLACE FUNCTION execute_assistant_action_with_membership(p_action_id UUID, actor TEXT, approved_digest TEXT)
    RETURNS JSONB LANGUAGE plpgsql AS $$
    DECLARE v_receipt JSONB; v_role TEXT; v_admin BOOLEAN;
    BEGIN
      v_receipt := execute_assistant_action(p_action_id,actor,approved_digest);
      IF v_receipt ? 'error' THEN RETURN v_receipt; END IF;
      SELECT CASE WHEN LOWER(actor)=(SELECT owner_email FROM assistant_policy_defaults WHERE id=TRUE) THEN 'owner'
        WHEN role='admin' THEN 'admin' ELSE 'member' END INTO v_role FROM users WHERE email=LOWER(actor);
      v_admin := COALESCE(v_role IN ('owner','admin'),false);
      -- Leadership can move between the proposal and its approval. The changed trips are
      -- locked by now, and raising undoes the whole batch.
      IF NOT v_admin AND EXISTS(
        SELECT 1 FROM assistant_actions action CROSS JOIN jsonb_array_elements(action.operations) op
        WHERE action.id=p_action_id AND op->'trip'->>'id' IS NOT NULL AND NOT EXISTS(
          SELECT 1 FROM trip_participants p WHERE p.trip_id=(op->'trip'->>'id')::BIGINT AND p.user_email=LOWER(actor) AND p.role='leader')
      ) THEN RAISE EXCEPTION USING ERRCODE='PA003',MESSAGE='PILOT_FORBIDDEN'; END IF;
      INSERT INTO trip_participants(trip_id,user_email,role,added_by_email,joined_at,last_participated_at)
        SELECT DISTINCT trip.id,LOWER(actor),'leader',LOWER(actor),NOW(),NOW()
        FROM jsonb_array_elements(v_receipt->'resources') resource JOIN trips trip ON trip.id=(resource->>'tripId')::BIGINT
        WHERE NOT EXISTS(SELECT 1 FROM trip_participants participant WHERE participant.trip_id=trip.id AND participant.role='leader')
        ON CONFLICT(trip_id,user_email) DO NOTHING;
      INSERT INTO trip_audit_events(trip_id,trip_slug,trip_title,actor_email,actor_name,actor_role,source,action,entity_type,after_value)
        SELECT DISTINCT trip.id,trip.slug,trip.title,LOWER(actor),COALESCE(user_row.display_name,user_row.name,actor),COALESCE(v_role,'member'),
          'assistant','assistant.batch_applied','assistant_batch',assistant_action.operations
        FROM assistant_actions assistant_action
        CROSS JOIN jsonb_array_elements(v_receipt->'resources') resource
        JOIN trips trip ON trip.id=(resource->>'tripId')::BIGINT
        LEFT JOIN users user_row ON user_row.email=LOWER(actor)
        WHERE assistant_action.id=p_action_id;
      RETURN v_receipt;
    END $$`;
}
