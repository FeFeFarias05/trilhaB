import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { bffUrl } from "./config";
import { COOKIE_TOKEN } from "./session";
import type { Result, Workspace } from "./types";

async function readJson(
  path: string,
  notFoundIfMissing = false,
): Promise<unknown> {
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) redirect("/login");
  let response: Response;
  try {
    response = await fetch(`${bffUrl()}${path}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return null;
  }
  if (response.status === 401) redirect("/login?expired=1");
  if (response.status === 404 && notFoundIfMissing) notFound();
  if (!response.ok) return null;
  return response.json().catch(() => null);
}

export async function fetchBff<T>(
  path:
    | "/exceptions"
    | "/pending-items"
    | `/suggestions?state=${"PENDING" | "DECIDED"}`
    | "/extraction/failures",
): Promise<Result<T>> {
  const data = await readJson(path);
  return Array.isArray(data)
    ? { ok: true, data: data as T[] }
    : { ok: false };
}

export async function fetchWorkspace(id: string): Promise<Workspace | null> {
  const data = await readJson(`/exceptions/${id}/workspace`, true);
  return typeof data === "object" &&
    data !== null &&
    "exception" in data &&
    "timeline" in data
    ? (data as Workspace)
    : null;
}
