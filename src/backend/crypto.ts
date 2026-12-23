// AES-256-GCM for visitor messages at rest. The key is derived from SECRET_KEY.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

function key(secret: string) {
    if (!secret || secret.length < 32)
        throw new Error("SECRET_KEY must be 32+ characters");
    return Buffer.from(hkdfSync("sha256", secret, "portfolio", "messages-v1", 32));
}
export function seal(value: string, secret = process.env.SECRET_KEY || "") {
    const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(secret), iv);
    const data = Buffer.concat([c.update(value, "utf8"), c.final()]);
    return "enc1:" + Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}
/** Rows written before encryption was added are returned unchanged. */
export function open(value: string | null, secret = process.env.SECRET_KEY || "") {
    if (!value?.startsWith("enc1:"))
        return value;
    try {
        const raw = Buffer.from(value.slice(5), "base64");
        const d = createDecipheriv("aes-256-gcm", key(secret), raw.subarray(0, 12));
        d.setAuthTag(raw.subarray(12, 28));
        return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
    }
    catch {
        return "[تعذر فك التشفير: تأكد من SECRET_KEY]";
    }
}
