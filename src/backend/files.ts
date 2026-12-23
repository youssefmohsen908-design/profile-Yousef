import {randomBytes} from "node:crypto";
import {q} from "./db";
import {Fail} from "./validation";

// Uploads live in MySQL, so redeploying the app does not delete them.
const CHUNK = 512 * 1024;
const TYPES: [
    string,
    string,
    (h: Buffer) => boolean
][] = [["jpg", "image/jpeg", h => h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff], ["png", "image/png", h => h.toString("hex", 0, 4) === "89504e47"],
    ["webp", "image/webp", h => h.toString("latin1", 0, 4) === "RIFF" && h.toString("latin1", 8, 12) === "WEBP"], ["mp4", "video/mp4", h => h.toString("latin1", 4, 8) === "ftyp"], ["webm", "video/webm", h => h.toString("hex", 0, 4) === "1a45dfa3"]];
export async function upload(r: Request) {
    const id = randomBytes(16).toString("hex");
    const [used] = await q<any[]>("SELECT COALESCE(SUM(size),0) AS total FROM files");
    const free = Number(process.env.STORAGE_QUOTA_MB || 1024) * 1024 * 1024 - Number(used.total);
    let buf = Buffer.alloc(0), size = 0, seq = 0, name = "", mime = "";
    const flush = async (part: Buffer) => {
        if (!name) {
            const t = TYPES.find(x => x[2](part));
            if (!t)
                throw new Fail(422, "Only JPG, PNG, WEBP, MP4 and WEBM files are allowed");
            name = `${id}.${t[0]}`;
            mime = t[1];
        }
        await q("INSERT INTO chunks VALUES (?,?,?)", [name, seq++, part]);
    };
    try {
        if (r.body)
            for await (const p of r.body as any) {
                size += p.length;
                if (size > 50 * 1024 * 1024)
                    throw new Fail(413, "File is larger than 50 MB");
                if (size > free)
                    throw new Fail(413, "Storage quota is full");
                buf = Buffer.concat([buf, p]);
                while (buf.length >= CHUNK) {
                    await flush(buf.subarray(0, CHUNK));
                    buf = buf.subarray(CHUNK);
                }
            }
        if (buf.length)
            await flush(buf);
        if (!name)
            throw new Fail(422, "Empty file");
        await q("INSERT INTO files VALUES (?,?,?)", [name, mime, size]);
    }
    catch (e) {
        if (name)
            await q("DELETE FROM chunks WHERE name=?", [name]);
        throw e;
    }
    return Response.json({ url: `/api/v1/public/files/${name}` });
}
export async function file(r: Request, name: string) {
    const [f] = await q<any[]>("SELECT * FROM files WHERE name=?", [name]);
    if (!f)
        throw new Fail(404, "Not found");
    const m = /^bytes=(\d*)-(\d*)$/.exec(r.headers.get("range") || "");
    let start = 0, end = f.size - 1;
    if (m && (m[1] || m[2])) {
        if (m[1]) {
            start = Number(m[1]);
            if (m[2])
                end = Math.min(end, Number(m[2]));
        }
        else
            start = Math.max(0, f.size - Number(m[2]));
        if (start > end)
            return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${f.size}` } });
    }
    let seq = Math.floor(start / CHUNK);
    const stream = new ReadableStream({ async pull(c) {
            const base = seq * CHUNK;
            if (base > end)
                return c.close();
            const [row] = await q<any[]>("SELECT data FROM chunks WHERE name=? AND seq=?", [name, seq++]);
            if (!row)
                return c.close();
            c.enqueue(new Uint8Array(row.data.subarray(Math.max(0, start - base), end - base + 1)));
        } });
    return new Response(stream, { status: m ? 206 : 200, headers: { "Content-Type": f.mime, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", ...(m ? { "Content-Range": `bytes ${start}-${end}/${f.size}` } : {}) } });
}

/** Call after content is edited or deleted: removes its old uploads that no entry uses any more. */
export async function prune(oldData: string) {
    for (const [, name] of oldData.matchAll(/\/api\/v1\/public\/files\/([a-f0-9]{32}\.[a-z0-9]+)/g)) {
        const [used] = await q<any[]>("SELECT id FROM content WHERE data LIKE ? LIMIT 1", [`%${name}%`]);
        if (!used) {
            await q("DELETE FROM chunks WHERE name=?", [name]);
            await q("DELETE FROM files WHERE name=?", [name]);
        }
    }
}
