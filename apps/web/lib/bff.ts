import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { bffUrl } from "./config";
import { COOKIE_TOKEN } from "./sessao";
import type { Resultado, Workspace } from "./tipos";

async function lerJson(
  caminho: string,
  ausenteViraNotFound = false,
): Promise<unknown> {
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) redirect("/login");
  let resposta: Response;
  try {
    resposta = await fetch(`${bffUrl()}${caminho}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return null;
  }
  if (resposta.status === 401) redirect("/login?expirou=1");
  if (resposta.status === 404 && ausenteViraNotFound) notFound();
  if (!resposta.ok) return null;
  return resposta.json().catch(() => null);
}

export async function buscarBff<T>(
  caminho:
    | "/exceptions"
    | "/pendencias"
    | `/suggestions?situacao=${"PENDENTE" | "DECIDIDA"}`
    | "/extraction/failures",
): Promise<Resultado<T>> {
  const dados = await lerJson(caminho);
  return Array.isArray(dados)
    ? { ok: true, dados: dados as T[] }
    : { ok: false };
}

export async function buscarWorkspace(id: string): Promise<Workspace | null> {
  const dados = await lerJson(`/exceptions/${id}/workspace`, true);
  return typeof dados === "object" &&
    dados !== null &&
    "excecao" in dados &&
    "linhaDoTempo" in dados
    ? (dados as Workspace)
    : null;
}
