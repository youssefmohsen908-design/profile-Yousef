// Rule-based page assistant. Pure module (no imports) so the unit tests can load it directly.
export type Action = { label: string; section?: string; project?: string; url?: string };
export type Reply = { t: string; actions?: Action[]; socials?: boolean };
export type Memory = { name: string; waitingName: boolean };
export type Context = { siteAr: boolean; episodeUrl: string; isRude: (v: string) => boolean };

export const norm = (v: string) => v.toLowerCase().replace(/[\u064B-\u065F\u0640]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[؟?!.,،]+/g, " ").replace(/\s+/g, " ").trim();

const SECTIONS: [string, RegExp, string, string][] = [
    ["projects", /مشروع|مشاريع|اعمال|شغله|project|portfolio/, "المشاريع", "Projects"],
    ["services", /خدم|service/, "الخدمات", "Services"],
    ["experience", /خبرات|خبرته|خبره|شهاد|كورس|بكالوريوس|experience|certificat|course|skill|مهارات/, "الخبرات", "Experience"],
    ["news", /اعلام|اخبار|خبر(?!ه|ات)|الحدث|اللقاء|الحلقه|extra news|media|news|interview|episode/, "الإعلام", "Media"],
    ["about", /من نحن|نبذه|معلومات عنه|\babout\b/, "من نحن", "About"],
    ["social", /تابعني|متابعه/, "تابعني", "Follow me"],
    ["top", /الرئيسيه|اول الصفحه|\bhome\b/, "الرئيسية", "Home"],
];
// A project is suggested only when the visitor says they want something.
const WANTS = /عايز|عاوز|محتاج|اريد|ابغي|اعمل|تعمل|\bwant\b|\bneed\b|build|make me/;
const NEEDS: [RegExp, string][] = [[/مطعم|كافيه|restaurant|cafe/, "Rich Café & Restaurant"], [/ملابس|براند|fashion|clothes|brand/, "VERO"],
    [/متجر|store|shop|commerce/, "Nile Market"], [/جيم|رياض|تمرين|gym|fitness|coach|كوتش/, "AI Coach"], [/دراس|طلاب|تعليم|study/, "Study AI"],
    [/مراقبه|حضور|انصراف|امني|security|surveillance|attendance/, "AI Security"], [/مصنع|مخزن|مخازن|حسابات|شركه|نظام|انظمه|system|factory|warehouse|company/, "AI Systems Control"],
    [/لعبه|العاب|game/, "Egypt City"], [/صفحه|موقع|website|page|site/, "Paris Makeup Artist"], [/تطبيق|\bapp\b/, "Study AI"]];
const NAMED = ["Nile Market", "VERO", "Rich Café & Restaurant", "Paris Makeup Artist", "AI Systems Control", "AI Security", "Study AI", "AI Coach", "Egypt City", "Dubai City"];

/** The part of the original text that follows a "my name is" phrase, kept as the visitor wrote it. */
function givenName(raw: string): string | null {
    const m = /(?:^|\s)(?:[أإا]سمي|my name is|call me|(?:نادي?ني|ناديني|نادينى))(?=\s|$)\s*(.*)$/i.exec(raw.trim());
    if (!m) return null;
    return m[1].replace(/^(?:(?:ب|بي|بـ)\s*)?[أإا]سمي\s*/, "").replace(/^by my name\s*/i, "").replace(/^(?:هو|is)\s+/i, "");
}
const cleanName = (v: string) => {
    const name = v.replace(/[^\p{L}\p{M} '-]/gu, "").trim().replace(/\s+/g, " ");
    return name.length >= 2 && name.length <= 30 && name.split(" ").length <= 3 ? name : "";
};

export function answer(raw: string, memory: Memory, ctx: Context): { reply: Reply; memory: Memory } {
    const s = norm(raw), ar = /[\u0600-\u06FF]/.test(raw) ? true : /[a-z]/i.test(raw) ? false : ctx.siteAr;
    const t = (a: string, e: string) => (ar ? a : e);
    let { name, waitingName } = memory;
    const done = (text: string, extra: Omit<Reply, "t"> = {}, addName = true) => ({
        reply: { t: addName && name ? t(`يا ${name}، `, `${name}, `) + text : text, ...extra },
        memory: { name, waitingName },
    });
    const to = (section: string, a: string, e: string): Action => ({ section, label: t(a, e) });
    const contactAction = () => to("contact", "اضغط هنا لقسم التواصل", "Click here for the contact section");
    const episode = (): Action[] => (ctx.episodeUrl ? [{ url: ctx.episodeUrl, label: t("شاهد حلقة قناة الحدث", "Watch the Al Hadath episode") }] : []);

    if (ctx.isRude(raw)) {
        waitingName = false;
        return done(t("أنا مقدّر إحباطك، لكن أنا مساعد ذكاء اصطناعي مسؤول عن إدارة الصفحة فقط.",
            "I understand you're frustrated, but I'm an AI assistant that only manages this page."), {}, false);
    }

    // Names: "call me by my name" -> ask; "my name is X" -> remember it for the rest of the chat.
    if (/(?:^| )(?:اسمي ايه|what is my name|what's my name)/.test(s))
        return name ? done(t(`اسمك ${name}.`, `your name is ${name}.`)) : done(t("لسه ما قلتليش اسمك. اسمك إيه؟", "You haven't told me yet. What's your name?"));
    let candidate = givenName(raw);
    if (candidate === null && waitingName && raw.trim().split(/\s+/).length <= 3 && !SECTIONS.some(([, r]) => r.test(s))
        && !/تواصل|سعر|اسعار|بكام|انت|مين|مش|لا$|price|contact|who/.test(s))
        candidate = raw.replace(/^\s*(?:انا|أنا|i am|i'm)\s+/i, "");
    waitingName = false;
    if (candidate !== null) {
        const next = cleanName(candidate);
        if (next) {
            name = next;
            return done(t(`تحت أمرك يا ${name}. أقدر أساعدك إزاي؟`, `At your service, ${name}. How can I help?`), {}, false);
        }
        waitingName = true;
        return done(t("تحت أمرك، اسمك إيه؟", "At your service. What's your name?"), {}, false);
    }

    if (/انت مين|مين انت|من انت|انت من|انت ايه|who are you|what are you/.test(s))
        return done(t("أنا مساعد ذكاء اصطناعي مسؤول عن صفحة المهندس يوسف محسن.", "I'm an AI assistant in charge of Eng. Youssef Mohsen's page."));

    const project = NAMED.find(p => s.includes(norm(p)));
    if (project)
        return done(t(`ده مشروع ${project}.`, `Here is ${project}.`), { actions: [{ project, label: t(`اضغط هنا لفتح ${project}`, `Click here to open ${project}`) }] });

    const wants = WANTS.test(s);
    if (/سعر|اسعار|تكلف|بكام|price|cost|how much/.test(s))
        return done(t("بصراحة معنديش فكرة، ممكن تتواصل مع المهندس يوسف محسن من هنا.", "Honestly, I don't know. You can contact Eng. Youssef Mohsen here."), { socials: true, actions: [contactAction()] });
    if (!wants && /مدرب|تدريب|كابتن(?! يوسف)|(?:كان|هو).*كابتن|trainer|coach|captain(?! youssef)/.test(s))
        return done(t("فعلاً عندك حق، هو عنده خلفية في التدريب وتم استضافته على قناة الحدث.", "You're right: he has a coaching background and was hosted on Al Hadath TV."),
            { actions: [...episode(), to("news", "اضغط هنا لقسم الإعلام", "Click here for the Media section")] });
    if (/تواصل|اكلمه|اراسله|رقمه|رقم|ايميل|واتس|contact|reach|phone|email|whatsapp/.test(s))
        return done(t("تقدر تتواصل مع المهندس يوسف محسن من هنا:", "You can reach Eng. Youssef Mohsen here:"), { socials: true, actions: [contactAction()] });
    if (/سوشيال|social|حسابات(?:ه| يوسف)|انستا|instagram|فيس|facebook|يوتيوب|youtube|github|جيت ?هاب|لينكد|linkedin/.test(s))
        return done(t("دي حسابات المهندس يوسف محسن:", "Eng. Youssef Mohsen's accounts:"), { socials: true, actions: [to("social", "اضغط هنا لقسم المتابعة", "Click here for the Follow section")] });

    const need = wants ? NEEDS.find(([r]) => r.test(s)) : undefined;
    if (need)
        return done(t(`أقرب مشروع لطلبك هو ${need[1]}.`, `The closest project to your request is ${need[1]}.`),
            { actions: [{ project: need[1], label: t(`اضغط هنا لفتح ${need[1]}`, `Click here to open ${need[1]}`) }, contactAction()] });

    const found = SECTIONS.filter(([, r]) => r.test(s));
    if (found.length) {
        const actions = found.map(([id, , arabic, english]) => to(id, `اضغط هنا ${id === "projects" ? "لفتح المشاريع" : "لقسم " + arabic}`, `Click here for ${english}`));
        if (found.some(([id]) => id === "news")) actions.unshift(...episode());
        return done(t("أكيد، اتفضل:", "Sure, here you go:"), { actions });
    }
    if (/يوسف|youss?ef/.test(s) && /مين|من هو|هو مين|عرفني|who|about/.test(s) || /^(?:المهندس |الكابتن |كابتن )?يوسف(?: محسن)?(?: يحي)?$|^youss?ef(?: ?mohsen)?(?: yahia| yehia)?$|^(?:من هو|مين هو|who is he)$/.test(s))
        return done(t("يوسف محسن يحي هو مهندس برمجيات وذكاء اصطناعي مصري.", "Youssef Mohsen Yahia is an Egyptian software and AI engineer."),
            { actions: [to("about", "اضغط هنا لقسم من نحن", "Click here for the About section")] });

    if (/كيف حالك|كيف الحال|ازيك|عامل ايه|how are you/.test(s))
        return done(t("أنا بخير، شكراً! أقدر أساعدك إزاي؟", "I'm doing well, thanks! How can I help?"));
    if (/شكرا|تسلم|thank/.test(s))
        return done(t("العفو، تحت أمرك.", "You're welcome."));
    if (/اقدر|كيف تقدر|تساعدني|ساعدني|الاقسام|how can you|help|sections/.test(s))
        return done(t("أقدر أوصلك لأي قسم في الصفحة:", "I can take you to any section of the page:"),
            { actions: [...SECTIONS.filter(([id]) => ["about", "projects", "services", "experience", "news"].includes(id)).map(([id, , a, e]) => to(id, a, e)), to("contact", "تواصل معنا", "Contact")] });
    if (/^(?:و ?)?(?:اهلا|مرحبا|هاي|السلام عليكم|صباح الخير|مساء الخير|hi|hello|hey)(?: |$)/.test(s))
        return done(t("أهلاً بيك! أقدر أساعدك إزاي؟", "Hello! How can I help?"));

    return done(t("آسف، أنا مسؤول عن إدارة الصفحة، وأي معلومات أخرى لا أعرفها.", "Sorry, I only manage this page. I don't know anything beyond that."));
}
