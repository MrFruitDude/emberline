"use strict";
const $ = id => document.getElementById(id);
const home = new Map();
let picked = null, seq = 0, source = null, retry = 0;

const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const val = id => { const i = home.get(id); return i ? i.on ?? i.number ?? i.text ?? null : null; };
const ids = (start, end) => [...home.keys()].filter(k => k.startsWith(start) && k.endsWith(end));
const degrees = n => `${n.toLocaleString("en-CA", { maximumFractionDigits: 1 }).replace(/^-0$/, "0").replace("-", "\u2212")}\u00B0`;
const clock = at => new Date(at).toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit", hour12: false });

let noticeTimer;
function say(text, stay) { clearTimeout(noticeTimer); $("notice").textContent = text; if (text && !stay) noticeTimer = setTimeout(() => say(""), 5000); }

async function send(path, body) {
  try {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", "X-Emberline": "1" }, body: JSON.stringify(body ?? {}) });
    if (!r.ok) say(`That did not work: ${(await r.text()).trim() || r.status}`);
  } catch { say("The server did not answer. Check that this phone is on your Tailscale network."); }
}

// What a lamp looks like: CIE x and y, or a colour temperature, as a screen colour.
function screenColour(rid) {
  const mirek = val(`hue.${rid}.mirek`);
  if (mirek) { const t = Math.min(1, Math.max(0, (mirek - 153) / 347)); return `rgb(255 ${Math.round(244 - 70 * t)} ${Math.round(232 - 150 * t)})`; }
  const x = val(`hue.${rid}.color_x`), y = val(`hue.${rid}.color_y`);
  if (!x || !y) return "rgb(255 214 150)";
  const X = x / y, Z = (1 - x - y) / y;
  let rgb = [3.2406 * X - 1.5372 - .4986 * Z, -.9689 * X + 1.8758 + .0415 * Z, .0557 * X - .204 + 1.057 * Z].map(c => Math.max(0, c));
  const top = Math.max(...rgb) || 1;
  rgb = rgb.map(c => Math.round(255 * Math.pow(c / top, 1 / 2.2)));
  return `rgb(${rgb.join(" ")})`;
}

const COLOURS = [["Candle", { mirek: 454 }, "#FFB45E"], ["Warm white", { mirek: 366 }, "#FFD6A0"], ["Daylight", { mirek: 200 }, "#FFF1E4"], ["Rose", { x: .45, y: .24 }, "#FF6FA5"], ["Teal", { x: .18, y: .34 }, "#3FD9C4"], ["Blue", { x: .17, y: .1 }, "#4A6BFF"]];

function drawLights() {
  const lamps = ids("hue.", ".on").map(k => k.split(".")[1]).sort((a, b) => home.get(`hue.${a}.on`).name.localeCompare(home.get(`hue.${b}.on`).name, undefined, { numeric: true }));
  for (const rid of lamps) {
    let e = document.getElementById(`lamp-${rid}`);
    if (!e) {
      const w = make("button", { type: "button", className: "window" }, make("span", { className: "glow" }));
      w.setAttribute("role", "switch");
      w.onclick = () => { const now = val(`hue.${rid}.on`); if (now === null) say(`${home.get(`hue.${rid}.on`).name} is out of reach. Check that it has power.`); else send(`/api/hue/light/${rid}`, { on: !now }); };
      const n = make("button", { type: "button", className: "name" });
      n.onclick = () => { picked = picked === rid ? null : rid; draw(); };
      e = make("div", { className: "lamp", id: `lamp-${rid}` }, w, n);
    }
    $("house").append(e);
    const on = val(`hue.${rid}.on`), level = val(`hue.${rid}.brightness`) ?? 100, name = home.get(`hue.${rid}.on`).name;
    e.className = `lamp ${on === null ? "lost" : on ? "on" : ""}`;
    e.style.setProperty("--level", on ? `${Math.max(8, level)}%` : "0%");
    e.style.setProperty("--glow", on ? screenColour(rid) : "transparent");
    const [w, n] = e.children;
    w.setAttribute("aria-checked", String(on === true));
    w.setAttribute("aria-label", on === null ? `${name}, out of reach` : name);
    n.textContent = name;
    n.setAttribute("aria-label", `Adjust ${name}`);
    n.setAttribute("aria-expanded", String(picked === rid));
  }
  const show = picked && val(`hue.${picked}.on`) !== null;
  $("adjust").hidden = !show;
  if (show) {
    $("adjust-name").textContent = home.get(`hue.${picked}.on`).name;
    const level = val(`hue.${picked}.brightness`);
    $("level").parentElement.hidden = level === null;
    if (document.activeElement !== $("level")) $("level").value = level ?? 100;
    $("colours").hidden = !home.has(`hue.${picked}.color_x`);
  }
}

function toggles(box, list, act) {
  box.replaceChildren(...list.map(([id, name, on]) => {
    const b = make("button", { type: "button", className: "switch", onclick: () => act(id, !on) });
    b.setAttribute("role", "switch"); b.setAttribute("aria-checked", String(on === true)); b.setAttribute("aria-label", name);
    return make("div", { className: "row" }, make("span", { textContent: name }), b);
  }));
}

const waiting = new Map();
function drawHeat() {
  const rooms = ids("hilo.", ".target").map(k => k.split(".")[1]);
  let heating = 0;
  $("heat").replaceChildren(...rooms.map(d => {
    const name = home.get(`hilo.${d}.target`).name, now = val(`hilo.${d}.temperature`), target = waiting.get(d)?.value ?? val(`hilo.${d}.target`), power = val(`hilo.${d}.power`);
    heating += power ?? 0;
    const nudge = by => { const v = Math.min(30, Math.max(5, target + by)); clearTimeout(waiting.get(d)?.timer); waiting.set(d, { value: v, timer: setTimeout(async () => { await send(`/api/hilo/target/${d}`, { celsius: v }); setTimeout(() => { waiting.delete(d); draw(); }, 4000); }, 900) }); draw(); };
    const title = name[0].toUpperCase() + name.slice(1);
    const about = now === null ? "Out of reach" : `${degrees(now)} now${power ? `, heating with ${Math.round(power)} W` : ", not heating"}`;
    const step = make("div", { className: "step" });
    if (target !== null) {
      const less = make("button", { type: "button", textContent: "\u2212", onclick: () => nudge(-.5) }), more = make("button", { type: "button", textContent: "+", onclick: () => nudge(.5) });
      less.setAttribute("aria-label", `Lower ${title}`); more.setAttribute("aria-label", `Raise ${title}`);
      step.append(less, make("output", { textContent: degrees(target) }), more);
    }
    return make("div", { className: "row heat" }, make("div", {}, make("strong", { textContent: title }), make("span", { textContent: about })), step);
  }));
  const meter = ids("hilo.", ".power").find(k => !home.has(k.replace(".power", ".target")));
  const total = meter ? val(meter) : null;
  $("power").textContent = total === null ? "" : `The home is using ${(total / 1000).toFixed(1)} kW, ${Math.round(heating)} W of it for heating.`;
}

const held = new Map();
function drawMusic() {
  const rooms = ids("room.", ".chosen").map(k => k.split(".")[1]).sort(), account = val("music.account");
  $("music").hidden = !rooms.length && !account;
  const title = val("music.title"), who = val("music.artists");
  $("playing").textContent = account === "none" ? "Sign in once, and Emberline appears as a speaker in your Spotify app."
    : account === "waiting" ? "" : account === "failed" ? "Spotify did not accept that sign-in. Start again."
    : title && val("music.playing") !== null ? `${val("music.playing") ? "Playing" : "Paused:"} ${title}${who ? ` by ${who}` : ""}.` : "Nothing is playing. Choose Emberline as the speaker in your Spotify app.";
  $("sign-in").hidden = !["none", "waiting", "failed"].includes(account);
  $("sign-in-start").hidden = account === "waiting";
  $("sign-in-end").hidden = account !== "waiting";
  if (account === "waiting") $("sign-in-link").href = val("music.sign_in");
  for (const r of rooms) {
    let e = document.getElementById(`room-${r}`);
    const name = home.get(`room.${r}.chosen`).name;
    if (!e) {
      const level = make("input", { type: "range", min: 0, max: 100, onpointerdown: () => held.set(r, true), onchange: ev => { held.delete(r); send(`/api/room/${r}`, { volume: Number(ev.target.value) }); } });
      level.setAttribute("aria-label", `Volume in ${name}`);
      const b = make("button", { type: "button", className: "switch", onclick: () => send(`/api/room/${r}`, { on: !val(`room.${r}.chosen`) }) });
      b.setAttribute("role", "switch"); b.setAttribute("aria-label", `Play in ${name}`);
      e = make("div", { className: "row speaker", id: `room-${r}` }, make("span", { textContent: name }), level, b);
      $("speakers").append(e);
    }
    const [, level, b] = e.children, volume = val(`room.${r}.volume`), on = val(`room.${r}.chosen`) === true;
    level.style.visibility = volume === null || !on ? "hidden" : "";
    if (!held.has(r) && document.activeElement !== level) level.value = volume ?? 0;
    b.setAttribute("aria-checked", String(on));
  }
}

const WORDS = { clearsky: "clear", fair: "mostly clear", partlycloudy: "partly cloudy", cloudy: "cloudy", fog: "foggy" };
function weather(symbol) {
  const s = (symbol ?? "").replace(/_.*/, "");
  if (WORDS[s]) return WORDS[s];
  const kind = s.includes("sleet") ? "sleet" : s.includes("snow") ? "snow" : s.includes("rain") ? "rain" : "";
  return `${s.startsWith("light") ? "light " : s.startsWith("heavy") ? "heavy " : ""}${kind}${s.includes("thunder") ? " and thunder" : ""}`.trim();
}

function draw() {
  const t = val("weather.temperature"), up = val("sun.up");
  $("outside").textContent = t === null ? "Your home" : `${degrees(Math.round(t))} and ${weather(val("weather.symbol"))} outside`;
  const rise = val("sun.rise"), set = val("sun.set");
  $("sun").textContent = rise && set ? (up ? `Sunset is at ${clock(set)}.` : `Sunrise is at ${clock(rise)}.`) : "";
  document.documentElement.classList.toggle("day", up === true);
  drawLights();
  const groups = ids("hue.", ".group_on").filter(k => !home.get(k).name.startsWith("hue.")).map(k => [k.split(".")[1], home.get(k).name, val(k)]);
  toggles($("rooms"), groups, (id, on) => send(`/api/hue/group/${id}`, { on }));
  $("scenes").replaceChildren(...ids("hue.", ".scene").map(k => { const b = make("button", { type: "button", textContent: home.get(k).name, onclick: () => send(`/api/hue/scene/${k.split(".")[1]}`) }); b.setAttribute("aria-pressed", String(val(k) === true)); return b; }));
  drawMusic();
  drawHeat();
}

// Hours in a row with the same weather become one line, so a change stands out.
async function drawHours() {
  try {
    const all = await (await fetch("/api/forecast")).json(), now = Date.now() - 3600e3, runs = [];
    for (const h of all.filter(h => Date.parse(h.time) > now).slice(0, 24)) {
      const sky = weather(h.symbol), last = runs.at(-1);
      if (last?.sky === sky) { last.end = h.time; last.temps.push(h.temperature); last.wet += h.rain ?? 0; }
      else runs.push({ sky, start: h.time, end: h.time, temps: [h.temperature], wet: h.rain ?? 0 });
    }
    $("hours").replaceChildren(...runs.map(r => {
      const low = Math.round(Math.min(...r.temps)), high = Math.round(Math.max(...r.temps));
      const until = clock(Date.parse(r.end) + 3600e3);
      return make("li", {}, make("span", { textContent: `${clock(r.start)} to ${until}` }), make("strong", { textContent: r.sky[0].toUpperCase() + r.sky.slice(1) }), make("span", { textContent: (low === high ? degrees(low) : `${degrees(low)} to ${degrees(high)}`) + (r.wet >= .1 ? `, ${r.wet.toFixed(1)} mm` : "") }));
    }));
  } catch { /* The live connection reports a server that is gone. */ }
}

function take(items) { for (const i of items) home.set(i.id, { ...i, name: i.name ?? home.get(i.id)?.name ?? i.id }); draw(); }

async function start() {
  source?.close();
  try {
    const r = await fetch("/api/home");
    if (!r.ok) throw new Error(r.status === 403 ? "This account may not control this home." : "The server had a problem.");
    const s = await r.json();
    home.clear(); seq = s.seq; take(s.items); say(""); retry = 0; drawHours();
  } catch (e) {
    say(e instanceof TypeError ? "No connection to your home. Trying again." : e.message, true);
    setTimeout(start, Math.min(30000, 1000 * 2 ** retry++));
    return;
  }
  source = new EventSource(`/api/changes/${seq}`);
  source.addEventListener("change", e => { say(""); take(JSON.parse(e.data).items); });
  source.addEventListener("reload", start);
  source.onopen = () => say("");
  source.onerror = () => { say("No connection to your home. Trying again.", true); if (source.readyState === EventSource.CLOSED) setTimeout(start, 3000); };
}

$("colours").append(...COLOURS.map(([name, body, colour]) => { const b = make("button", { type: "button", title: name, onclick: () => send(`/api/hue/light/${picked}`, { on: true, ...body }) }); b.style.background = colour; b.setAttribute("aria-label", name); return b; }));
$("level").onchange = e => { send(`/api/hue/light/${picked}`, { on: true, percent: Number(e.target.value) }); e.target.blur(); };
$("sign-in-start").onclick = () => send("/api/sign-in/spotify");
$("sign-in-end").onsubmit = e => { e.preventDefault(); send("/api/sign-in/spotify", { address: $("sign-in-address").value }); $("sign-in-address").value = ""; };
$("adjust").onsubmit = e => e.preventDefault();
document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
setInterval(drawHours, 600000);
start();
