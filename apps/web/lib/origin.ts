export function mesmaOrigem(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  const origem = headers.get("origin");
  if (origem === null) return true;
  try {
    return new URL(origem).host === headers.get("host");
  } catch {
    return false;
  }
}
