export async function request(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrf = await fetch("/api/auth/csrf", { credentials: "same-origin" });
    if (!csrf.ok)
      throw new Error("로그인 상태를 확인하지 못했습니다. 다시 시도해주세요.");
    headers.set("X-CSRF-Token", (await csrf.json()).token);
  }
  const r = await fetch("/api" + path, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok)
    throw new Error(data.message || data.error || `요청 실패 (${r.status})`);
  return data;
}
export const jsonPost = (data) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});
