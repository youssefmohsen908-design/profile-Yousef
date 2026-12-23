"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/shared/api";
export default function Login() {
    const [email, setEmail] = useState(""), [password, setPassword] = useState("");
    const [error, setError] = useState(""), [busy, setBusy] = useState(false);
    const router = useRouter();
    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        setBusy(true);
        try {
            await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
            router.push("/admin/dashboard");
        }
        catch (x: any) {
            setError(x.message);
        }
        finally {
            setBusy(false);
        }
    }
    return <main className="container admin"><div className="card" style={{ maxWidth: 430, margin: "60px auto" }}>
    <h1>Admin Login</h1>
    <form className="form" onSubmit={submit}>
        <input className="field" type="email" autoComplete="username" placeholder="Email / الإيميل" value={email} onChange={e => setEmail(e.target.value)} required/>
        <input className="field" type="password" autoComplete="current-password" placeholder="Password / كلمة المرور" value={password} onChange={e => setPassword(e.target.value)} required/>
      <button className="btn primary" disabled={busy}>{busy ? "..." : "Sign in / دخول"}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  </div></main>;
}
