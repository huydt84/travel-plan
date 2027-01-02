import "server-only";

import { getSql } from "./db";
import { formatMinorAmount, parseExpenseAmount, settleExpenses, summarizeExpenses } from "./expense-money.mjs";
import { requireTripAccess } from "./trip-access-repository";

const expenseError = (code, message) => Object.assign(new Error(message), { code });
const emailOf = (value) => String(value || "").trim().toLowerCase();

const actorFields = (viewer) => ({
  email: emailOf(viewer.email),
  name: viewer.displayName || viewer.name || viewer.email,
  role: viewer.isOwner ? "owner" : viewer.isAdmin ? "admin" : "member",
});

const expenseDto = (row, { currency, members, access, viewerEmail }) => ({
  id: String(row.id),
  activityId: String(row.activity_id),
  payer: {
    id: members.find((member) => member.email === row.payer_email)?.id ?? null,
    displayName: row.payer_name,
    ...(access.canManageExpenses ? { email: row.payer_email } : {}),
  },
  // null means everyone on the trip, including people who join later.
  shareIds: row.share_ids?.map(String) ?? null,
  amount: formatMinorAmount(row.amount_minor, currency),
  canEdit: access.canManageExpenses || row.created_by_email === viewerEmail,
  createdBy: { displayName: row.creator_name },
  createdAt: new Date(row.created_at).toISOString(),
  updatedAt: new Date(row.updated_at).toISOString(),
});

const expenseSelect = (sql, tripId) => sql`
  SELECT expense.id,expense.activity_id,expense.payer_email,expense.amount_minor,expense.created_by_email,
    expense.created_at,expense.updated_at,
    COALESCE(payer.display_name,payer.name,expense.payer_email) AS payer_name,
    COALESCE(creator.display_name,creator.name,expense.created_by_email) AS creator_name,
    share.ids AS share_ids,share.emails AS share_emails
  FROM activity_expenses expense
  LEFT JOIN users payer ON payer.email=expense.payer_email
  LEFT JOIN users creator ON creator.email=expense.created_by_email
  LEFT JOIN LATERAL (
    SELECT ARRAY_AGG(participant.member_id ORDER BY participant.member_id) AS ids,
      ARRAY_AGG(participant.user_email ORDER BY participant.member_id) AS emails
    FROM activity_expense_shares row_share
    JOIN trip_participants participant ON participant.trip_id=row_share.trip_id AND participant.user_email=row_share.user_email
    WHERE row_share.expense_id=expense.id
  ) share ON TRUE
  WHERE expense.trip_id=${tripId}
  ORDER BY expense.created_at,expense.id
`;

const readMembers = async (tripId) => (await getSql()`
  SELECT participant.member_id,participant.user_email AS email,participant.role,
    COALESCE(user_row.display_name,user_row.name,participant.user_email) AS display_name
  FROM trip_participants participant
  LEFT JOIN users user_row ON user_row.email=participant.user_email
  WHERE participant.trip_id=${tripId}
  ORDER BY CASE participant.role WHEN 'leader' THEN 0 ELSE 1 END,
    LOWER(COALESCE(user_row.display_name,user_row.name,participant.user_email)),participant.user_email
`).map((row) => ({ id: String(row.member_id), email: row.email, displayName: row.display_name, role: row.role }));

export async function listExpenses(viewer, slug) {
  const access = await requireTripAccess(viewer, slug);
  const { currency } = access.trip;
  const viewerEmail = emailOf(viewer.email);
  const [members, rows] = await Promise.all([readMembers(access.trip.id), expenseSelect(getSql(), access.trip.id)]);
  const expenses = rows.map((row) => ({
    activityId: row.activity_id,
    payerEmail: row.payer_email,
    amountMinor: row.amount_minor,
    shareEmails: row.share_emails,
  }));
  const summary = summarizeExpenses({ currency, members, expenses });
  const settlement = settleExpenses({ currency, members, expenses });
  const withoutEmail = ({ email, ...member }) => ({ ...member, ...(access.canManageExpenses ? { email } : {}) });
  const person = ({ id, displayName }) => ({ id, displayName });
  return {
    currency,
    canManage: access.canManageExpenses,
    canAdd: access.canAddExpenses,
    expenses: rows.map((row) => expenseDto(row, { currency, members, access, viewerEmail })),
    payers: members.map((member) => withoutEmail({ ...person(member), email: member.email, isViewer: member.email === viewerEmail })),
    settlement: settlement.transfers.map(({ from, to, amount }) => ({ from: person(from), to: person(to), amount })),
    summary: {
      ...summary,
      members: summary.members.map((member) => withoutEmail({ ...member, balanceAmount: settlement.balances.get(member.email) })),
    },
  };
}

// Members are named by id; managers may still use an email address.
const resolvePeople = async (tripId, input) => {
  const members = await readMembers(tripId);
  const payer = input.payerId !== undefined
    ? members.find((member) => member.id === input.payerId)
    : input.payerEmail !== undefined ? members.find((member) => member.email === emailOf(input.payerEmail)) : null;
  if (payer === undefined) throw expenseError("EXPENSE_PAYER_INVALID", "Người chi phải là thành viên hiện tại của chuyến đi");
  const shareEmails = input.shareIds?.map((id) => members.find((member) => member.id === id)?.email) ?? [];
  if (shareEmails.includes(undefined)) throw expenseError("EXPENSE_SHARE_INVALID", "Người cùng chia phải là thành viên hiện tại của chuyến đi");
  return { payerEmail: payer?.email ?? null, shareEmails };
};

export async function createExpense(viewer, slug, input) {
  const access = await requireTripAccess(viewer, slug, "addExpenses");
  const actor = actorFields(viewer);
  const parsed = parseExpenseAmount(input.amount, access.trip.currency);
  const [activityRows, { payerEmail, shareEmails }] = await Promise.all([
    getSql()`SELECT id FROM activities WHERE trip_id=${access.trip.id} AND id=${input.activityId}`,
    resolvePeople(access.trip.id, input),
  ]);
  if (!activityRows.length) throw expenseError("EXPENSE_TARGET_INVALID", "Hoạt động hoặc người chi không thuộc chuyến đi này");
  const rows = await getSql()`WITH inserted AS (
      INSERT INTO activity_expenses(trip_id,activity_id,payer_email,amount_minor,created_by_email,updated_by_email)
      VALUES(${access.trip.id},${input.activityId},${payerEmail},${parsed.minor}::BIGINT,${actor.email},${actor.email})
      RETURNING *
    ), shares AS (
      INSERT INTO activity_expense_shares(expense_id,trip_id,user_email)
      SELECT inserted.id,inserted.trip_id,email FROM inserted,UNNEST(${shareEmails}::TEXT[]) email RETURNING user_email
    ), audit AS (
      INSERT INTO trip_audit_events(trip_id,trip_slug,trip_title,actor_email,actor_name,actor_role,source,action,entity_type,entity_id,after_value)
      SELECT trip_id,${access.trip.slug},${access.trip.title},${actor.email},${actor.name},${actor.role},'web','expense.created','expense',id::TEXT,
        jsonb_build_object('activityId',activity_id::TEXT,'payerEmail',payer_email,'amount',${parsed.amount}::TEXT,'currency',${access.trip.currency}::TEXT,'shareEmails',${shareEmails}::TEXT[])
      FROM inserted RETURNING id
    ) SELECT * FROM inserted`;
  return { id: String(rows[0].id) };
}

// Everyone may correct what they entered; managers may correct anything.
const requireEditable = async (access, expenseId, actor) => {
  const [expense] = await getSql()`SELECT created_by_email FROM activity_expenses WHERE id=${expenseId} AND trip_id=${access.trip.id}`;
  if (!expense) throw expenseError("EXPENSE_NOT_FOUND", "Không tìm thấy khoản chi");
  if (!access.canManageExpenses && expense.created_by_email !== actor.email) {
    throw expenseError("TRIP_FORBIDDEN", "Bạn chỉ có thể sửa hoặc xóa khoản chi do mình thêm");
  }
};

export async function updateExpense(viewer, slug, expenseId, input) {
  const access = await requireTripAccess(viewer, slug, "addExpenses");
  const actor = actorFields(viewer);
  await requireEditable(access, expenseId, actor);
  const { payerEmail, shareEmails } = await resolvePeople(access.trip.id, input);
  const replaceShares = input.shareIds !== undefined;
  const parsed = input.amount === undefined ? null : parseExpenseAmount(input.amount, access.trip.currency);
  const rows = await getSql()`WITH target AS (
      SELECT * FROM activity_expenses WHERE id=${expenseId} AND trip_id=${access.trip.id} FOR UPDATE
    ), changed AS (
      UPDATE activity_expenses expense
      SET payer_email=COALESCE(${payerEmail},expense.payer_email),
        amount_minor=COALESCE(${parsed?.minor || null}::BIGINT,expense.amount_minor),
        updated_by_email=${actor.email},updated_at=NOW()
      FROM target
      WHERE expense.id=target.id
      RETURNING expense.*
    ), removed AS (
      DELETE FROM activity_expense_shares share USING target
      WHERE share.expense_id=target.id AND ${replaceShares} AND share.user_email<>ALL(${shareEmails}::TEXT[]) RETURNING share.user_email
    ), added AS (
      INSERT INTO activity_expense_shares(expense_id,trip_id,user_email)
      SELECT target.id,target.trip_id,email FROM target,UNNEST(${shareEmails}::TEXT[]) email
      ON CONFLICT DO NOTHING RETURNING user_email
    ), audit AS (
      INSERT INTO trip_audit_events(trip_id,trip_slug,trip_title,actor_email,actor_name,actor_role,source,action,entity_type,entity_id,before_value,after_value)
      SELECT changed.trip_id,${access.trip.slug},${access.trip.title},${actor.email},${actor.name},${actor.role},'web','expense.updated','expense',changed.id::TEXT,
        jsonb_build_object('payerEmail',target.payer_email,'amount',target.amount_minor),
        jsonb_build_object('payerEmail',changed.payer_email,'amount',changed.amount_minor)
          || CASE WHEN ${replaceShares} THEN jsonb_build_object('shareEmails',${shareEmails}::TEXT[]) ELSE '{}'::JSONB END
      FROM changed,target RETURNING id
    ) SELECT * FROM changed`;
  if (!rows.length) throw expenseError("EXPENSE_NOT_FOUND", "Không tìm thấy khoản chi");
  return { id: String(rows[0].id) };
}

export async function deleteExpense(viewer, slug, expenseId) {
  const access = await requireTripAccess(viewer, slug, "addExpenses");
  const actor = actorFields(viewer);
  await requireEditable(access, expenseId, actor);
  const rows = await getSql()`WITH deleted AS (
      DELETE FROM activity_expenses WHERE id=${expenseId} AND trip_id=${access.trip.id} RETURNING *
    ), audit AS (
      INSERT INTO trip_audit_events(trip_id,trip_slug,trip_title,actor_email,actor_name,actor_role,source,action,entity_type,entity_id,before_value)
      SELECT trip_id,${access.trip.slug},${access.trip.title},${actor.email},${actor.name},${actor.role},'web','expense.deleted','expense',id::TEXT,
        jsonb_build_object('activityId',activity_id::TEXT,'payerEmail',payer_email,'amountMinor',amount_minor)
      FROM deleted RETURNING id
    ) SELECT * FROM deleted`;
  if (!rows.length) throw expenseError("EXPENSE_NOT_FOUND", "Không tìm thấy khoản chi");
}
