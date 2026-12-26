import { resolveActiveItinerary } from "./schedule-branching.mjs";

// `itinerary` repeats the backbone and the selected branches, so sending it doubles
// the schedule. The browser derives it with the function the server uses.
export const compactItinerary = ({ itinerary: _derived, ...plan }) => plan;

export const expandItinerary = (plan) => plan && {
  ...plan,
  itinerary: resolveActiveItinerary(plan.backbone, plan.branchGroups),
};
