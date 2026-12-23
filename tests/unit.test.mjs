import {test} from "node:test";
import assert from "node:assert/strict";
import {clean, normalizePhone, safeLink, str} from "../src/backend/validation.ts";
import {hasProfanity} from "../src/backend/moderation.ts";

test("blocks script and protocol-relative links", () => {
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.example", "/\\evil"]) assert.equal(safeLink(bad), false);
  for (const good of ["https://example.com/a", "/images/a.webp", ""]) assert.equal(safeLink(good), true);
});
test("rejects unknown fields (mass assignment)", () => {
  assert.throws(() => clean("projects", {title: "x", admin: true}));
  assert.throws(() => clean("projects", JSON.parse('{"title":"x","__proto__":"y"}')));
  assert.deepEqual(clean("projects", {title: " Shop ", id: 9}), {title: "Shop"});
});
test("requires fields and limits length", () => {
  assert.throws(() => clean("photos", {}));
  assert.throws(() => str("a".repeat(11), 1, 10));
  assert.throws(() => str({}, 1, 10));
});
test("one phone number has one form", () => {
  assert.equal(normalizePhone("+971 50-123-4567"), normalizePhone("00971501234567"));
  assert.equal(normalizePhone("٠٥٠١٢٣"), "050123");
});
test("insult filter", () => {
  for (const bad of ["كسمك", "يابن المتناكة", "fuck you"]) assert.equal(hasProfanity(bad), true);
  for (const good of ["عايز متجر", "محمد الخولي", "I need a shop"]) assert.equal(hasProfanity(good), false);
});
