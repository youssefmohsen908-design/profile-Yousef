// Same-origin requests: the session lives in an HttpOnly cookie, never in JavaScript.
export async function api(path: string, options: RequestInit = {}) {
    const csrf = document.cookie.match(/(?:^|; )csrf=([a-f0-9]+)/)?.[1] || "";
    const r = await fetch("/api/v1" + path, { ...options, credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", "X-Requested-With": "portfolio", "X-CSRF-Token": csrf, ...(options.headers as Record<string, string> || {}) } });
    const d = await r.json().catch(() => ({ detail: "Unexpected response" }));
    if (!r.ok)
        throw Object.assign(new Error(d.detail || "Request failed"), { status: r.status });
    return d;
}
export function safeUrl(u: unknown): string | undefined {
    return typeof u === "string" && /^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(u) ? u : undefined;
}
