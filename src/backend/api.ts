import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { q, locked, checkPassword, hashPassword } from "./db";
import { hasProfanity } from "./moderation";
import seed from "./seed.json";
import { Fail, str, isEmail, clean, NEEDS, normalizePhone } from "./validation";
import { upload, file, prune } from "./files";
import { seal, open } from "./crypto";

const env = process.env,
    site = (env.SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
    secure = site.startsWith("https://");

const now = () => Math.floor(Date.now() / 1000);

function mac(v: string) {
    if (!env.SECRET_KEY || env.SECRET_KEY.length < 32)
        throw new Error("SECRET_KEY must be 32+ characters");
    return createHmac("sha256", env.SECRET_KEY).update(v).digest("hex");
}

const same = (a: string, b: string) =>
    a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const DUMMY = hashPassword("not-a-real-password");

const cookie = (r: Request, n: string) =>
    r.headers.get("cookie")
        ?.split(/;\s*/)
        .find((x) => x.startsWith(n + "="))
        ?.slice(n.length + 1) || "";

const setCookie = (n: string, v: string, extra = "") =>
    `${n}=${v}; Path=/api; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}${extra}`;

const ip = (r: Request) =>
    r.headers.get("x-real-ip") ||
    r.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ||
    "unknown";

const json = (
    d: unknown,
    status = 200,
    headers: [string, string][] = []
) =>
    Response.json(d, {
        status,
        headers: [
            ["Cache-Control", "no-store"],
            ["X-Content-Type-Options", "nosniff"],
            ...headers,
        ],
    });

const csrfCookie = (v: string, extra = "") =>
    `csrf=${v}; Path=/; SameSite=Strict${secure ? "; Secure" : ""}${extra}`;

const signedOut = (): [string, string][] => [
    ["Set-Cookie", setCookie("admin_session", "", "; Max-Age=0")],
    ["Set-Cookie", csrfCookie("", "; Max-Age=0")],
];

const log = (event: string, data: Record<string, unknown> = {}) =>
    console.log(JSON.stringify({ time: new Date().toISOString(), event, ...data }));

async function allow(key: string, limit: number, window: number) {
    const k = mac("rate:" + key);
    return locked(k, async (c) => {
        await c.query("DELETE FROM rate_events WHERE at < ?", [now() - 86400]);
        const [r]: any = await c.query(
            "SELECT COUNT(*) AS n FROM rate_events WHERE k=? AND at>?",
            [k, now() - window]
        );
        if (r[0].n >= limit)
            return false;
        await c.query("INSERT INTO rate_events(k,at) VALUES (?,?)", [k, now()]);
        return true;
    });
}

async function limit(
    key: string,
    n: number,
    window: number,
    message = "Too many requests. Please try again later."
) {
    if (!(await allow(key, n, window)))
        throw new Fail(429, message);
}

async function body(r: Request): Promise<any> {
    const parts: Uint8Array[] = [];
    let size = 0;
    if (r.body)
        for await (const p of r.body as any) {
            size += p.length;
            if (size > 100000)
                throw new Fail(413, "Request too large");
            parts.push(p);
        }
    try {
        const d = JSON.parse(Buffer.concat(parts).toString() || "{}");
        if (d && typeof d === "object")
            return d;
    }
    catch {}
    throw new Fail(422, "Invalid input");
}

export async function content(visitor = "") {
    const out: any = { profile: { ...seed.profile } };
    for (const s of Object.keys(NEEDS))
        out[s] = [];

    const likes: any[] = await q(
        "SELECT article_id,COUNT(*) AS n,SUM(visitor=?) AS mine FROM likes GROUP BY article_id",
        [visitor]
    );

    for (const row of await q<any[]>("SELECT * FROM content ORDER BY id")) {
        const data = JSON.parse(row.data);
        if (row.section === "profile")
            Object.assign(out.profile, data);
        else if (Object.hasOwn(NEEDS, row.section)) {
            const l = likes.find((x) => x.article_id === row.id);
            out[row.section].push({
                ...data,
                id: row.id,
                ...(row.section === "articles"
                    ? {
                          likes: Number(l?.n || 0),
                          liked: Number(l?.mine || 0) > 0,
                          pinned: !!data.pinned,
                      }
                    : {}),
            });
        }
    }

    out.articles.sort(
        (a: any, b: any) =>
            Number(b.pinned) - Number(a.pinned) || b.id - a.id
    );
    return out;
}

async function requireAdmin(r: Request) {
    const token = cookie(r, "admin_session");
    const rows: any[] = token
        ? await q(
              "SELECT a.id,a.email FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token_hash=? AND s.expires_at>?",
              [mac(token), now()]
          )
        : [];
    if (!rows[0])
        throw new Fail(401, "Authentication required");
    if (
        !["GET", "HEAD"].includes(r.method) &&
        !same(r.headers.get("x-csrf-token") || "", mac("csrf:" + token))
    )
        throw new Fail(403, "Session check failed. Sign in again.");
    return rows[0];
}

async function sendMail(subject: string, text: string) {
    const { BREVO_API_KEY: key, BREVO_SENDER_EMAIL: from, SECURITY_EMAIL: to } = env;
    if (!key || !from || !to) {
        console.error("Email is not configured");
        return false;
    }
    try {
        const r = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            signal: AbortSignal.timeout(10000),
            headers: { "api-key": key, "content-type": "application/json" },
            body: JSON.stringify({
                sender: {
                    name: env.BREVO_SENDER_NAME || "Portfolio Security",
                    email: from,
                },
                to: [{ email: to }],
                subject,
                textContent: text,
            }),
        });
        return r.ok;
    }
    catch {
        return false;
    }
}

const details = (r: Request, email: string) =>
    `Account: ${email}\nTime: ${new Date().toISOString()}\nIP: ${ip(r)}\nBrowser: ${(
        r.headers.get("user-agent") || ""
    ).slice(0, 200)}`;

const alert = async (subject: string, text: string) => {
    if (await allow("alerts", 20, 3600))
        await sendMail(subject, text);
};

async function auth(r: Request, action: string) {
    if (action === "me")
        return json({ email: (await requireAdmin(r)).email });
    if (r.method !== "POST")
        throw new Fail(404, "Not found");

    if (action === "logout" || action === "logout-all") {
        await requireAdmin(r);
        if (action === "logout-all")
            await q("DELETE FROM sessions");
        else
            await q("DELETE FROM sessions WHERE token_hash=?", [
                mac(cookie(r, "admin_session")),
            ]);
        log(action);
        return json({ ok: true }, 200, signedOut());
    }

    const b = await body(r);

    if (action === "password") {
        const admin = await requireAdmin(r);
        await limit("password:" + admin.id, 5, 900);
        const [row] = await q<any[]>(
            "SELECT password_hash FROM admins WHERE id=?",
            [admin.id]
        );
        str(b.current, 1, 200);
        str(b.password, 14, 200);
        if (!checkPassword(b.current, row.password_hash))
            throw new Fail(400, "Current password is incorrect");
        await q("UPDATE admins SET password_hash=? WHERE id=?", [
            hashPassword(b.password),
            admin.id,
        ]);
        // Every device is signed out, including this one.
        await q("DELETE FROM sessions");
        await alert("Admin password changed", details(r, admin.email));
        return json({ ok: true }, 200, signedOut());
    }

    if (action === "login") {
        const email = str(b.email, 3, 190).toLowerCase(),
            password = str(b.password, 1, 200) && b.password;
        await limit("login-ip:" + ip(r), 20, 900);
        await limit("login-pair:" + ip(r) + ":" + email, 10, 900);
        await limit("login-email:" + email, 50, 900);
        const [admin] = await q<any[]>(
            "SELECT * FROM admins WHERE email=?",
            [email]
        );
        const valid = checkPassword(password, admin?.password_hash || DUMMY);
        if (!admin || !valid) {
            log("login_failed", { ip: ip(r) });
            await alert("Failed admin login", details(r, email));
            throw new Fail(401, "Incorrect email or password");
        }
        const token = randomBytes(32).toString("base64url");
        await q("DELETE FROM sessions WHERE expires_at<?", [now()]);
        await q("INSERT INTO sessions VALUES (?,?,?)", [
            mac(token),
            admin.id,
            now() + 7200,
        ]);
        log("login_ok", { ip: ip(r) });
        await alert("Successful admin login", details(r, admin.email));
        return json({ ok: true }, 200, [
            ["Set-Cookie", setCookie("admin_session", token)],
            ["Set-Cookie", csrfCookie(mac("csrf:" + token))],
        ]);
    }

    throw new Fail(404, "Not found");
}

async function contact(r: Request) {
    const b = await body(r);
    const name = str(b.name, 2, 120),
        message = str(b.message, 3, 5000),
        email = b.email ? str(b.email, 3, 255) : null;
    if (email && !isEmail(email))
        throw new Fail(422, "Invalid email");
    await limit("contact:" + ip(r), 20, 3600);
    if (hasProfanity(`${name}\n${message}\n${email || ""}`))
        throw new Fail(422, "Please do not send any profanity or insults");
    const phone = normalizePhone(str(b.phone, 6, 40));
    if (phone.length < 6)
        throw new Fail(422, "Please enter a valid phone number");
    // The same message sent twice within 10 minutes is stored once.
    if (!(await allow(`twin:${phone}:${message}`, 1, 600)))
        return json({ ok: true });
    await limit(
        "phone:" + phone,
        5,
        86400,
        "You have reached the limit: 5 messages for this number within 24 hours"
    );
    await q(
        "INSERT INTO messages(name,phone,email,message) VALUES (?,?,?,?)",
        [seal(name), seal(phone), email ? seal(email) : null, seal(message)]
    );
    return json({ ok: true });
}

async function like(r: Request, id: number) {
    if (!Number.isSafeInteger(id) || id < 1)
        throw new Fail(404, "Article not found");
    await limit("like:" + ip(r), 30, 3600);
    const [a] = await q<any[]>(
        "SELECT id FROM content WHERE id=? AND section='articles'",
        [id]
    );
    if (!a)
        throw new Fail(404, "Article not found");

    let [visitor, sig] = cookie(r, "visitor_id").split(".");
    const headers: [string, string][] = [];
    if (!visitor || !same(sig || "", mac("visitor:" + visitor))) {
        visitor = randomBytes(16).toString("hex");
        headers.push([
            "Set-Cookie",
            setCookie(
                "visitor_id",
                `${visitor}.${mac("visitor:" + visitor)}`,
                "; Max-Age=31536000"
            ),
        ]);
    }

    const d: any = await q(
        "DELETE FROM likes WHERE article_id=? AND visitor=?",
        [id, visitor]
    );
    if (!d.affectedRows) {
        await limit(`newlike:${ip(r)}:${id}`, 5, 86400);
        await q("INSERT IGNORE INTO likes VALUES (?,?)", [id, visitor]);
    }

    const [n] = await q<any[]>(
        "SELECT COUNT(*) AS n FROM likes WHERE article_id=?",
        [id]
    );
    return json({ liked: !d.affectedRows, likes: Number(n.n) }, 200, headers);
}

async function admin(r: Request, p: string[]) {
    await requireAdmin(r);
    const [kind, a, b] = p,
        m = r.method,
        id = Number(b ?? a);

    if (
        (kind === "messages" || b !== undefined) &&
        !(Number.isSafeInteger(id) && id > 0)
    )
        throw new Fail(404, "Not found");

    if (kind === "upload" && m === "POST")
        return upload(r);

    if (kind === "content" && !a && m === "GET") {
        const out = await content();
        out.messages = (
            await q<any[]>("SELECT * FROM messages ORDER BY id DESC")
        ).map((m) => ({
            ...m,
            name: open(m.name),
            phone: open(m.phone),
            email: open(m.email),
            message: open(m.message),
        }));
        return json(out);
    }

    if (kind === "messages" && m === "DELETE") {
        await q("DELETE FROM messages WHERE id=?", [id]);
        return json({ ok: true });
    }

    if (kind === "profile" && m === "PUT") {
        const input = await body(r),
            data: Record<string, string> = {};
        const max: Record<string, number> = {
            name: 120,
            title: 300,
            bio: 3000,
            bio_ar: 3000,
            email: 255,
            location: 200,
        };
        for (const [k, v] of Object.entries(input)) {
            if (
                !Object.hasOwn(max, k) ||
                typeof v !== "string" ||
                v.length > max[k] ||
                (k === "email" && !isEmail(v))
            )
                throw new Fail(422, "Invalid field: " + k.slice(0, 40));
            data[k] = v;
        }
        const [row] = await q<any[]>(
            "SELECT * FROM content WHERE section='profile' LIMIT 1"
        );
        if (row)
            await q("UPDATE content SET data=? WHERE id=?", [
                JSON.stringify({ ...JSON.parse(row.data), ...data }),
                row.id,
            ]);
        else
            await q("INSERT INTO content(section,data) VALUES ('profile',?)", [
                JSON.stringify(data),
            ]);
        return json({ ok: true });
    }

    if (kind === "content" && Object.hasOwn(NEEDS, a)) {
        if (!b && m === "POST") {
            const data = clean(a, (await body(r)).data),
                res: any = await q(
                    "INSERT INTO content(section,data) VALUES (?,?)",
                    [a, JSON.stringify(data)]
                );
            return json({ ...data, id: res.insertId });
        }

        const [row] = await q<any[]>(
            "SELECT * FROM content WHERE id=? AND section=?",
            [id, a]
        );
        if (!row)
            throw new Fail(404, "Not found");

        if (m === "PUT") {
            const data = {
                ...JSON.parse(row.data),
                ...clean(a, (await body(r)).data),
            };
            await q("UPDATE content SET data=? WHERE id=?", [
                JSON.stringify(data),
                id,
            ]);
            await prune(row.data);
            return json({ ...data, id });
        }

        if (m === "DELETE") {
            await q("DELETE FROM likes WHERE article_id=?", [id]);
            await q("DELETE FROM content WHERE id=?", [id]);
            await prune(row.data);
            return json({ ok: true });
        }
    }

    throw new Fail(404, "Not found");
}

async function route(r: Request, path: string[], id: string) {
    try {
        if (!["GET", "HEAD"].includes(r.method)) {
            // CSRF: this header cannot be sent cross-site without CORS, plus an Origin check.
            const origin = r.headers.get("origin");
            if (
                r.headers.get("x-requested-with") !== "portfolio" ||
                (origin && origin !== site)
            )
                throw new Fail(403, "Request blocked");
        }

        const [area, a, b, c] = path;

        if (area === "health" && r.method === "GET") {
            await q("SELECT 1");
            return json({ ok: true });
        }

        if (area === "public" && a === "content" && r.method === "GET")
            return json(await content(cookie(r, "visitor_id").split(".")[0]));

        if (area === "public" && a === "files" && r.method === "GET")
            return await file(r, b || "");

        if (
            area === "public" &&
            a === "articles" &&
            c === "like" &&
            r.method === "POST"
        )
            return await like(r, Number(b));

        if (area === "contact" && r.method === "POST")
            return await contact(r);

        if (area === "auth")
            return await auth(r, a);

        if (area === "admin")
            return await admin(r, path.slice(1));

        throw new Fail(404, "Not found");
    }
    catch (e) {
        if (e instanceof Fail)
            return json({ detail: e.message }, e.status);
        log("error", {
            id,
            path: path.join("/"),
            error: (e as Error).message,
        });
        return json({ detail: "Server error" }, 500);
    }
}

export async function handle(r: Request, path: string[]) {
    const id = randomUUID();
    const response = await route(r, path, id);
    response.headers.set("X-Request-ID", id);
    return response;
}