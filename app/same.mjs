// Holds the page and the app to the same words. `face/told.json` has made-up homes at a fixed moment, and
// every text that the page shows for them. Here the real page has to show them still. `blood test` holds
// `face`, and with it the app, to the same file. So words that change on one side only fail in one of both.
//
//     node app/same.mjs            compares
//     node app/same.mjs record     writes the file again, after the words changed on purpose
//     node app/same.mjs app FILE   compares a running app: FILE is the attachment `words` of `testWords`
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { browser, wait } from "../web/studio/look.mjs";

const root = join(import.meta.dirname, ".."), FILE = join(root, "face/told.json");
let address;
const [mode, shown] = process.argv.slice(2);
const ZONE = "America/Toronto";

/** The answers that the first screen and the cards of the app need, by the names of `Home.reads`. */
const PATHS = { home: "/api/home", hours: "/api/forecast", list: "/api/list", radio: "/api/music/radio" };
/** The cards that the app draws itself, and how a finger opens each on the page. The first texts count. */
const CARDS = [
  ["lamp", "lamp0", "#lamp-lamp0 button:last-child", 2],
  ["lamp", "lamp3", "#lamp-lamp3 button:last-child", 2],
  ["room", "group0", "#room-group0 button", 2],
  ["speaker", "den-tv", "#speaker-den-tv button", 2],
  ["speaker", "office", "#speaker-office button", 2],
  ["thermostat", "2", "#heat-2 button", 3],
  ["thermostat", "3", "#heat-3 button", 3],
];

/** Every text on the page, one after another. Numbers that roll keep theirs in a property. */
const read = (place) => `(() => {
  const out = [];
  const read = (e) => {
    if (e.getAttribute("aria-hidden") === "true") return;
    if (e.tagName === "NUMBER-FLOW-REACT") return void out.push(e._data?.valueAsString ?? e.data?.valueAsString ?? "?");
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) { const t = e.innerText.trim(); if (t) out.push(t); return; }
    for (const c of e.children) read(c);
  };
  for (const e of document.querySelectorAll(${JSON.stringify(place)})) read(e);
  return out.map((t) => t.replace(/\\s+/g, " ").trim());
})()`;

/** Serves the built page with the answers of one home. */
let now;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".avif": "image/avif", ".woff2": "font/woff2" };
const server = createServer((q, a) => {
  const path = q.url.split("?")[0], name = Object.keys(PATHS).find((k) => PATHS[k] === path);
  if (name) return void a.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(now.answers[name]));
  if (path.startsWith("/api/changes")) return void a.writeHead(200, { "content-type": "text/event-stream" }).write(":\n\n");
  try {
    const file = path === "/" ? "/index.html" : path;
    const body = readFileSync(join(root, "page", file));
    a.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch { a.writeHead(404).end(); }
});

const b = await browser();
/** What the page shows for this home at its moment. */
async function look(home) {
  now = home;
  const p = await b.page("about:blank");
  await p.call("Emulation.setTimezoneOverride", { timezoneId: ZONE });
  await p.call("Page.addScriptToEvaluateOnNewDocument", { source: `{ const Real = Date, at = ${home.now_ms}, began = performance.now(); const then = () => at + Math.floor(performance.now() - began); globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(then()); } static now() { return then(); } }; }` });
  await p.call("Page.navigate", { url: address });
  await wait(2200);
  const texts = await p.run(read("header, main > section")), cards = [];
  if (home.name === "playing") {
    for (const [card, id, row, count] of CARDS) {
      await p.tap(row);
      cards.push({ card, id, texts: (await p.run(read("dialog h2, dialog .overflow-y-auto"))).slice(0, count) });
      await p.key("Escape", "Escape", 27);
      await wait(700);
    }
  }
  await p.close();
  return { texts, cards };
}

/** A server gets a port that is free now. */
const listening = (s) => new Promise((done) => s.listen(0, "127.0.0.1", () => done(s.address().port)));

async function record() {
  const homes = [];
  for (const mood of ["playing", "quiet", "signin", "join"]) {
    const probe = createServer(), port = await listening(probe);
    await new Promise((done) => probe.close(done));
    const preview = spawn("node", [join(root, "web/studio/preview.mjs"), String(port), mood], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, TZ: ZONE } });
    await wait(900);
    const answers = {};
    for (const [name, path] of Object.entries(PATHS)) answers[name] = await (await fetch(`http://localhost:${port}${path}`)).json();
    preview.kill();
    // The clock of that place around then, as the app gives it to `face`.
    const minutes = (at) => { const d = new Date(at), f = (z) => new Date(d.toLocaleString("en-US", { timeZone: z })); return Math.round((f(ZONE) - f("UTC")) / 60e3); };
    const now_ms = Date.now(), shifts = [{ from_ms: 0, minutes: minutes(now_ms - 400 * 864e5) }];
    for (let at = Math.floor((now_ms - 400 * 864e5) / 36e5) * 36e5; at < now_ms + 400 * 864e5; at += 36e5) if (minutes(at) !== shifts.at(-1).minutes) shifts.push({ from_ms: at, minutes: minutes(at) });
    const home = { name: mood, now_ms, shifts, answers };
    homes.push({ ...home, ...(await look(home)) });
    await wait(150);
  }
  writeFileSync(FILE, `${JSON.stringify(homes, null, 1)}\n`);
  console.log(`Wrote down ${homes.reduce((n, h) => n + h.texts.length + h.cards.reduce((m, c) => m + c.texts.length, 0), 0)} texts`);
}

let wrong = 0, compared = 0;
function compare(where, page, file) {
  for (let i = 0; i < Math.max(page.length, file.length); i++) {
    compared++;
    if (page[i] === file[i]) continue;
    console.log(`${where}, text ${i}: the page says ${JSON.stringify(page[i])}, and the app ${JSON.stringify(file[i])}`);
    wrong++;
    return;
  }
}

address = `http://localhost:${await listening(server)}/`;
try {
  if (mode === "record") await record();
  else {
    const homes = JSON.parse(readFileSync(FILE, "utf8"));
    if (mode === "app") {
      // A row is read as a whole there. What tells a time depends on when it was looked at.
      const all = readFileSync(shown, "utf8").replace(/\s+/g, " ");
      const missing = homes[0].texts.filter((t) => !all.includes(t) && !/\d+:\d\d|^\d+%$|° to /.test(t));
      if (missing.length) { console.log("the running app does not show:", missing); wrong++; }
      compared = homes[0].texts.length;
    } else {
      for (const h of homes) {
        const seen = await look(h);
        compare(h.name, seen.texts, h.texts);
        h.cards.forEach((c, i) => compare(`the card of ${c.id}`, seen.cards[i].texts, c.texts));
      }
    }
    console.log(wrong ? `${wrong} places differ. If that is meant, change \`face\` too and run: node app/same.mjs record` : `The page still says the same ${compared} texts`);
  }
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
}
process.exitCode = wrong ? 1 : 0;
