export const COOKIE_TOKEN = "trilha_token";
export const DURACAO_SESSAO_SEGUNDOS = 7200;

export interface Sessao {
  papel: "AUDITOR" | "GESTOR";
  regional: string | null;
}

export function lerSessao(token: string): Sessao | null {
  try {
    const payload: unknown = JSON.parse(
      Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
    );
    if (typeof payload !== "object" || payload === null) return null;
    const { papel, regional } = payload as {
      papel?: unknown;
      regional?: unknown;
    };
    if (papel !== "AUDITOR" && papel !== "GESTOR") return null;
    return { papel, regional: typeof regional === "string" ? regional : null };
  } catch {
    return null;
  }
}
