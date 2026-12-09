export async function api<T = Record<string, unknown>>(url: string, method = "POST", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    /* empty */
  }
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error ?? "Request failed") as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}
