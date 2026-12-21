export function sameOrigin(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  const source = headers.get("origin");
  if (source === null) return true;
  try {
    return new URL(source).host === headers.get("host");
  } catch {
    return false;
  }
}
