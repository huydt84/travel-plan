import { findMessageKey, hasMessage } from "./message-store.mjs";

// Exact texts the server answers with. The browser holds only the reader's language,
// so it cannot find these keys by their Vietnamese message.
export const SERVER_MESSAGE_KEYS = new Map([
  ["Hãy kết nối lại Gmail để tiếp tục gửi lời rủ.", "invitationsExtra.reconnectHelp"],
  ["Bạn chưa có quyền gửi lời rủ", "invitationsExtra.permissionRequired"],
  ["Mỗi người nhận phải có địa chỉ email hợp lệ", "invitationsExtra.invalidEmail"],
  ["Tiêu đề email phải có từ 1 đến 200 ký tự", "invitationsExtra.subjectLength"],
  ["Nội dung email phải có từ 2 đến 10000 ký tự", "invitationsExtra.bodyLength"],
  ["Không thể gửi lời rủ lúc này", "invitationsExtra.sendError"],
  ["Bạn đã dùng 20 lượt gửi trong 24 giờ.", "invitationsExtra.quotaExhausted"],
]);
const isInvitationKey = (key) => typeof key === "string" && key.startsWith("invitationsExtra.");

// Translate feedback at render time, preserving exact Vietnamese server messages.
export function invitationErrorText(t, locale, error, fallback) {
  if (!error) return "";
  const raw = typeof error === "string" ? error : error.message;
  const key = isInvitationKey(raw) && hasMessage(raw)
    ? raw
    : SERVER_MESSAGE_KEYS.get(raw) ?? findMessageKey(raw, isInvitationKey);
  if (key) return t(key);
  const partial = /^Đã gửi (\d+) lời rủ; (\d+) email gửi lỗi\. Kiểm tra lịch sử bên dưới trước khi thử lại\.$/.exec(raw);
  if (partial) return t("invitationsExtra.partialDelivery", { sent: partial[1], failed: partial[2] });
  return locale === "vi" && raw ? raw : t(fallback);
}
