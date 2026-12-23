"use client";
import {useEffect, useState, type FormEvent, type ReactNode} from "react";
import {api} from "@/shared/api";

export type Item = Record<string, any>;

/** Returns the field in the active language, falling back to the other one. */
export const tr = (item: Item, key: string, ar: boolean) =>
  (ar ? item[key + "_ar"] : item[key]) || item[key] || item[key + "_ar"];

export function Section({id, title, intro, children}: {id: string; title: string; intro?: string; children: ReactNode}) {
  return (
    <section className="section" id={id}>
      <div className="container">
        <h2>{title}</h2>
        {intro && <p className="sub">{intro}</p>}
        {children}
      </div>
    </section>
  );
}

export function Video({src, ar}: {src?: string; ar: boolean}) {
  if (!src || !/^(https?:\/\/|\/(?!\/))/.test(src)) return null;
  if (/\.(mp4|webm)(\?|$)/i.test(src)) return <video src={src} controls playsInline preload="metadata" />;
  return <a className="btn" href={src} target="_blank" rel="noreferrer">{ar ? "مشاهدة الفيديو" : "Watch video"}</a>;
}

export function Modal({close, ar, children}: {close: () => void; ar: boolean; children: ReactNode}) {
  // Escape closes the dialog, and focus returns to where it was.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, []);
  return (
    <div className="overlay" role="dialog" aria-modal="true" onClick={close}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <button className="btn" autoFocus onClick={close}>{ar ? "إغلاق" : "Close"}</button>
        {children}
      </div>
    </div>
  );
}

/** Contact form. With `choice` set it records an order for that project or service. */
export function ContactForm({ar, choice}: {ar: boolean; choice?: string}) {
  const [status, setStatus] = useState({text: "", bad: false});

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const note = String(data.get("message") || "");
    try {
      await api("/contact", {
        method: "POST",
        body: JSON.stringify({
          name: data.get("name"),
          phone: data.get("phone"),
          email: data.get("email") || null,
          message: choice ? `طلب: ${choice}\nملاحظة: ${note || "-"}` : note,
        }),
      });
      setStatus({text: ar ? "تم إرسال رسالتك." : "Your message was sent.", bad: false});
      form.reset();
    } catch (error: any) {
      setStatus({text: error.message, bad: true});
    }
  }

  return (
    <form className="form" onSubmit={send}>
      {choice && <strong>{choice}</strong>}
      <input className="field" name="name" required minLength={2} placeholder={ar ? "اسمك" : "Your name"} />
      <input className="field" name="phone" type="tel" required minLength={6} placeholder={ar ? "رقم الهاتف" : "Phone number"} />
      {!choice && <input className="field" name="email" type="email" placeholder={ar ? "البريد (اختياري)" : "Email (optional)"} />}
      <textarea className="field" name="message" rows={4} maxLength={4000} required={!choice}
        placeholder={choice ? (ar ? "أي ملاحظة" : "Any note") : ar ? "رسالتك" : "Your message"} />
      <button className="btn primary">{choice ? (ar ? "تسجيل الطلب" : "Send request") : ar ? "إرسال الرسالة" : "Send message"}</button>
      {status.text && <p role="alert" className={status.bad ? "notice error" : "notice"}>{status.text}</p>}
    </form>
  );
}
