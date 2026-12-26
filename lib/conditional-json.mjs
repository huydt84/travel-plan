import { createHash } from "node:crypto";

/** Identifies a JSON body, so a client that already holds it is not sent it again. */
export const contentVersion = (body) =>
  createHash("sha256").update(JSON.stringify(body)).digest("base64url").slice(0, 22);

/**
 * Answers 304 without a body when `If-None-Match` names the current content.
 * Call it only after authorizing the request. `no-store` stays: these bodies are
 * private, and clients keep the version in memory instead of the browser cache.
 */
export const conditionalJson = (request, body) => {
  const version = contentVersion(body);
  const headers = { "cache-control": "private, no-store", etag: `"${version}"` };
  // A compressing proxy may turn the tag into a weak one: W/"…".
  const known = (request.headers.get("if-none-match") || "").split(",")
    .map((tag) => tag.trim().replace(/^W\//, "").replaceAll('"', ""));
  if (known.includes(version)) return new Response(null, { status: 304, headers });
  return Response.json(body, { headers });
};
