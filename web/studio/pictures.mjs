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
const tick = n => async p => { const css = `dialog li:nth-child(${n}) [role=checkbox]`; if (await p.run(`document.querySelector(${JSON.stringify(css)})?.getAttribute("aria-checked") === "false"`)) await p.tap(css); };
/** Leads to the choice of rooms, whatever was measured or plays. */
const quiet = async p => { for (const words of ["Measure again", "Pause the music"]) if (await p.run(`[...document.querySelectorAll("dialog button")].some(b => b.textContent === ${JSON.stringify(words)})`)) await press(words)(p); };
/** The home remembers from picture to picture what was switched on. */
const radioOn = async p => { if (await p.run(`!!document.querySelector("dialog [aria-label='Play My Radio']")`)) await p.tap("dialog [aria-label='Play My Radio']"); };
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
  sensor: [tap("#sensor-hallway-sensor button")],
  power: [tap("#power button")],
  weather: [tap("#weather")],
  "weather-history": [tap("#weather"), down(900)],
  speaker: [tap("#speaker-den-tv button")],
  "speaker-timing": [tap("#speaker-den-tv button"), press("Timing"), press("Name and connection"), down(900)],
  rooms: [tap("#open-music"), tap("#tab-Rooms")],
  find: [tap("#find button"), () => wait(2200)],
  "find-looking": [tap("#find button")],
  "find-add": [tap("#find button"), () => wait(2200), tap("[data-found=google-aaa1]")],
  "find-tv": [tap("#find button"), () => wait(2200), tap("[data-found=google-aaa2]")],
  "find-code": [tap("#find button"), () => wait(2200), tap("[data-found=airplay-334455667788]"), press("Add"), () => wait(2200)],
  "find-wrong": [tap("#find button"), () => wait(2200), tap("[data-found=airplay-334455667788]"), press("Add"), () => wait(2200), tap("#speaker-code"), p => p.call("Input.insertText", { text: "1111" }), press("Finish"), () => wait(2200)],
  "sound-choose": [tap("#tune button"), quiet, tick(1), tick(2), tick(3)],
  "sound-listening": [tap("#tune button"), quiet, tick(1), tick(2), tick(3), press("Match loudness"), () => wait(700)],
  "sound-heard": [tap("#tune button"), quiet, tick(1), tick(2), tick(3), press("Match loudness"), () => wait(6500)],
  "sound-matched": [tap("#tune button"), quiet, tick(1), tick(2), tick(3), press("Match loudness"), () => wait(6500), press("Match them"), () => wait(600)],
  "sound-later": [tap("#tune button")],
  "sound-later-2": [tap("#tune button"), press("Loudest at night"), press("Fuller sound"), down(900)],
  "speaker-sound": [tap("#speaker-kitchen button"), press("Sound"), down(420)],
  radio: [tap("#open-music"), tap("#tab-Library")],
  "radio-on": [tap("#open-music"), tap("#tab-Library"), radioOn],
  "radio-queue": [tap("#open-music"), tap("#tab-Library"), radioOn, tap("#tab-Queue")],
  between: [tap("#open-music"), tap("#tab-Queue"), press("Between songs"), down(2000)],
  playing: [tap("#open-music")],
  lyrics: [tap("#open-music"), tap("dialog [aria-label=Lyrics]"), () => wait(1500)],
  artist: [tap("#open-music"), tap("dialog [aria-label^='About']"), () => wait(1500)],
  lists: [tap("#open-music"), tap("#tab-Library"), press("Lists")],
  list: [tap("#open-music"), tap("#tab-Library"), press("Lists"), tap("#music-place li:nth-child(5) button")],
  podcasts: [tap("#open-music"), tap("#tab-Library"), press("Podcasts")],
  podcast: [tap("#open-music"), tap("#tab-Library"), press("Podcasts"), tap("#music-place li button")],
  songs: [tap("#open-music"), tap("#tab-Library"), press("Songs")],
  match: [tap("#open-music"), tap("#tab-Library"), press("Songs"), tap("#music-place [data-blocked=apple] [aria-label^=More]"), press("Find it in Spotify"), () => wait(900)],
  playlist: [tap("#open-music"), tap("#tab-Library"), tap("#music-place li[data-from=''] button")],
  "group-change": [tap("#open-music"), tap("#tab-Rooms"), tap("dialog [data-group=downstairs]"), press("Change the group")],
};

const b = await browser();
try {
  for (const [device, size] of only.includes("small") ? [["small", { width: 320, height: 640 }]] : [["phone", { width: 390, height: 844 }], ["display", { width: 1280, height: 800, scale: 1.5, touch: true }]]) {
    for (const theme of ["light", "dark"]) {
      for (const [name, steps] of Object.entries(VIEWS)) {
        if (only && !new RegExp(`^(${only.replace(/^small\|?/, "") || ".*"})$`).test(`${name}`)) continue;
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
