import mysql, { type Pool, type PoolConnection } from "mysql2/promise";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import seed from "./seed.json";

export const hashPassword = (
    p: string,
    salt = randomBytes(16).toString("hex")
) => salt + ":" + scryptSync(p, salt, 64).toString("hex");

export function checkPassword(p: string, stored: string) {
    const a = Buffer.from(hashPassword(p, stored.split(":")[0])),
        b = Buffer.from(stored);
    return a.length === b.length && timingSafeEqual(a, b);
}

const TABLES = [
    "admins(id INT AUTO_INCREMENT PRIMARY KEY,email VARCHAR(190) UNIQUE,password_hash VARCHAR(255))",
    "content(id INT AUTO_INCREMENT PRIMARY KEY,section VARCHAR(40),data LONGTEXT,INDEX(section))",
    "likes(article_id INT,visitor VARCHAR(64),PRIMARY KEY(article_id,visitor))",
    "messages(id INT AUTO_INCREMENT PRIMARY KEY,name TEXT,phone TEXT,email TEXT,message MEDIUMTEXT,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)",
    "challenges(id VARCHAR(64) PRIMARY KEY,admin_id INT,code_hash CHAR(64),expires_at BIGINT,attempts INT DEFAULT 0,used TINYINT DEFAULT 0)",
    "sessions(token_hash CHAR(64) PRIMARY KEY,admin_id INT,expires_at BIGINT)",
    "rate_events(id BIGINT AUTO_INCREMENT PRIMARY KEY,k CHAR(64),at BIGINT,INDEX(k,at))",
    "files(name VARCHAR(40) PRIMARY KEY,mime VARCHAR(40),size INT)",
    "chunks(name VARCHAR(40),seq INT,data MEDIUMBLOB,PRIMARY KEY(name,seq))",
    "flags(name VARCHAR(40) PRIMARY KEY)",
    "env_password(id TINYINT PRIMARY KEY,hash VARCHAR(255))",
];

async function init(): Promise<Pool> {
    const {
        DB_HOST = "127.0.0.1",
        DB_PORT = "3306",
        DB_USER,
        DB_PASSWORD,
        DB_NAME,
        ADMIN_EMAIL,
        ADMIN_PASSWORD,
    } = process.env;

    if (!DB_USER || !DB_NAME)
        throw new Error("Database settings are missing");

    const pool = mysql.createPool({
        host: DB_HOST,
        port: Number(DB_PORT),
        user: DB_USER,
        password: DB_PASSWORD,
        database: DB_NAME,
        charset: "utf8mb4",
        connectionLimit: 3,
        ssl:
            process.env.DB_SSL === "true"
                ? {
                      minVersion: "TLSv1.2",
                      rejectUnauthorized: true,
                      ca: process.env.DB_CA?.replace(/\\n/g, "\n"),
                  }
                : undefined,
    });

    for (const t of TABLES)
        await pool.query(`CREATE TABLE IF NOT EXISTS ${t} DEFAULT CHARSET=utf8mb4`);

    // Older installs have short columns that cannot hold encrypted text.
    const [short]: any = await pool.query(
        "SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='messages' AND column_name='name' AND data_type='varchar'"
    );
    if (short.length)
        await pool.query(
            "ALTER TABLE messages MODIFY name TEXT, MODIFY phone TEXT, MODIFY email TEXT, MODIFY message MEDIUMTEXT"
        );

    // Seed once, inside one transaction, so entries the admin deletes do not come back.
    const c = await pool.getConnection();
    try {
        await c.beginTransaction();

        const [r]: any = await c.query(
            "INSERT IGNORE INTO flags VALUES ('seeded')"
        );
        if (r.affectedRows) {
            await c.query("INSERT INTO content(section,data) VALUES ('profile',?)", [
                JSON.stringify(seed.profile),
            ]);
            for (const [section, items] of Object.entries(seed.sections))
                for (const item of items as object[])
                    await c.query(
                        "INSERT INTO content(section,data) VALUES (?,?)",
                        [section, JSON.stringify(item)]
                    );
        }

        await c.commit();
    }
    catch (e) {
        await c.rollback();
        throw e;
    }
    finally {
        c.release();
    }

    // ADMIN_PASSWORD applies only when its value changes, so a password set in the dashboard survives restarts.
    if (ADMIN_EMAIL && ADMIN_PASSWORD && ADMIN_PASSWORD.length >= 14) {
        const email = ADMIN_EMAIL.trim().toLowerCase();

        // Only one admin account: changing ADMIN_EMAIL removes the old one.
        await pool.query("DELETE FROM admins WHERE email<>?", [email]);

        const [rows]: any = await pool.query(
            "SELECT * FROM admins WHERE email=?",
            [email]
        );
        const [used]: any = await pool.query(
            "SELECT hash FROM env_password WHERE id=1"
        );

        if (
            !rows[0] ||
            !used[0] ||
            !checkPassword(ADMIN_PASSWORD, used[0].hash)
        ) {
            await pool.query("REPLACE INTO env_password VALUES (1,?)", [
                hashPassword(ADMIN_PASSWORD),
            ]);
            await pool.query(
                "INSERT INTO admins(email,password_hash) VALUES (?,?) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash)",
                [email, hashPassword(ADMIN_PASSWORD)]
            );
            await pool.query("DELETE FROM sessions");
        }
    }

    return pool;
}

let ready: Promise<Pool> | undefined;

export const db = () =>
    (ready ??= init().catch((e) => {
        ready = undefined;
        throw e;
    }));

export async function q<T = any>(sql: string, args: any[] = []): Promise<T> {
    const [r] = await (await db()).query(sql, args);
    return r as T;
}

// Parallel requests with the same key wait for each other.
export async function locked<T>(
    key: string,
    fn: (c: PoolConnection) => Promise<T>
): Promise<T> {
    const c = await (await db()).getConnection(),
        name = key.slice(0, 60);
    try {
        const [r]: any = await c.query("SELECT GET_LOCK(?,5) AS ok", [name]);
        if (!r[0].ok)
            throw new Error("busy");
        try {
            return await fn(c);
        }
        finally {
            await c.query("SELECT RELEASE_LOCK(?)", [name]);
        }
    }
    finally {
        c.release();
    }
}