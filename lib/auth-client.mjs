// Sign-in and sign-out only ever follow a click, so the auth client is fetched
// then instead of being part of every page.
export const signIn = async (...args) => (await import("next-auth/react")).signIn(...args);
export const signOut = async (...args) => (await import("next-auth/react")).signOut(...args);
