import { findMessageKey } from "./message-store.mjs";

// Exact texts the server answers with. The browser holds only the reader's language,
// so it cannot find these keys by their Vietnamese message.
export const SERVER_MESSAGE_KEYS = new Map([
  ["Resource already exists", "adminExtra.error.duplicate"],
  ["Database operation failed", "adminExtra.error.database"],
  ["slug must use lowercase letters, numbers and single hyphens", "adminExtra.error.slug"],
  ["timezone must be a valid IANA timezone", "adminExtra.error.timezone"],
  ["endDate must not be before startDate", "adminExtra.error.dateOrder"],
  ["Same-day activity end must be later than its start", "adminExtra.error.interval"],
  ["Activity must stay within the trip date range", "adminExtra.error.tripRange"],
  ["Activity must end on its start date or the following date", "adminExtra.error.duration"],
  ["url must be a valid HTTP or HTTPS URL", "adminExtra.error.url"],
  ["Chỉ owner mới có quyền thay đổi phân quyền", "adminExtra.error.ownerOnly"],
  ["Không tìm thấy yêu cầu chuyến đi", "adminExtra.error.requestMissing"],
  ["Yêu cầu chưa được gắn với lịch trình", "adminExtra.error.requestUnlinked"],
]);
const isAdminKey = (key) => /^(admin[A-Z]|publicSources)/.test(key);

// APIs return human-readable messages, not stable localization codes. Match known
// messages locally; keep Vietnamese diagnostics intact and localize unknown failures.
export function adminErrorMessage(error, t, locale) {
  const message = error?.message || String(error || "");
  if (locale === "vi") return message || t("adminExtra.error.generic");
  const known = SERVER_MESSAGE_KEYS.get(message) ?? findMessageKey(message, isAdminKey);
  if (known) return t(known);
  if (/yêu cầu đang ở trạng thái/.test(message))
    return t("adminExtra.error.requestState");
  const length = message.match(
    /^(\w+) must be a string between (\d+) and (\d+) characters$/,
  );
  if (length) {
    const fields = {
      title: "adminExtra.message209",
      slug: "adminExtra.message166",
      location: "adminExtra.message171",
      label: "adminExtra.message109",
      condition: "adminExtra.message088",
      detail: "adminExtra.message210",
      timezone: "adminExtra.message170",
    };
    return t("adminExtra.error.fieldLength", {
      field: fields[length[1]] ? t(fields[length[1]]) : length[1],
      min: length[2],
      max: length[3],
    });
  }
  return t("adminExtra.error.generic");
}
