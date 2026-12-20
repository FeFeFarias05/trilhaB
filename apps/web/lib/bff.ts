import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { bffUrl } from "./config";
import { COOKIE_TOKEN } from "./sessao";
import type { Resultado } from "./tipos";

export async function buscarBff<T>(caminho: "/exceptions" | "/pendencias"): Promise<Resultado<T>> {
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) redirect("/login");
  const base = bffUrl();
  let resposta: Response;
  try {
    resposta = await fetch(`${base}${caminho}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return { ok: false };
  }
  if (resposta.status === 401) redirect("/login?expirou=1");
  if (!resposta.ok) return { ok: false };
  try {
    const dados: unknown = await resposta.json();
    return Array.isArray(dados) ? { ok: true, dados: dados as T[] } : { ok: false };
  } catch {
    return { ok: false };
  }
}
