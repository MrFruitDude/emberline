// Takes pictures of the page with the made-up home, on a phone and on a wall display.
//
//     node web/studio/pictures.mjs FOLDER [address] [name-of-view]
//
// The preview has to run already: node web/studio/preview.mjs
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { browser, wait } from "./look.mjs";

const [folder, address = "http://localhost:8150/", only = ""] = process.argv.slice(2);
if (!folder) throw new Error("say where the pictures go");
await mkdir(folder, { recursive: true });

const tap = css => p => p.tap(css);
const press = words => async p => { await p.run(`[...document.querySelectorAll("dialog button, dialog summary, dialog label")].find(e => e.textContent.trim().startsWith(${JSON.stringify(words)}))?.setAttribute("data-shot", "")`); await p.tap("[data-shot]"); await p.run(`document.querySelector("[data-shot]")?.removeAttribute("data-shot")`); };
const down = n => p => p.run(`document.querySelector("dialog .overflow-y-auto").scrollTop = ${n}`).then(() => wait(200));
/** Each view, and the touches that lead to it. */
const VIEWS = {
  page: [],
  rules: [tap("#rules button")],
  "rule-new": [tap("#rules button"), press("New rule")],
  "rule-change": [tap("#rules button"), tap("#rule-hall button")],
  "rule-change-2": [tap("#rules button"), tap("#rule-hall button"), down(420)],
  shopping: [tap("#shopping button")],
  "shopping-edit": [tap("#shopping button"), tap("[aria-label='Change Coffee beans']")],
  log: [tap("#log button")],
  backup: [tap("#backup button")],
  lamp: [tap("#lamp-lamp0 button:last-child")],
  "lamp-history": [tap("#lamp-lamp0 button:last-child"), down(900)],
  "lamp-colour": [tap("#lamp-lamp3 button:last-child")],
  group: [tap("#room-group0 button")],
  thermostat: [tap("#heat-2 button")],
  "thermostat-history": [tap("#heat-2 button"), down(900)],
  power: [tap("#power button")],
  weather: [tap("#weather")],
  "weather-history": [tap("#weather"), down(900)],
  speaker: [tap("#speaker-den-tv button")],
  "speaker-timing": [tap("#speaker-den-tv button"), press("Timing"), press("Name and connection"), down(900)],
  rooms: [tap("#open-music"), tap("#tab-Rooms")],
  "group-change": [tap("#open-music"), tap("#tab-Rooms"), tap("dialog [data-group=downstairs]"), press("Change the group")],
};

const b = await browser();
try {
  for (const [device, size] of [["phone", { width: 390, height: 844 }], ["display", { width: 1280, height: 800, scale: 1.5, touch: true }]]) {
    for (const theme of ["light", "dark"]) {
      for (const [name, steps] of Object.entries(VIEWS)) {
        if (only && !new RegExp(`^(${only})$`).test(`${name}`)) continue;
        const p = await b.page(address, { ...size, theme });
        try {
          for (const step of steps) await step(p);
          await p.shot(join(folder, `${name}-${device}-${theme}.png`));
          if (p.problems.length) console.log(`${name} ${device} ${theme}: ${p.problems[0].slice(0, 400)}`);
        } catch (e) { console.log(`${name} ${device} ${theme} failed: ${e.message}`); await p.shot(join(folder, `${name}-${device}-${theme}.png`)); }
        await p.close();
      }
    }
  }
} finally { await b.close(); }
