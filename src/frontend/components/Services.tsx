"use client";
import {useState} from "react";
import {ContactForm, Modal, Section, tr, type Item} from "./shared";

const GROUPS = [
  ["steps", "كيف نقدر نساعدك؟", "How can we help you?"],
  ["software", "خدمات البرمجة", "Software services"],
  ["ai", "خدمات الذكاء الاصطناعي", "AI services"],
];

export default function Services({items, ar}: {items: Item[]; ar: boolean}) {
  const [choice, setChoice] = useState("");
  return (
    <Section id="services" title={ar ? "الخدمات" : "Services"}>
      {GROUPS.map(([kind, arabic, english]) => (
        <div className="group" key={kind}>
          <h3>{ar ? arabic : english}</h3>
          <ul className={kind === "steps" ? "steps" : "rows"}>
            {items.filter((s) => (s.kind || "software") === kind).map((s) => (
              <li key={s.id}>
                <div>
                  <strong>{tr(s, "title", ar)}</strong>
                  <p>{tr(s, "description", ar)}</p>
                  {s.image && <img className="thumb" src={s.image} alt="" />}
                </div>
                {kind !== "steps" && <button className="btn" onClick={() => setChoice(tr(s, "title", ar))}>{ar ? "اطلب" : "Order"}</button>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {choice && <Modal ar={ar} close={() => setChoice("")}><ContactForm ar={ar} choice={choice} /></Modal>}
    </Section>
  );
}
