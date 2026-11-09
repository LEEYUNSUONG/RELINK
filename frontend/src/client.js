let csrf;
export async function api(path, options = {}) {
  const method = options.method || "GET";
  if (method !== "GET" && !csrf)
    csrf = await fetch("/api/csrf", { credentials: "include" }).then((r) =>
      r.json(),
    );
  const isFile = options.body instanceof FormData;
  const r = await fetch("/api" + path, {
    credentials: "include",
    ...options,
    headers: {
      ...(method !== "GET" ? { [csrf.headerName]: csrf.token } : {}),
      ...(!isFile && options.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...options.headers,
    },
    body: options.body
      ? isFile
        ? options.body
        : JSON.stringify(options.body)
      : undefined,
  });
  const d = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok)
    throw Object.assign(
      new Error(
        d?.error || "요청을 처리하지 못했어요. 잠시 후 다시 시도해주세요.",
      ),
      { fields: d?.fields || {}, status: r.status },
    );
  return d;
}

export function resetCsrf() {
  csrf = null;
}
