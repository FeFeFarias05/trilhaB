export const COOKIE_TOKEN = "trilha_token";
export const SESSION_DURATION_SECONDS = 7200;

export interface Session {
  role: "AUDITOR" | "MANAGER";
  region: string | null;
}

export function readSession(token: string): Session | null {
  try {
    const payload: unknown = JSON.parse(
      Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
    );
    if (typeof payload !== "object" || payload === null) return null;
    const { role, region } = payload as {
      role?: unknown;
      region?: unknown;
    };
    if (role !== "AUDITOR" && role !== "MANAGER") return null;
    return { role, region: typeof region === "string" ? region : null };
  } catch {
    return null;
  }
}
