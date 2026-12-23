import {Section, tr, type Item} from "./shared";

export default function Experience({items, certificates, ar}: {items: Item[]; certificates: Item[]; ar: boolean}) {
  return (
    <Section id="experience" title={ar ? "الخبرات" : "Experience"}>
      <ul className="rows">
        {items.map((x) => (
          <li key={x.id}>
            <div>
              <strong>{tr(x, "title", ar)}</strong>
              <p>{tr(x, "description", ar)}</p>
              {x.image && <img className="thumb" src={x.image} alt="" />}
            </div>
          </li>
        ))}
      </ul>
      <h3>{ar ? "الكورسات والشهادات" : "Courses and certificates"}</h3>
      <div className="grid">
        {certificates.map((c) => (
          <article className="card" key={c.id}>
            <img className="thumb" src={c.image || "/images/cert-black.svg"} alt="" />
            <h3 dir="auto">{tr(c, "title", ar)}</h3>
            <p>{tr(c, "description", ar)}</p>
          </article>
        ))}
      </div>
    </Section>
  );
}
