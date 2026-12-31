// Holds the page and the app to the same words: for each made-up home it reads what the page really
// shows and compares it, in order, with what `face` tells the app.
//
//     blood build --dev face.tell.main -o tell && node app/same.mjs ./tell [WORDS]
//
// WORDS is what the running app showed: the attachment `words` of the check `testWords`. It has every text
// of the page then, in any order, because a row is read as a whole there.
import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { browser, wait } from "../web/studio/look.mjs";

const [tell, shown] = process.argv.slice(2);
if (!tell) throw new Error("say where `tell` is");
const PORT = 8238, address = `http://localhost:${PORT}/`;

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
  const out = [];
  const read = (e) => {
    if (e.getAttribute("aria-hidden") === "true") return;
    if (e.tagName === "NUMBER-FLOW-REACT") return void out.push(e._data?.valueAsString ?? e.data?.valueAsString ?? "?");
    const inline = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    if (inline) { const t = e.innerText.trim(); if (t) out.push(t); return; }
    for (const c of e.children) read(c);
  };
  for (const e of document.querySelectorAll(PLACE)) read(e);
  return out;
})()`;
const SCREEN = JSON.stringify("header, main > section"), CARD = JSON.stringify("dialog h2, dialog .overflow-y-auto");

/** The same texts from what \`face\` says, in the order of the screen. */
function words(s) {
  const out = [s.sentence, s.outside.line, s.main?.label];
  const percent = (n) => n !== null && `${Math.round(n)}%`;
  if (s.music) {
    const { song, speakers, groups, aside } = s.music;
    out.push("Music", aside, ...(groups.length > 1 ? groups.map((g) => g.name) : []), song.title || "Nothing is playing", song.line);
    if (s.music.radio) out.push("My Radio", s.music.radio.about);
    out.push(song.problem);
    for (const r of speakers) out.push(r.name, r.state, percent(r.volume));
    if (speakers.length > 1) out.push("Match the speakers", "Put the rooms in time with your phone");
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
  if (s.sensors.length) out.push("Sensors", ...s.sensors.flatMap((x) => [x.name, x.state]));
  if (s.weather) {
    const w = s.weather;
    out.push("Outside", w.aside, w.now, w.sky, ...w.spells.flatMap((x) => [x.sky, x.when, x.range]), "Weather from MET Norway");
  }
  out.push("Home", ...s.house.flatMap((x) => [x.name, x.state]));
  return out.filter(Boolean);
}

/** The cards that the app draws itself: how a finger opens each on the page, and what the app says there. */
const CARDS = [
  ["lamp", "lamp0", "#lamp-lamp0 button:last-child", (c) => [c.lamp.lamp.name, c.lamp.about]],
  ["lamp", "lamp3", "#lamp-lamp3 button:last-child", (c) => [c.lamp.lamp.name, c.lamp.about]],
  ["room", "group0", "#room-group0 button", (c) => [c.lamp.lamp.name, c.lamp.about]],
  ["speaker", "den-tv", "#speaker-den-tv button", (c) => [c.speaker.speaker.name, c.speaker.about]],
  ["speaker", "office", "#speaker-office button", (c) => [c.speaker.speaker.name, c.speaker.about]],
  ["thermostat", "2", "#heat-2 button", (c) => [c.thermostat.thermostat.name, c.thermostat.face, c.thermostat.about]],
  ["thermostat", "3", "#heat-3 button", (c) => [c.thermostat.thermostat.name, c.thermostat.face, c.thermostat.about]],
];

const plain = (t) => t.replace(/\s+/g, " ").trim();
const b = await browser();
let wrong = 0, compared = 0;

function compare(where, page, app) {
  for (let i = 0; i < Math.max(page.length, app.length); i++) {
    compared++;
    if (page[i] === app[i]) continue;
    console.log(`${where}, text ${i}: the page says ${JSON.stringify(page[i])}, the app says ${JSON.stringify(app[i])}`);
    wrong++;
    return;
  }
}

for (const mood of ["playing", "quiet", "signin", "join"]) {
  const home = spawn("node", [join(import.meta.dirname, "../web/studio/preview.mjs"), PORT, mood], { stdio: ["ignore", "ignore", "inherit"] });
  await wait(900);
  const p = await b.page(address);
  const read = async (place) => (await p.run(READ.replace("PLACE", place))).map(plain);
  const get = async (path) => (await fetch(`${address}${path}`)).text();
  const answers = async () => [await get("api/home"), `hours ${await get("api/forecast")}`, `list ${await get("api/list")}`, `radio ${await get("api/music/radio")}`].map((t) => t.replaceAll("\n", " ")).join("\n");
  const told = async (...card) => JSON.parse(execFileSync(tell, [String(Date.now()), JSON.stringify(shifts()), ...card], { input: await answers() }));
  const page = await read(SCREEN);
  compare(mood, page, words(await told()).map(plain));
  if (mood === "playing") {
    if (shown) {
      const app = plain(readFileSync(shown, "utf8"));
      // The time and the hours go on between the two readings.
      const missing = page.filter((t) => !app.includes(t) && !/\d+:\d\d|^\d+%$|° to /.test(t));
      if (missing.length) { console.log("the running app does not show:", missing); wrong++; }
    }
    for (const [card, id, row, say] of CARDS) {
      await p.tap(row);
      const want = say(await told(card, id)).map(plain);
      compare(`the card of ${id}`, (await read(CARD)).slice(0, want.length), want);
      await p.key("Escape", "Escape", 27);
      await wait(700);
    }
  }
  await p.close();
  home.kill();
  await wait(150);
}
await b.close();
console.log(wrong ? `${wrong} places differ` : `The page and the app say the same ${compared} texts`);
process.exit(wrong ? 1 : 0);
