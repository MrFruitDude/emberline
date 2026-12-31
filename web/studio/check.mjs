// Uses the page like a person would, against the made-up home. Exits 1 when something is off.
//
//     node web/studio/check.mjs
import { spawn } from "node:child_process";
import { join } from "node:path";
import { browser, wait } from "./look.mjs";

const serve = async (port, mood) => { const c = spawn("node", [join(import.meta.dirname, "preview.mjs"), port, mood], { stdio: ["ignore", "pipe", "inherit"] }); let log = ""; c.stdout.on("data", d => { log += d; }); while (!log) await wait(50); return { url: `http://localhost:${port}/`, get log() { return log; }, stop: () => c.kill() }; };
let bad = 0;
const ok = (what, yes, more = "") => { if (!yes) bad++; console.log(`${yes ? "ok  " : "FAIL"} ${what}${yes ? "" : ` ${more}`}`); };
const b = await browser();
const servers = [];
const open = async (mood, options) => { const s = await serve(8160 + servers.length, mood); servers.push(s); return [s, await b.page(s.url, options)]; };
const helpers = (p) => ({
  text: (css) => p.run(`document.querySelector(${JSON.stringify(css)})?.textContent ?? null`),
  get: (css, name) => p.run(`document.querySelector(${JSON.stringify(css)})?.getAttribute(${JSON.stringify(name)}) ?? null`),
  isOpen: () => p.run(`document.querySelector("dialog.sheet")?.open ?? false`),
  press: async (words) => { await p.run(`[...document.querySelectorAll("dialog button, dialog a")].find(e => e.textContent.trim() === ${JSON.stringify(words)})?.setAttribute("data-check", "")`); await p.tap("[data-check]"); await p.run(`document.querySelector("[data-check]")?.removeAttribute("data-check")`); },
});
try {
  const [s, p] = await open("playing");
  const { text, get, isOpen, press } = helpers(p);
  ok("the state is one sentence", (await text("h1")) === "Music in three rooms and five lights on", await text("h1"));
  ok("nothing is wider than the phone", await p.run(`document.documentElement.scrollWidth <= innerWidth`));
  const small = await p.run(`[...document.querySelectorAll("button, input, a, [tabindex='0']")].filter(e => e.offsetParent && e.getAttribute("role") !== "grid").map(e => [e.getAttribute("aria-label") ?? e.textContent, e.offsetWidth, e.offsetHeight]).filter(([, w, h]) => w < 44 || h < 44).map(String)`);
  ok("every button can be hit with a thumb", small.length === 0, small.join("; "));
  ok("every control has a name", (await p.run(`[...document.querySelectorAll("button, input")].filter(e => e.offsetParent && !(e.getAttribute("aria-label") || e.textContent.trim())).length`)) === 0);
  ok("the meter and the heaters are told apart", (await text("#power")).includes("The meter reads 1.1\u00A0kW. The heaters report 1.3\u00A0kW."), await text("#power"));

  await p.tap("#lamp-lamp0 [role=switch]");
  ok("a touch on a lamp switches it", s.log.includes(`/api/hue/light/lamp0 {"on":false}`) && (await get("#lamp-lamp0 [role=switch]", "aria-checked")) === "false");
  await p.tap("#lamp-lamp0 button:last-child");
  ok("its name opens its card", (await isOpen()) && (await text("#sheet-title")) === "Reading lamp");
  await p.tap("dialog [role=switch]");
  ok("the card switches it back on", s.log.includes(`/api/hue/light/lamp0 {"on":true}`) && (await get("dialog [role=switch]", "aria-checked")) === "true");
  await p.drag("dialog input[type=range]", 90, 0);
  await wait(600);
  const levels = [...s.log.matchAll(/lamp0 \{"on":true,"percent":(\d+)\}/g)].map(m => Number(m[1]));
  ok("the slider follows the finger, without flooding", levels.length > 0 && levels.length <= 4 && levels.at(-1) > 70, levels.join());
  const before = Number(await p.run(`document.querySelector("dialog input[type=range]").value`));
  await p.key("ArrowLeft", "ArrowLeft", 37);
  await wait(500);
  ok("and the arrow keys", s.log.includes(`"percent":${before - 1}}`));
  await p.tap("dialog [aria-label=Teal]");
  ok("a colour is sent", s.log.includes(`{"on":true,"x":0.18,"y":0.34}`));
  await p.key("Escape", "Escape", 27);
  await wait(900);
  ok("Escape closes, and focus goes back", !(await isOpen()) && (await p.run(`document.activeElement.closest("li")?.id`)) === "lamp-lamp0");

  await p.tap("#room-group0 [role=switch]");
  ok("a room switches", s.log.includes(`/api/hue/group/group0 {"on":false}`));
  await p.tap("#room-group0 button");
  ok("a room has a card", (await text("#sheet-title")) === "Living room");
  await p.drag("#sheet-title", 0, 420, { steps: 8 });
  await wait(900);
  ok("a card can be thrown down", !(await isOpen()));
  await p.tap("#scene-scene2");
  ok("a scene is chosen", s.log.includes("/api/hue/scene/scene2") && (await get("#scene-scene2", "aria-pressed")) === "true");

  await p.tap("#heat-2 button");
  ok("a thermostat waits for a decision", await p.run(`[...document.querySelectorAll("dialog button")].at(-1).disabled`));
  await p.tap("dialog [aria-label=Raise]");
  await p.tap("dialog [aria-label=Raise]");
  ok("nothing was sent yet", !s.log.includes("hilo"));
  await press("Set to 22°");
  ok("the button says what it does, and does it", s.log.includes(`/api/hilo/target/2 {"celsius":22}`));
  await p.tap("dialog [aria-label=Close]");

  await p.tap("#speaker-kitchen button");
  await p.tap("dialog [role=switch]");
  ok("a speaker can be left out", s.log.includes(`/api/room/kitchen {"on":false}`));
  await p.tap("dialog [aria-label=Close]");
  await p.tap("#open-music");
  await p.tap("#tab-Rooms");
  ok("the mixer lists every room", (await p.run(`document.querySelectorAll("dialog [role=switch]").length`)) === 5);
  await p.key("ArrowLeft", "ArrowLeft", 37);
  ok("arrow keys move between tabs", await p.run(`document.activeElement.id === "tab-Library"`));
  const list = () => p.run(`[...document.querySelectorAll("#music-place li")].length`);
  ok("all playlists are there", (await list()) === 516, String(await list()));
  await p.tap("dialog input");
  await p.call("Input.insertText", { text: "sunday" });
  await wait(300);
  ok("and can be found by name", (await list()) === 1);
  await p.tap("#music-place li button");
  ok("a playlist says how many of its songs can play here", /Play the \d+ that can play here/.test(await text("#music-place")));
  ok("a song that is only on Apple Music has no button that fails", await p.run(`(() => { const e = document.querySelector("#music-place li[data-blocked=apple]"); return e.textContent.includes("Apple Music only, cannot play") && !e.querySelector("a, [aria-label^=Play]"); })()`));
  const sundays = await p.run(`[...document.querySelectorAll("dialog button")].map(b => b.textContent).find(t => t.startsWith("Play the"))`);
  await press(sundays);
  ok("it plays only what can play", s.log.includes(`/api/music/play {"uris":["spotify:track:`) && !/music\/play .*apple:/.test(s.log));
  await press("Playlists");
  await press("Songs");
  await p.tap("dialog input");
  await p.call("Input.insertText", { text: "kite" });
  await wait(500);
  ok("songs are found by artist", await p.run(`[...document.querySelectorAll("#music-place li")].every(e => e.textContent.includes("Kite Season") || e.dataset.blocked)`));
  await p.tap("#music-place li:not([data-blocked]) [aria-label^=More]");
  await press("Play next");
  ok("a song can come next", /music\/play \{"uris":\["spotify:track:made\d+up"\],"when":"next"\}/.test(s.log));
  await press("Radio");
  await p.tap("dialog input");
  await p.call("Input.insertText", { text: "Fjord" });
  await wait(300);
  await press("Search all radio stations for “Fjord”");
  await wait(700);
  ok("radio is searched everywhere when asked", s.log.includes(`/api/music/look {"place":"stations","text":"Fjord"}`) && (await text("#music-place")).includes("Fjord FM"));
  await p.tap("#music-place [aria-label='Play Fjord FM']");
  ok("a station plays", (await text("#mini-player")).includes("Fjord FM"));
  await press("Songs");
  await p.tap("#music-place li:not([data-blocked]) [aria-label^=Play]");
  await p.tap("#tab-Queue");
  const order = () => p.run(`[...document.querySelectorAll("#music-place li [aria-label^=Play]")].slice(0, 3).map(e => e.getAttribute("aria-label"))`);
  const [row1, row2, row3] = await order();
  await p.drag("#music-place li:first-child [aria-label^=Move]", 0, 122, { steps: 10 });
  await wait(700);
  ok("a row of the queue can be dragged", JSON.stringify(await order()) === JSON.stringify([row2, row3, row1]) && /queue \{"op":"move","id":\d+,"to":3\}/.test(s.log), String(await order()));
  await p.run(`document.querySelector("#music-place li:nth-child(3) [aria-label^=Move]").focus()`);
  await p.key("ArrowUp", "ArrowUp", 38);
  await wait(500);
  ok("and moved with the keyboard", (await order())[1] === row1);
  await p.tap("#mini-player");
  await p.tap("#music-place [aria-label=Pause]");
  ok("music pauses", s.log.includes(`/api/music/control {"op":"pause"}`) && (await get("#music-place [aria-label=Play]", "aria-label")) === "Play");
  await p.tap("#music-place [aria-label=Play]");
  await p.tap("#music-place [aria-label=Next]");
  ok("and skips", s.log.includes(`{"op":"next"}`));
  await p.tap("dialog [aria-label=Close]");

  await p.tap("[data-group=downstairs]");
  ok("a group is chosen", s.log.includes(`/api/group/downstairs {"choose":true}`) && (await get("[data-group=downstairs]", "aria-pressed")) === "true" && (await get("#speaker-office [role=switch]", "aria-checked")) === "true");
  await p.tap("#speaker-office [role=switch]");
  await p.tap("#open-music");
  await p.tap("#tab-Rooms");
  await press("Save these 2 rooms as a group");
  await p.call("Input.insertText", { text: "Big rooms" });
  await press("Save");
  ok("the rooms that play become a group", s.log.includes(`/api/group/Big%20rooms {"rooms":["Den TV","Kitchen"],"choose":true}`) && (await get("dialog [data-group=big-rooms]", "aria-pressed")) === "true");
  await press("Remove the group Big rooms");
  ok("and it can be removed", s.log.includes(`/api/group/big-rooms {"rooms":[]}`) && (await get("[data-group=big-rooms]", "aria-pressed")) === null);
  await p.tap("dialog [aria-label=Close]");

  await p.tap("#power button");
  ok("the meter has a chart", (await p.run(`document.querySelectorAll("dialog [role=gridcell]").length`)) > 40);
  await p.tap("dialog [aria-label=Close]");
  await p.tap("#shopping button");
  await p.tap("dialog input");
  await p.call("Input.insertText", { text: "Bread" });
  await p.tap("dialog [aria-label=Add]");
  ok("something is put on the shopping list", s.log.includes(`/api/list {"add":"Bread"}`) && (await text("dialog")).includes("Bread"));
  await p.tap("dialog [role=checkbox]");
  ok("and ticked", s.log.includes(`/api/list {"id":1,"done":true}`));
  await press("Clear");
  ok("the basket is emptied", s.log.includes(`{"clear_done":true}`) && (await p.run(`document.querySelectorAll("dialog [role=checkbox]").length`)) === 2);
  await p.tap("dialog [aria-label=Close]");
  ok("the page counts along", (await text("#shopping")).includes("2 to buy"), await text("#shopping"));
  await p.tap("#log button");
  await press("Show earlier");
  ok("what happened goes further back", (await p.run(`document.querySelectorAll("dialog li").length`)) === 60, String(await p.run(`document.querySelectorAll("dialog li").length`)));
  await p.tap("dialog [aria-label=Close]");
  await p.tap("#rules button");
  await p.tap("dialog [role=switch]");
  await p.tap("dialog [aria-label='Run Night now']");
  ok("rules can be switched and run", s.log.includes(`/api/rule/evening {"enabled":false}`) && s.log.includes("/api/rule/night/run"));
  await p.tap("dialog [aria-label=Close]");
  await wait(5200);

  const station = "[role=slider]";
  await p.run(`document.querySelector("${station}").focus()`);
  for (let i = 0; i < 6; i++) await p.key("ArrowRight", "ArrowRight", 39);
  ok("the station turns with the keyboard", (await get(station, "aria-valuenow")) === "45");
  await p.drag(station, 120, 0, { steps: 6 });
  await wait(2500);
  ok("and with a finger", Number(await get(station, "aria-valuenow")) > 90, await get(station, "aria-valuenow"));
  const idle = await p.run(`new Promise(done => { let frames = 0, timers = 0; const raf = requestAnimationFrame, st = setTimeout, si = setInterval; window.requestAnimationFrame = f => { frames++; return raf(f); }; window.setTimeout = (...a) => { timers++; return st(...a); }; window.setInterval = (...a) => { timers++; return si(...a); }; st(() => done([frames, timers, document.getAnimations().length]), 3000); })`);
  ok("an idle page asks for no frames, timers or animations", idle.every(n => n === 0), idle.join());
  ok("no errors", p.problems.length === 0, p.problems.join("\n"));
  const ours = p.loaded.filter(l => !l.url.startsWith(s.url)).map(l => l.url);
  ok("nothing comes from elsewhere", ours.length === 0, ours.join());

  const [s2, q] = await open("signin");
  const two = helpers(q);
  ok("signing in is the one thing to do", (await two.text("#main-action")) === "Sign in to Spotify");
  await q.tap("#main-action");
  await two.press("Sign in to Spotify");
  ok("then Spotify's page", (await two.get("dialog a", "href")) === "https://example.com/authorize");
  await q.run(`(() => { const a = document.querySelector("dialog a"); a.removeAttribute("target"); addEventListener("click", e => e.preventDefault(), { once: true }); a.click(); })()`);
  await wait(700);
  await q.tap("#sign-in-address");
  await q.call("Input.insertText", { text: "127.0.0.1:5588/login?code=made-up" });
  await two.press("Finish signing in");
  ok("then it is signed in", s2.log.includes("login?code=made-up") && (await two.text("dialog p")).startsWith("Signed in"), await two.text("dialog p"));
  ok("no errors", q.problems.length === 0, q.problems.join("\n"));

  const [s3, j] = await open("join", { reduced: true });
  const three = helpers(j);
  ok("a new speaker shows itself", (await three.isOpen()) && (await three.text("#sheet-title")) === "Nursery speaker");
  await three.press("Connect");
  ok("and can be connected", s3.log.includes(`/api/join/nursery {"accept":true}`) && (await three.text("dialog")).endsWith("Done"));
  await three.press("Done");
  ok("then its card goes away for good", !(await three.isOpen()));

  const [, l] = await open("lost");
  ok("a lost home says so", (await l.run(`document.querySelector("[role=status]").textContent`)).startsWith("No connection"));

  const [s5, f] = await open("quiet");
  const first = f.loaded.filter(l => !/turn-|sheets/.test(l.url));
  const sum = (r) => first.filter(l => r.test(l.url)).reduce((n, l) => n + (l.bytes ?? 0), 0) / 1000;
  console.log(`     first screen: ${sum(/\.(js|css)|\/$/).toFixed(0)} kB code, ${sum(/woff2/).toFixed(0)} kB type, ${sum(/station/).toFixed(0)} kB station, ${sum(/things\/(?!station)/).toFixed(0)} kB other pictures (${first.length} requests)`);
  void s5;

  const four = helpers(f);
  await f.tap("#open-music");
  await f.tap("#tab-Library");
  await four.press("Songs");
  ok("without the sign-in, the page says where Spotify songs start", (await four.text("#music-place")).includes("For now, songs from Spotify start in the Spotify app.") && (await four.get("#music-place li[data-blocked=spotify] a", "href"))?.startsWith("https://open.spotify.com/track/"));
  ok("and offers no button that fails", (await f.run(`document.querySelectorAll("#music-place li[data-blocked] [aria-label^=Play]").length`)) === 0);
  ok("no errors", f.problems.length === 0, f.problems.join("\n"));
} finally { await b.close(); for (const s of servers) s.stop(); }
process.exit(bad ? 1 : 0);
