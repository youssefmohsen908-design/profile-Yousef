"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/shared/api";
import PasswordForm from "./PasswordForm";

const T = ["title", "title_ar"],
    DESC = ["description", "description_ar"];

const FIELDS: Record<string, string[]> = {
    profile: ["name", "title", "bio", "bio_ar", "email", "location"],
    photos: ["image"],
    story: [...T, ...DESC, "image", "video"],
    skills: ["title"],
    services: ["kind", ...T, ...DESC, "image"],
    projects: [
        ...T,
        "kind",
        ...DESC,
        "url",
        "image",
        "video",
        "google_play_url",
        "app_store_url",
    ],
    experience: [...T, ...DESC, "image"],
    certificates: [...T, ...DESC, "image"],
    articles: [...T, "description", "image", "video", "url", "label"],
    socials: ["platform", "label", "url"],
    messages: [],
    password: [],
};

// Redrawing a photo drops its metadata (GPS location included) and caps its size.
async function sanitize(file: File): Promise<Blob> {
    if (!file.type.startsWith("image/"))
        return file;

    const image = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);

    return new Promise((done) =>
        canvas.toBlob((blob) => done(blob!), "image/webp", 0.88)
    );
}

async function upload(file: File): Promise<string> {
    return (
        await api("/admin/upload", {
            method: "POST",
            body: await sanitize(file),
            headers: { "Content-Type": "application/octet-stream" },
        })
    ).url;
}

export default function Dashboard() {
    const [tab, setTab] = useState("projects"),
        [all, setAll] = useState<any>({}),
        [form, setForm] = useState<any>({}),
        [error, setError] = useState("");

    const router = useRouter();

    const fail = (e: any) => {
        setError(e.message);
        if (e.status === 401)
            router.push("/admin/login");
    };

    const load = () =>
        api("/admin/content").then(setAll).catch(fail);

    useEffect(() => {
        load();
    }, []);

    useEffect(() => {
        setForm({});
        setError("");
    }, [tab]);

    async function save() {
        try {
            const keys = [
                ...FIELDS[tab],
                "images",
                "pinned",
                "no_order",
                "google_play_enabled",
                "app_store_enabled",
            ];

            const src =
                tab === "profile" ? { ...all.profile, ...form } : form;

            const data = Object.fromEntries(
                Object.entries(src).filter(
                    ([k, v]) =>
                        keys.includes(k) &&
                        v !== null &&
                        (tab !== "profile" || v !== "")
                )
            );

            if (tab === "profile")
                await api("/admin/profile", {
                    method: "PUT",
                    body: JSON.stringify(data),
                });
            else
                await api(
                    "/admin/content/" +
                        tab +
                        (form.id ? "/" + form.id : ""),
                    {
                        method: form.id ? "PUT" : "POST",
                        body: JSON.stringify({ data }),
                    }
                );

            setForm({});
            setError("Saved");
            load();
        }
        catch (e) {
            fail(e);
        }
    }

    async function del(id: number) {
        if (!confirm("Delete this entry?"))
            return;

        try {
            await api(
                (tab === "messages"
                    ? "/admin/messages/"
                    : "/admin/content/" + tab + "/") + id,
                { method: "DELETE" }
            );
            load();
        }
        catch (e) {
            fail(e);
        }
    }

    async function pick(e: any, many: boolean, key = "image") {
        try {
            for (const f of Array.from(e.target.files as FileList)) {
                const url = await upload(f);
                setForm((x: any) =>
                    many
                        ? { ...x, images: [...(x.images || []), url] }
                        : { ...x, [key]: url }
                );
            }
        }
        catch (x) {
            fail(x);
        }
        e.target.value = "";
    }

    const value = (k: string) =>
        form[k] ?? (tab === "profile" ? all.profile?.[k] : "") ?? "";

    return (
        <main className="container admin">
            <div className="row">
                <h1>Admin Dashboard</h1>
                <button
                    className="btn"
                    onClick={async () => {
                        await api("/auth/logout", { method: "POST" }).catch(
                            () => {}
                        );
                        router.push("/admin/login");
                    }}
                >
                    Logout
                </button>
            </div>

            <div className="adminlayout">
                <aside className="card side">
                    {Object.keys(FIELDS).map((x) => (
                        <button
                            key={x}
                            className={
                                "btn " + (tab === x ? "primary" : "")
                            }
                            onClick={() => setTab(x)}
                        >
                            {x}
                        </button>
                    ))}
                </aside>

                <section className="card">
                    <h2>Manage {tab}</h2>

                    {tab === "password" && <PasswordForm />}
                    {error && <p>{error}</p>}

                    {tab !== "messages" && tab !== "password" && (
                        <div className="form">
                            {FIELDS[tab].map((k) => (
                                <label className="small" key={k}>
                                    {k}
                                    <input
                                        className="field"
                                        value={value(k)}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                [k]: e.target.value,
                                            })
                                        }
                                    />
                                </label>
                            ))}

                            {FIELDS[tab].includes("image") && (
                                <label className="small">
                                    Upload main image
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={(e) => pick(e, false)}
                                    />
                                </label>
                            )}

                            {FIELDS[tab].includes("video") && (
                                <label className="small">
                                    Upload video (MP4 / WEBM, up to 50 MB)
                                    <input
                                        type="file"
                                        accept="video/mp4,video/webm"
                                        onChange={(e) =>
                                            pick(e, false, "video")
                                        }
                                    />
                                </label>
                            )}

                            {tab === "services" && (
                                <p className="small">
                                    kind: software, ai or steps
                                </p>
                            )}

                            {tab === "articles" && (
                                <label className="small">
                                    <input
                                        type="checkbox"
                                        checked={!!form.pinned}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                pinned: e.target.checked,
                                            })
                                        }
                                    />{" "}
                                    pinned
                                </label>
                            )}

                            {tab === "projects" && (
                                <>
                                    <label className="small">
                                        Add gallery photos
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            multiple
                                            onChange={(e) => pick(e, true)}
                                        />
                                    </label>

                                    <div className="row">
                                        {(form.images || []).map(
                                            (u: string) => (
                                                <button
                                                    className="btn"
                                                    key={u}
                                                    onClick={() =>
                                                        setForm({
                                                            ...form,
                                                            images:
                                                                form.images.filter(
                                                                    (
                                                                        v: string
                                                                    ) =>
                                                                        v !== u
                                                                ),
                                                        })
                                                    }
                                                >
                                                    <img
                                                        src={u}
                                                        alt=""
                                                        width={70}
                                                    />{" "}
                                                    Remove
                                                </button>
                                            )
                                        )}
                                    </div>

                                    {[
                                        "no_order",
                                        "google_play_enabled",
                                        "app_store_enabled",
                                    ].map((k) => (
                                        <label className="small" key={k}>
                                            <input
                                                type="checkbox"
                                                checked={!!form[k]}
                                                onChange={(e) =>
                                                    setForm({
                                                        ...form,
                                                        [k]: e.target.checked,
                                                    })
                                                }
                                            />{" "}
                                            {k}
                                        </label>
                                    ))}
                                </>
                            )}

                            <button className="btn primary" onClick={save}>
                                {form.id ? "Save changes" : "Save"}
                            </button>

                            {form.id && (
                                <button
                                    className="btn"
                                    onClick={() => setForm({})}
                                >
                                    Cancel
                                </button>
                            )}
                        </div>
                    )}

                    <table className="table">
                        <tbody>
                            {tab !== "profile" &&
                                (all[tab] || []).map((x: any) => (
                                    <tr key={x.id || x.url}>
                                        <td style={{ whiteSpace: "pre-wrap" }}>
                                            {tab === "messages" ? (
                                                <>
                                                    <strong>{x.name}</strong>{" "}
                                                    {x.phone} {x.email}
                                                    <br />
                                                    {x.message}
                                                </>
                                            ) : (
                                                x.title ||
                                                x.platform ||
                                                (x.image && (
                                                    <img
                                                        src={x.image}
                                                        alt=""
                                                        width={90}
                                                    />
                                                ))
                                            )}
                                        </td>

                                        <td>
                                            {x.id && (
                                                <>
                                                    {tab !== "messages" && (
                                                        <button
                                                            className="btn"
                                                            onClick={() => {
                                                                setForm(x);
                                                                window.scrollTo(
                                                                    0,
                                                                    0
                                                                );
                                                            }}
                                                        >
                                                            Edit
                                                        </button>
                                                    )}{" "}
                                                    <button
                                                        className="btn"
                                                        onClick={() =>
                                                            del(x.id)
                                                        }
                                                    >
                                                        Delete
                                                    </button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </section>
            </div>
        </main>
    );
}