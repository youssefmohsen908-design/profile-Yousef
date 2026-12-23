import {Heart} from "lucide-react";
import {safeUrl} from "@/shared/api";
import {Section, Video, tr, type Item} from "./shared";

type Props = {story: Item[]; articles: Item[]; ar: boolean; onLike: (id: number) => void};

export default function Media({story, articles, ar, onLike}: Props) {
  return (
    <Section id="news" title={ar ? "الظهور الإعلامي" : "Media appearances"}>
      {story.map((s) => (
        <article className="story" key={s.id}>
          {s.image && <img src={s.image} alt="" />}
          <h3>{tr(s, "title", ar)}</h3>
          <p>{tr(s, "description", ar)}</p>
          <Video src={s.video} ar={ar} />
        </article>
      ))}
      <div className="grid">
        {articles.map((a) => (
          <article className="card" key={a.id}>
            {a.image && <img src={a.image} alt="" />}
            <h3>{tr(a, "title", ar)}</h3>
            <p>{tr(a, "description", ar)}</p>
            <Video src={a.video} ar={ar} />
            <p className="small">{a.label}</p>
            <div className="actions">
              <button type="button" className="btn" aria-pressed={!!a.liked} aria-label={ar ? "إعجاب" : "Like"} onClick={() => onLike(a.id)}>
                <Heart size={16} fill={a.liked ? "currentColor" : "none"} /> {a.likes || 0}
              </button>
              {a.url && <a className="btn primary" href={safeUrl(a.url)} target="_blank" rel="noreferrer">{ar ? "افتح الرابط" : "Open link"}</a>}
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
