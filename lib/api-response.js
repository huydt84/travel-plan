import { NextResponse } from "next/server";
import { ValidationError } from "./validation";

export function apiError(error) {
  if (error instanceof ValidationError) return NextResponse.json({ error: error.message }, { status: 400 });
  if (error.code === "NOTIFICATION_CURSOR_INVALID") return NextResponse.json({ error: error.message }, { status: 400 });
  if (error.code === "TRIP_NOT_FOUND" || error.code === "SCHEDULE_NOT_FOUND" || error.code === "SOURCE_NOT_FOUND" || error.code === "PLACE_NOT_FOUND" || error.code === "BRANCH_GROUP_NOT_FOUND" || error.code === "BRANCH_NOT_FOUND" || error.code === "SUGGESTION_NOT_FOUND" || error.code === "NOTIFICATION_NOT_FOUND" || error.code === "EXPENSE_NOT_FOUND") {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error.code === "AUTH_REQUIRED") return NextResponse.json({ error: error.message, code: error.code }, { status: 401 });
  if (["TRIP_FORBIDDEN", "TRIP_LEADER_IMMUTABLE"].includes(error.code)) return NextResponse.json({ error: error.message, code: error.code }, { status: 403 });
  if (["TRIP_MEMBER_CONFLICT", "EXPENSE_PAYER_IN_USE", "EXPENSE_ACTIVITY_IN_USE", "EXPENSE_CURRENCY_LOCKED", "SCHEDULE_DELAY_STALE", "SCHEDULE_DELAY_CONFLICT"].includes(error.code)) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
  if (["TRIP_MEMBER_NOT_FOUND"].includes(error.code)) return NextResponse.json({ error: error.message }, { status: 404 });
  if (error.code === "TRIP_MEMBER_UNREGISTERED") return NextResponse.json({ error: error.message, code: error.code, emails: error.emails || [] }, { status: 400 });
  if (error.code === "TRIP_MEMBER_REQUIRED") return NextResponse.json({ error: error.message, code: error.code, emails: error.emails || [] }, { status: 403 });
  if (["EXPENSE_TARGET_INVALID", "EXPENSE_PAYER_INVALID", "EXPENSE_SHARE_INVALID"].includes(error.code)) return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
  if (error.code === "SUGGESTION_FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
  if (error.code === "USER_NOT_FOUND") return NextResponse.json({ error: error.message, code: error.code }, { status: 404 });
  if (error.code === "USER_ROLE_OWNER_IMMUTABLE") return NextResponse.json({ error: error.message }, { status: 403 });
  if (error.code === "TRIP_REQUEST_NOT_FOUND") return NextResponse.json({ error: error.message }, { status: 404 });
  if (error.code === "TRIP_REQUEST_FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
  if (error.code === "TRIP_REQUEST_STATE_CONFLICT") return NextResponse.json({ error: error.message }, { status: 409 });
  if (error.code === "23505") return NextResponse.json({ error: "Resource already exists" }, { status: 409 });
  if (error.code === "23514") return NextResponse.json({ error: error.message }, { status: 400 });
  if (error.code === "INVALID_SOURCE_REFS") return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ error: "Database operation failed" }, { status: 503 });
}
