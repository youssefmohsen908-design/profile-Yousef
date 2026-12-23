import {test} from "node:test";
import assert from "node:assert/strict";
import {answer} from "../src/frontend/assistant.ts";
import {hasProfanity} from "../src/backend/moderation.ts";
import {seal, open} from "../src/backend/crypto.ts";

const ctx = {siteAr: true, episodeUrl: "https://youtu.be/x", isRude: hasProfanity};
const ask = (q, memory = {name: "", waitingName: false}) => answer(q, memory, ctx);
const sections = (q) => (ask(q).reply.actions || []).map(a => a.section).filter(Boolean);

test("every section in the bar has a button", () => {
  for (const [q, id] of [["عايز اشوف المشاريع", "projects"], ["عايز اشوف مشاريعه", "projects"], ["الخدمات", "services"], ["فين الخبرات", "experience"],
    ["قسم الإعلام", "news"], ["قسم التواصل", "contact"], ["من نحن", "about"], ["show me the projects", "projects"]])
    assert.ok(sections(q).includes(id), q);
});
test("identity answers", () => {
  assert.match(ask("من هو يوسف محسن؟").reply.t, /مهندس برمجيات وذكاء اصطناعي مصري/);
  assert.match(ask("مين يوسف محسن").reply.t, /مصري/);
  assert.match(ask("who is Youssef Mohsen").reply.t, /Egyptian/);
  assert.match(ask("انت مين؟").reply.t, /مساعد ذكاء اصطناعي/);
});
test("coaching, contact and prices", () => {
  const coach = ask("مش كان مدرب؟").reply;
  assert.match(coach.t, /عندك حق/);
  assert.equal(coach.actions[0].url, ctx.episodeUrl);
  for (const q of ["عايز اتواصل معاه", "الاسعار كام"]) {
    const r = ask(q).reply;
    assert.equal(r.socials, true, q);
    assert.ok(r.actions.some(a => a.section === "contact"), q);
  }
  assert.match(ask("بكام الموقع").reply.t, /معنديش فكرة/);
});
test("insults and unknown questions", () => {
  assert.match(ask("يا ابن الكلب").reply.t, /مقدّر إحباطك/);
  for (const q of ["ما عاصمة فرنسا", "what is the weather", "مين كسب الماتش"]) assert.match(ask(q).reply.t, /آسف|Sorry/, q);
});
test("remembers the visitor's name", () => {
  let r = ask("ناديني بي اسمي");
  assert.match(r.reply.t, /اسمك/);
  r = ask("أحمد", r.memory);
  assert.equal(r.memory.name, "أحمد");
  r = ask("المشاريع", r.memory);
  assert.match(r.reply.t, /يا أحمد/);
  assert.equal(ask("اسمي سارة").memory.name, "سارة");
  assert.equal(ask("call me Omar").memory.name, "Omar");
  const skipped = ask("عايز الخدمات", ask("ناديني باسمي").memory);
  assert.equal(skipped.memory.name, "");
});
test("suggests a project for a need", () => {
  assert.equal(ask("عايز تطبيق للجيم").reply.actions[0].project, "AI Coach");
  assert.equal(ask("افتح study ai").reply.actions[0].project, "Study AI");
});
test("messages are encrypted and tamper-proof", () => {
  const key = "k".repeat(40), sealed = seal("0501234567", key);
  assert.ok(!sealed.includes("0501234567"));
  assert.equal(open(sealed, key), "0501234567");
  assert.equal(open("plain old row", key), "plain old row");
  assert.match(open(sealed, "z".repeat(40)), /تعذر/);
});
