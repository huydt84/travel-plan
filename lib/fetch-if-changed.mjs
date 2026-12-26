/**
 * GET for data the caller already holds. `version` is the last version it saw;
 * resolves to null when that is still current, otherwise to the response to parse.
 */
export async function fetchIfChanged(path, version, options = {}) {
  const headers = new Headers(options.headers);
  if (version) headers.set("if-none-match", `"${version}"`);
  const response = await fetch(path, { ...options, headers, cache: "no-store" });
  return response.status === 304 ? null : response;
}

export const responseVersion = (response) =>
  response.headers.get("etag")?.replace(/^W\//, "").replaceAll('"', "") || null;
