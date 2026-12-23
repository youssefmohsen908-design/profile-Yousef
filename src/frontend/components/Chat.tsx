"use client";
import { useEffect, useRef, useState } from "react";
import { Facebook, Github, Instagram, Link2, Linkedin, MessageCircle, Send, X, Youtube } from "lucide-react";
import { answer, type Action, type Memory, type Reply } from "@/frontend/assistant";
import { hasProfanity } from "@/backend/moderation";
import { safeUrl } from "@/shared/api";
import type { Item } from "./shared";

const ICONS: Record<string, typeof Link2> = { youtube: Youtube, facebook: Facebook, instagram: Instagram, linkedin: Linkedin, github: Github };
type Message = Reply & { me: boolean };

export default function Chat({ ar, socials, episodeUrl }: { ar: boolean; socials: Item[]; episodeUrl: string }) {
    const [open, setOpen] = useState(false), [q, setQ] = useState(""), [msgs, setMsgs] = useState<Message[]>([]);
    const memory = useRef<Memory>({ name: "", waitingName: false });
    const list = useRef<HTMLDivElement>(null);
    useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [msgs, open]);

    function go(action: Action) {
        // On phones the chat covers the page, so close it before scrolling.
        if (window.matchMedia("(max-width: 800px)").matches) setOpen(false);
        const card = action.project ? Array.from(document.querySelectorAll<HTMLElement>("[data-project]")).find(el => el.dataset.project === action.project) : null;
        if (card) {
            card.scrollIntoView({ behavior: "smooth", block: "center" });
            card.classList.add("hit");
            setTimeout(() => card.classList.remove("hit"), 4000);
        }
        else
            document.getElementById(action.section || "projects")?.scrollIntoView({ behavior: "smooth" });
    }
    function send() {
        const v = q.trim();
        if (!v) return;
        const result = answer(v, memory.current, { siteAr: ar, episodeUrl, isRude: hasProfanity });
        memory.current = result.memory;
        setMsgs(m => [...m, { me: true, t: v }, { me: false, ...result.reply }]);
        setQ("");
    }
    const hello: Message = { me: false, t: ar ? "أهلاً بك! أنا مساعد صفحة المهندس يوسف محسن. أقدر أساعدك إزاي؟" : "Hello! I'm the assistant for Eng. Youssef Mohsen's page. How can I help?" };
    return <>
        <button className="chatlaunch" onClick={() => setOpen(!open)}><MessageCircle size={18} /> AI Chat</button>
        {open && <div className="chatbox">
            <div className="chathead">AI Chat <button className="btn" aria-label="Close" onClick={() => setOpen(false)}><X size={16} /></button></div>
            <div className="chatmessages" ref={list} aria-live="polite">
                {[hello, ...msgs].map((m, i) => <div key={i} dir="auto" className={"bubble " + (m.me ? "me" : "")}>
                    {m.t}
                    {m.actions?.map(a => a.url
                        ? <a key={a.label} className="btn chataction" href={safeUrl(a.url)} target="_blank" rel="noopener noreferrer">{a.label}</a>
                        : <button key={a.label} type="button" className="btn chataction" onClick={() => go(a)}>{a.label}</button>)}
                    {m.socials && <div className="chatsocials">{socials.map(s => {
                        const Icon = ICONS[String(s.platform).toLowerCase()] || Link2;
                        return <a key={s.id} className="btn" href={safeUrl(s.url)} target="_blank" rel="noopener noreferrer" aria-label={s.label || s.platform} title={s.label || s.platform}><Icon size={18} /></a>;
                    })}</div>}
                </div>)}
            </div>
            <div className="chatinput">
                <input className="field" dir="auto" maxLength={300} value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && !e.nativeEvent.isComposing && send()} placeholder={ar ? "اكتب سؤالك..." : "Type your question..."} />
                <button className="btn primary" aria-label="Send" onClick={send}><Send size={16} /></button>
            </div>
        </div>}
    </>;
}
