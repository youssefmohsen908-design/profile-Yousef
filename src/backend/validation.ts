// Pure input validation. No imports, so the unit tests can load this file directly.
export class Fail extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}
export const str = (v: unknown, min: number, max: number) => {
    if (typeof v !== "string" || v.trim().length < min || v.length > max)
        throw new Fail(422, "Invalid input");
    return v.trim();
};
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
// Allow-list validation: unknown fields and javascript: links are rejected.
const TEXT: Record<string, number> = { title: 300, title_ar: 300, kind: 100, category: 100, label: 150, platform: 40, description: 5000, description_ar: 5000 };
const LINKS = ["url", "image", "video", "google_play_url", "app_store_url"], BOOLS = ["pinned", "google_play_enabled", "app_store_enabled", "no_order"];
export const NEEDS: Record<string, string> = { projects: "title", experience: "title", articles: "title", socials: "url", skills: "title", certificates: "title", services: "title", story: "title", photos: "image" };
export const safeLink = (v: unknown, mail = false) => typeof v === "string" && v.length <= 2000 && (v === "" || v === "#" || (!/[\x00-\x20\\]/.test(v) && (/^\/(?!\/)/.test(v) || /^https?:\/\/[^/]+/i.test(v) || (mail && /^mailto:[^@]+@/i.test(v)))));
export function clean(section: string, data: any) {
    if (!data || typeof data !== "object")
        throw new Fail(422, "Invalid input");
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
        if (["id", "likes", "liked"].includes(k))
            continue;
        if (k === "images" && Array.isArray(v) && v.length <= 12 && v.every(x => safeLink(x)))
            out[k] = v;
        else if (BOOLS.includes(k) && typeof v === "boolean")
            out[k] = v;
        else if (Object.hasOwn(TEXT, k) && typeof v === "string" && v.length <= TEXT[k])
            out[k] = v.trim();
        else if (LINKS.includes(k) && safeLink(typeof v === "string" ? v.trim() : v, section === "socials"))
            out[k] = (v as string).trim();
        else
            throw new Fail(422, "Invalid field: " + k.slice(0, 40));
    }
    if (!out[NEEDS[section]])
        throw new Fail(422, `Field '${NEEDS[section]}' is required`);
    return out;
}

/** Keeps digits only (Arabic digits included) so one number cannot be written two ways. */
export const normalizePhone = (value: string) => value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, "")
    .replace(/^00/, "");
