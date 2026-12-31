// Holds the page and the app to the same words: for each made-up home it reads what the page really
// shows and compares it, in order, with what `face` tells the app.
//
//     blood build --dev face.tell.main -o tell && node app/same.mjs ./tell
//
// What only one side has is listed in ONLY_PAGE. The list may only get shorter.
import { execFileSync, spawn } from "node:child_process";
import { join } from "node:path";
import { browser, wait } from "../web/studio/look.mjs";

const tell = process.argv[2];
if (!tell) throw new Error("say where `tell` is");
const PORT = 8238, address = `http://localhost:${PORT}/`;

/** On the page, and not in the app's first screen yet: rows by their id, sections by their title. */
const ONLY_PAGE = { rows: ["my-radio", "tune"], sections: ["Sensors", "Outside", "Home"] };

/** The clock of this machine around now, as the app gives it to `face`. */
function shifts() {
  const out = [{ from_ms: 0, minutes: -new Date(Date.now() - 400 * 864e5).getTimezoneOffset() }];
  for (let at = Date.now() - 400 * 864e5; at < Date.now() + 400 * 864e5; at += 900e3) {
    const minutes = -new Date(at).getTimezoneOffset();
    if (minutes !== out.at(-1).minutes) out.push({ from_ms: at - (at % 900e3), minutes });
  }
  return out;
}

/** Every text on the page, one after another. Numbers that roll keep theirs in a property. */
const READ = `(() => {
  const only = ${JSON.stringify(ONLY_PAGE)}, out = [];
  const read = (e) => {
    if (only.rows.includes(e.id) || e.getAttribute("aria-hidden") === "true") return;
    if (e.tagName === "NUMBER-FLOW-REACT") return void out.push(e._data?.valueAsString ?? e.data?.valueAsString ?? "?");
    const inline = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    if (inline) { const t = e.innerText.trim(); if (t) out.push(t); return; }
    for (const c of e.children) read(c);
  };
  read(document.querySelector("header"));
  for (const s of document.querySelectorAll("main > section")) if (!only.sections.includes(s.querySelector("h2").innerText)) read(s);
  return out;
})()`;

/** The same texts from what \`face\` says, in the order of the screen. */
function words(s) {
  const out = [s.sentence, s.outside.line, s.main?.label];
  const percent = (n) => n !== null && `${Math.round(n)}%`;
  if (s.music) {
    const { song, speakers, groups, aside } = s.music;
    out.push("Music", aside, ...(groups.length > 1 ? groups.map((g) => g.name) : []), song.title || "Nothing is playing", song.line, song.problem);
    for (const r of speakers) out.push(r.name, r.state, percent(r.volume));
  }
  if (s.lights) {
    out.push("Lights", s.lights.aside, ...s.lights.scenes.map((x) => x.name));
    for (const l of s.lights.lamps) out.push(l.name, l.state);
    for (const r of s.lights.rooms) out.push(r.name, r.state, percent(r.level));
  }
  if (s.heating) {
    const h = s.heating;
    out.push("Heating", h.aside);
    for (const t of h.thermostats) out.push(t.name, t.state, t.now !== null && `${t.now.toFixed(1)}°`);
    if (h.challenge) out.push(`Hilo challenge. ${h.challenge.about}${h.challenge.joined ? "" : ". You are not taking part"}`);
    if (h.gateway_lost) out.push("Hilo cannot reach its gateway. Check that it has power and internet.");
    if (h.meter) out.push("Power");
    out.push(h.power);
  }
  return out.filter(Boolean);
}

const plain = (t) => t.replace(/\s+/g, " ").trim();
const b = await browser();
let wrong = 0, compared = 0;
for (const mood of ["playing", "quiet", "signin", "join"]) {
  const home = spawn("node", [join(import.meta.dirname, "../web/studio/preview.mjs"), PORT, mood], { stdio: "inherit" });
  await wait(900);
  const p = await b.page(address);
  const page = (await p.run(READ)).map(plain);
  const all = await (await fetch(`${address}api/home`)).text();
  const app = words(JSON.parse(execFileSync(tell, [String(Date.now()), JSON.stringify(shifts())], { input: all }))).map(plain);
  for (let i = 0; i < Math.max(page.length, app.length); i++) {
    compared++;
    if (page[i] === app[i]) continue;
    console.log(`${mood}, text ${i}: the page says ${JSON.stringify(page[i])}, the app says ${JSON.stringify(app[i])}`);
    wrong++;
    break;
  }
  await p.close();
  home.kill();
  await wait(150);
}
await b.close();
console.log(wrong ? `${wrong} homes differ` : `The page and the app say the same ${compared} texts`);
process.exit(wrong ? 1 : 0);
