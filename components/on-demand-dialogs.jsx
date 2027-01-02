"use client";

import { onDemand } from "./onDemand";

// Dialogs and editors open only after an action, so their code, styles and
// messages are left out of the first load.
export const ConfirmDialog = onDemand(() => import("./ConfirmDialog").then((module) => module.default));
export const DayMapDialog = onDemand(() => import("./DayMapDialog").then((module) => module.default), ["dialogs"]);
export const DiscardChangesDialog = onDemand(() => import("./admin/DiscardChangesDialog").then((module) => module.default), ["trip", "editor"]);
export const DisplayNameDialog = onDemand(() => import("./DisplayNameDialog").then((module) => module.default), ["dialogs"]);
export const ExpenseDialog = onDemand(() => import("./tracker/ExpenseDialog").then((module) => module.default), ["dialogs"]);
export const InvitationDialog = onDemand(() => import("./InvitationDialog").then((module) => module.default), ["invitations"]);
export const NotificationPanel = onDemand(() => import("./NotificationPanel").then((module) => module.default), ["dialogs"]);
export const PlaceForm = onDemand(() => import("./admin/EditorForms").then((module) => module.PlaceForm), ["trip", "editor"]);
export const ScheduleDelayDialog = onDemand(() => import("./ScheduleDelayDialog").then((module) => module.default), ["dialogs"]);
export const ScheduleForm = onDemand(() => import("./admin/EditorForms").then((module) => module.ScheduleForm), ["trip", "editor"]);
export const ShareTripDialog = onDemand(() => import("./ShareTripDialog").then((module) => module.default), ["dialogs"]);
export const SourceEditorDialog = onDemand(() => import("./admin/SourceEditorDialog").then((module) => module.default), ["trip", "editor"]);
export const SourceForm = onDemand(() => import("./admin/EditorForms").then((module) => module.SourceForm), ["trip", "editor"]);
export const SuggestionComposer = onDemand(() => import("./tracker/SuggestionComposer").then((module) => module.default), ["dialogs"]);
export const TripDateShiftDialog = onDemand(() => import("./TripDateShiftDialog").then((module) => module.default), ["trip", "editor"]);
export const TripForm = onDemand(() => import("./admin/EditorForms").then((module) => module.TripForm), ["trip", "editor"]);
export const TripMembersPanel = onDemand(() => import("./TripMembersPanel").then((module) => module.default), ["dialogs"]);
export const TripPicker = onDemand(() => import("./tracker/TripPicker").then((module) => module.default));
