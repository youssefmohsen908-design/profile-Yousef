"use client";
import {useEffect, useState} from "react";
import Chat from "@/frontend/components/Chat";
import Experience from "@/frontend/components/Experience";
import Media from "@/frontend/components/Media";
import Projects from "@/frontend/components/Projects";
import Services from "@/frontend/components/Services";
import {ContactForm, Section, tr, type Item} from "@/frontend/components/shared";
import {api, safeUrl} from "@/shared/api";

const EPISODE = "https://youtu.be/NAs7m1aLfPU?is=RHdfGocbXD2f9oC3";

const NAV = [
  ["about", "من نحن", "About"], ["projects", "المشروعات", "Projects"], ["services", "الخدمات", "Services"],
  ["experience", "الخبرات", "Experience"], ["news", "الإعلام", "Media"], ["contact", "تواصل معنا", "Contact"],
];

export default function Home({initial, startArabic = false}: {initial: Item; startArabic?: boolean}) {
  const [data, setData] = useState<Item>(initial);
  const [ar, setArabic] = useState(startArabic);
  const [photo, setPhoto] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/public/content").then(setData).catch(() => setError("تعذر تحميل المحتوى. حدّث الصفحة."));
    const timer = setInterval(() => setPhoto((n) => n + 1), 4000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
  }, [ar]);

  async function like(id: number) {
    try {
      const result = await api(`/public/articles/${id}/like`, {method: "POST"});
      setData((d) => ({...d, articles: d.articles.map((a: Item) => (a.id === id ? {...a, ...result} : a))}));
    } catch (e: any) {
      setError(e.message);
    }
  }

  const profile: Item = data.profile;
  const photos: string[] = (data.photos || []).map((p: Item) => p.image);
  const socials: Item[] = data.socials || [];
  const email = profile.email && !profile.email.startsWith("YOUR_") ? profile.email : "";

  return (
    <main>
      <header className="nav">
        <div className="container navin">
          <a className="brand" href="#top">Youssef Mohsen</a>
          <nav className="links">{NAV.map(([id, arabic, english]) => <a key={id} href={"#" + id}>{ar ? arabic : english}</a>)}</nav>
          <button className="btn" onClick={() => setArabic(!ar)}>{ar ? "English" : "العربية"}</button>
        </div>
      </header>

      <section className="container hero" id="top">
        <div>
          <h1>{ar ? "يوسف محسن" : profile.name}</h1>
          <p className="role">{ar ? "مهندس برمجيات ومطور ويب وذكاء اصطناعي" : profile.title}</p>
          <p className="lead">{tr(profile, "bio", ar)}</p>
          <div className="actions">
            <a className="btn primary" href="#projects">{ar ? "استكشف أعمالي" : "See my work"}</a>
            <a className="btn" href="#contact">{ar ? "تواصل معي" : "Contact me"}</a>
          </div>
          {error && <p role="alert" className="notice error">{error}</p>}
        </div>
        {photos.length > 0 && (
          <figure className="portrait"><img src={photos[photo % photos.length]} alt="Youssef Mohsen" /></figure>
        )}
      </section>

      <Section id="about" title={ar ? "من نحن" : "About"} intro={tr(profile, "bio", ar)}>
        <ul className="skills">{(data.skills || []).map((s: Item) => <li key={s.id}>{s.title}</li>)}</ul>
      </Section>
      <Projects items={data.projects || []} ar={ar} />
      <Services items={data.services || []} ar={ar} />
      <Experience items={data.experience || []} certificates={data.certificates || []} ar={ar} />
      <Media story={data.story || []} articles={data.articles || []} ar={ar} onLike={like} />

      <Section id="social" title={ar ? "تابعني" : "Follow me"}>
        <div className="actions">
          {socials.map((s) => <a className="btn" key={s.id} href={safeUrl(s.url)} target="_blank" rel="noreferrer">{s.label || s.platform}</a>)}
          {email && <a className="btn" href={"mailto:" + email}>Email</a>}
        </div>
      </Section>
      <Section id="contact" title={ar ? "تواصل معنا" : "Contact"}
        intro={ar ? "رقم الهاتف مطلوب، والحد الأقصى 5 رسائل لكل رقم في اليوم." : "A phone number is required. Limit: 5 messages per number per day."}>
        <ContactForm ar={ar} />
      </Section>

      <footer className="footer"><div className="container">© {new Date().getFullYear()} Youssef Mohsen</div></footer>
      <Chat ar={ar} socials={socials} episodeUrl={(data.articles || []).find((a: Item) => /الحدث|hadath/i.test(a.title || ""))?.url || EPISODE} />
    </main>
  );
}
