"use client";
import {useState, type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {api} from "@/shared/api";

export default function PasswordForm() {
  const [error, setError] = useState("");
  const router = useRouter();

  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    if (password !== data.get("confirm")) return setError("كلمتا السر غير متطابقتين");
    try {
      await api("/auth/password", {method: "POST", body: JSON.stringify({current: data.get("current"), password})});
      alert("تم تغيير كلمة السر. سجّل الدخول من جديد.");
      router.push("/admin/login");
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <form className="form" onSubmit={change}>
      <input className="field" type="password" name="current" required autoComplete="current-password" placeholder="كلمة السر الحالية" />
      <input className="field" type="password" name="password" required minLength={14} maxLength={200} autoComplete="new-password" placeholder="كلمة السر الجديدة (14 حرف على الأقل)" />
      <input className="field" type="password" name="confirm" required minLength={14} maxLength={200} autoComplete="new-password" placeholder="تأكيد كلمة السر الجديدة" />
      <button className="btn primary">تغيير كلمة السر</button>
      <button type="button" className="btn" onClick={async () => { await api("/auth/logout-all", {method: "POST"}); router.push("/admin/login"); }}>تسجيل الخروج من كل الأجهزة</button>
      {error && <p role="alert" className="notice error">{error}</p>}
    </form>
  );
}
