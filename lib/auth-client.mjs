import { deleteOfflineTrip } from "./offline-trip.mjs";

// Sign-in and sign-out only ever follow a click, so the auth client is fetched
// then instead of being part of every page.
export const signIn = async (...args) => (await import("next-auth/react")).signIn(...args);
export const signOut = async (...args) => {
  // The saved trip must not outlive the session on a shared device.
  await deleteOfflineTrip({ signingOut: true }).catch(() => {});
  return (await import("next-auth/react")).signOut(...args);
};
