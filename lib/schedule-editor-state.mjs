const scheduleFields = ["startDate", "start", "endDate", "end", "displayEnd", "type", "icon", "title", "detail"];

const normalizeReservationContacts = (contacts = []) => Array.isArray(contacts)
  ? contacts.map((contact) => ({
      name: contact?.name ?? "",
      phone: contact?.phone ?? "",
      link: contact?.link ?? "",
    }))
  : [];

export function normalizeScheduleRefs(refs = []) {
  if (!Array.isArray(refs)) return [];
  return [...new Set(refs.filter((ref) => Number.isInteger(ref) && ref > 0))].sort((a, b) => a - b);
}

export function scheduleDraftFrom(values = {}) {
  return {
    id: values.id == null ? null : String(values.id),
    branchId: values.branchId == null ? null : String(values.branchId),
    ...Object.fromEntries(scheduleFields.map((field) => [field, values[field] ?? ""])),
    refs: normalizeScheduleRefs(values.refs),
    reservationContacts: normalizeReservationContacts(values.reservationContacts),
    fixedTime: values.fixedTime ?? null,
  };
}

export function createScheduleEditor(values = {}) {
  const initial = scheduleDraftFrom(values);
  return {
    key: values.editorKey || initial.id || "new",
    initial,
    values: { ...initial, refs: [...initial.refs], reservationContacts: initial.reservationContacts.map((contact) => ({ ...contact })) },
  };
}

export function scheduleEditorIsDirty(editor) {
  if (!editor) return false;
  const current = scheduleDraftFrom(editor.values);
  return scheduleFields.some((field) => current[field] !== editor.initial[field])
    || current.fixedTime !== editor.initial.fixedTime
    || current.refs.length !== editor.initial.refs.length
    || current.refs.some((ref, index) => ref !== editor.initial.refs[index])
    || JSON.stringify(current.reservationContacts) !== JSON.stringify(editor.initial.reservationContacts);
}
