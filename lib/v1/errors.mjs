import { policyDatabaseFault } from "./assistant-policy.mjs";
export class AssistantFault extends Error {
  constructor(code, message, { status = 400, retryable = false, details = null } = {}) {
    super(message);
    this.name = "AssistantFault";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.details = details;
  }
}

export const assistantFault = (error) => {
  if (error instanceof AssistantFault) return error;
  const policyFault = policyDatabaseFault(error);
  if (policyFault) return policyFault;
  if (error?.code === "23505") {
    return new AssistantFault("TURN_IN_PROGRESS", "Cuộc trò chuyện đang xử lý một yêu cầu khác", { status: 409, retryable: true });
  }
  return new AssistantFault("ASSISTANT_UNAVAILABLE", "Trợ lý tạm thời không khả dụng", { status: 503, retryable: true });
};

export function assertPilotActor(actor) {
  if (!actor?.email || !(actor.isAdmin || actor.leadsTrips)) {
    throw new AssistantFault("PILOT_FORBIDDEN", "Trợ lý chỉ dành cho owner, admin và Leader của chuyến đi.", { status: 403 });
  }
  return {
    email: actor.email.trim().toLowerCase(),
    name: actor.name || actor.email.split("@")[0],
    role: actor.isOwner ? "owner" : actor.isAdmin ? "admin" : "leader",
    isOwner: Boolean(actor.isOwner),
    // Anyone who is not an admin reaches only the trips they lead.
    isAdmin: Boolean(actor.isAdmin),
    leadsTrips: Boolean(actor.leadsTrips),
  };
}
