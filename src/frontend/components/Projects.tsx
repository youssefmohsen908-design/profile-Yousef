"use client";
import {useState} from "react";
import {ContactForm, Modal, Section, Video, tr, type Item} from "./shared";

const photos = (p: Item): string[] => [p.image, ...(p.images || [])].filter(Boolean);
const orderable = (p: Item) => !p.no_order && !/study ai|ai coach/i.test(p.title) && !/application/i.test(p.kind || "");

export default function Projects({items, ar}: {items: Item[]; ar: boolean}) {
  const [selected, setSelected] = useState<Item | null>(null);
  const [ordering, setOrdering] = useState(false);
  const links = selected
    ? [
        [selected.url, ar ? "فتح المشروع" : "Open project"],
        [selected.google_play_enabled && selected.google_play_url, "Google Play"],
        [selected.app_store_enabled && selected.app_store_url, "App Store"],
      ].filter(([url]) => /^(https?:|\/)/.test(url || ""))
    : [];

  return (
    <Section id="projects" title={ar ? "المشروعات والتطبيقات والألعاب" : "Projects, apps and games"}
      intro={ar ? "اضغط على أي مشروع لعرض صوره ووصفه." : "Select a project to see its photos and description."}>
      <div className="grid">
        {items.map((p) => (
          <button type="button" className="card clickable" data-project={p.title} key={p.id}
            onClick={() => { setSelected(p); setOrdering(false); }}>
            {photos(p)[0] && <img className="thumb" src={photos(p)[0]} alt="" />}
            <h3>{tr(p, "title", ar)}</h3>
            <p>{tr(p, "description", ar)}</p>
            <span className="tag">{p.kind}</span>
          </button>
        ))}
      </div>
      {selected && (
        <Modal ar={ar} close={() => setSelected(null)}>
          <h3>{tr(selected, "title", ar)}</h3>
          {photos(selected).map((url) => <img key={url} src={url} alt="" />)}
          {!photos(selected).length && <p className="small">{ar ? "الصور ستضاف قريباً." : "Photos coming soon."}</p>}
          <p>{tr(selected, "description", ar)}</p>
          <Video src={selected.video} ar={ar} />
          {links.map(([url, label]) => <a key={label} className="btn" href={url} target="_blank" rel="noreferrer">{label}</a>)}
          {orderable(selected) && (ordering
            ? <ContactForm ar={ar} choice={selected.title} />
            : <button className="btn primary" onClick={() => setOrdering(true)}>{ar ? "اطلب" : "Order"}</button>)}
        </Modal>
      )}
    </Section>
  );
}
