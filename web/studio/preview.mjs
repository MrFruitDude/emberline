// Serves the page with a made-up home, so it can be looked at without a real one.
//
//     node web/studio/preview.mjs [port] [playing|quiet|signin|join|lost]
//
// Port 0 takes any free one, and the first line it prints says which.
// It answers commands the way Emberline does and never leaves this machine.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { more } from "./preview_music.mjs";

const root = join(import.meta.dirname, "../../page");
const port = Number(process.argv[2] ?? 8150), mood = process.argv[3] ?? "playing";
const web = await readFile(join(root, "../server/page.blood"), "utf8");
const POLICY = /const POLICY: str = "(.*)"/.exec(web)[1];

const home = new Map();
const put = (id, name, value) => home.set(id, { id, name, ...(value === null ? {} : typeof value === "boolean" ? { on: value } : typeof value === "number" ? { number: value } : { text: value }), changed_ms: Date.now() });
const playing = mood === "playing" || mood === "join";

[["Reading lamp", true, 72, 420], ["Hallway", true, 35, 300], ["Kitchen counter", true, 100, 250], ["Window ledge", true, 60, [.45, .24]], ["Bookshelf", true, 48, [.18, .34]], ["Bedside left", false, 20, 454], ["Bedside right", false, 20, 454], ["Dining table", false, 80, 366], ["Studio desk", false, 90, 230], ["Porch", null, null, null], ["Bathroom mirror", false, 100, 240]].forEach(([name, on, level, tone], i) => {
  const k = `hue.lamp${i}`, lit = mood === "quiet" ? on === null ? null : false : on;
  put(`${k}.on`, name, lit); put(`${k}.brightness`, name, level);
  put(`${k}.mirek`, name, typeof tone === "number" ? tone : null);
  if (i % 3 !== 2) { put(`${k}.color_x`, name, Array.isArray(tone) ? tone[0] : .45); put(`${k}.color_y`, name, Array.isArray(tone) ? tone[1] : .41); }
});
[["Living room", true, 64], ["Kitchen", true, 100], ["Bedroom", false, 0], ["Studio", false, 0]].forEach(([name, on, level], i) => { put(`hue.group${i}.group_on`, name, mood === "quiet" ? false : on); put(`hue.group${i}.group_brightness`, name, level); });
[["Evening", true, "Living room"], ["Bright", false, "Living room"], ["Reading", false, "Studio"], ["Film night", false, "Living room"], ["Night light", false, "Bedroom"], ["Bright", false, "Kitchen"]].forEach(([name, on, room], i) => { put(`hue.scene${i}.scene`, name, on && mood !== "quiet"); put(`hue.scene${i}.scene_room`, name, room); });
[["Wake up", true], ["Lights off at midnight", false]].forEach(([name, on], i) => put(`hue.auto${i}.enabled`, name, on));
put("hue.button1.button", "Hallway dimmer", "initial_press 2026-01-01T08:00:00Z"); put("hue.power1.battery", "Hallway dimmer", 64);
[["living room", 21.2, 21, 850], ["bedroom", 18.4, 18, 0], ["studio", 19.6, 20, 420]].forEach(([name, now, goal, power], i) => { const k = `hilo.${i + 2}`; put(`${k}.temperature`, name, now); put(`${k}.target`, name, goal); put(`${k}.power`, name, power); });
put("hilo.1.power", "Meter", 1080); // Lower than the heaters, as the real one can be.
put("weather.temperature", "Outside", -4.2); put("weather.symbol", "Weather", "lightsnow"); put("weather.wind", "Wind", 18); put("weather.humidity", "Outside humidity", 71); put("weather.cloud", "Cloud cover", 90);
const day = 86400e3, at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return new Date(d < Date.now() ? +d + day : d).toISOString(); };
put("sun.up", "Sun is up", false); put("sun.rise", "Next sunrise", at(7, 33)); put("sun.set", "Next sunset", at(16, 18)); put("sun.dusk", "Next dusk", at(16, 51)); put("sun.dawn", "Next dawn", at(7, 0));
[["Kitchen", true, 46], ["Den TV", true, 38], ["Office", false, 30], ["Bedroom display", true, 22], ["Soundbar", false, 40]].forEach(([name, on, volume]) => {
  const k = `room.${name.toLowerCase().replaceAll(" ", "-")}`;
  put(`${k}.chosen`, name, on); put(`${k}.connected`, name, name !== "Soundbar"); put(`${k}.volume`, name, name === "Soundbar" ? null : volume);
  if (name === "Den TV") put(`${k}.delay`, name, 35);
});
put("music.account", "Spotify", mood === "signin" ? "none" : "ready"); put("music.sign_in", "Sign-in page", "");
if (mood === "join") { put("join.nursery.waiting", "Nursery speaker", true); put("join.nursery.code", "Nursery speaker", "418 203"); }

const rooms = () => [...home.values()].filter(i => /^room\..*\.chosen$/.test(i.id));
put("group.all-speakers.rooms", "All speakers", rooms().map(r => r.name).join(", "));
put("group.downstairs.rooms", "Downstairs", "Kitchen, Den TV, Office"); put("group.downstairs.spotify", "Downstairs", false);
const refused = [{ id: "old-tablet", name: "Old tablet" }];
const own = new Map(); // What a speaker calls itself, when the room has another name now.
const speakers = () => ({ rooms: rooms().map((r, i) => { const id = r.id.split(".")[1]; return { id, name: r.name, own_name: own.get(id) ?? r.name, way: ["google", "joined", "google", "joined", "airplay"][i] ?? "joined", off_ms: [1.1, .06, null, .2, null][i] ?? null, worst_ms: [3.4, .27, null, .5, null][i] ?? null, seconds_ago: [2, 1, null, 3, null][i] ?? null }; }), refused });
// What a look around the home network finds. An address is never told.
const near = (id, name, model, kind, way, more = {}) => ({ id, name, model, kind, way, code: false, problem: "", here: "", ...more });
let nearby = [near("google-aaa1", "Bathroom speaker", "Google Home Mini", "speaker", "google"), near("airplay-223344556677", "Bookshelf", "One", "speaker", "airplay"), near("airplay-445566778899", "Guest room", "One", "speaker", "airplay", { problem: "It wants a password, which Emberline cannot give yet" }), near("google-aaa3", "Hall screen", "Google Nest Hub", "display", "google"), near("google-aaa4", "Kitchen", "Google Home Mini", "speaker", "google", { here: "Kitchen" }), near("google-aaa2", "Loft TV", "BRAVIA 4K", "tv", "google"), near("airplay-554433221100", "Office display", "Portal", "display", "airplay", { here: "Office" }), near("airplay-334455667788", "Studio soundbar", "Bar", "soundbar", "airplay", { code: true }), near("google-aaa5", "Upstairs", "Google Cast Group", "group", "google", { problem: "It is a group from the Google Home app. Add its speakers one by one, and they play together here" })];
let looked = false, finds = 0, pairing = null;
const adding = (stage, why = "") => { change("speakers.adding_why", why); change("speakers.adding", stage); };
function takeOn(f, room) {
  const k = `room.${room.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, tv = f.kind === "tv";
  put(`${k}.with_all`, room, null); change(`${k}.with_all`, !tv); put(`${k}.chosen`, room, null); change(`${k}.chosen`, !tv); put(`${k}.connected`, room, null); change(`${k}.connected`, !tv);
  if (!tv) change("group.all-speakers.rooms", `${home.get("group.all-speakers.rooms").text}, ${room}`);
  f.here = room; change("speakers.found", ++finds); adding("done");
}
function speakerCommand(what, b) {
  if (what === "look") { change("speakers.look", "looking"); setTimeout(() => { looked = true; change("speakers.look", ""); change("speakers.found", ++finds); }, 1500); return true; }
  if (what === "code") {
    if (!/^[\d ]*$/.test(b.code)) return "type the digits that the speaker shows";
    if (!pairing) return "no speaker waits for a code now";
    const { f, room, timer } = pairing;
    pairing = null; clearTimeout(timer);
    if (!b.code) adding("failed", "No code was typed in"); else { adding("checking"); setTimeout(() => b.code.replaceAll(" ", "") === "2468" ? takeOn(f, room) : adding("failed", "That was not the right code. Start again, and it shows a new one"), 700); }
    return true;
  }
  const f = nearby.find(x => x.id === b.id), room = (b.room || f?.name || "").trim();
  if (!looked || !f) return "that speaker was not found. Look again";
  if (f.here) return `it is here already, as "${f.here}"`;
  if (f.problem) return f.problem;
  if (rooms().some(r => r.name.toLowerCase() === room.toLowerCase())) return `another room is called "${room}". Choose another name`;
  if (f.code) { adding("connecting"); pairing = { f, room, timer: setTimeout(() => adding("code"), 700) }; } else takeOn(f, room);
  return true;
}
const kept = [0, 1, 2, 3, 7, 14, 31, 61].map(d => ({ time: new Date(Date.now() - d * 86400e3 - 5 * 3600e3).toISOString(), bytes: 1_260_000 - d * 9_000 }));
put("backup.last", "Last backup", kept[0].time); put("backup.running", "Backup running", false); put("backup.problem", "Backup problem", mood === "quiet" ? "The disk is full" : "");
if (mood === "playing") {
  put("hilo.challenge.phase", "Hilo challenge", "planned"); put("hilo.challenge.joined", "Taking part", true);
  put("hilo.challenge.start", "Challenge starts", at(17, 0)); put("hilo.challenge.end", "Challenge ends", at(21, 0));
}
put("hilo.season.savings", "Earned this season", 42.5); put("hilo.gateway.connected", "Hilo gateway", true); put("backup.good", "Backup", mood !== "quiet");
const shopping = { version: 1, items: ["Oat milk", "Coffee beans", "Lemons"].map((name, i) => ({ id: i + 1, name, done: i === 2 })) };
put("list.shopping", "Shopping list", shopping.version);
// The server sends every field, and null for what a rule does not use.
const NONE = { at: null, offset_min: null, days: null, when: null, from: null, until: null, only_if: null }, NO_ACT = { light: null, group: null, scene: null, thermostat: null, on: null, percent: null, mirek: null, celsius: null };
const fullRule = r => ({ ...NONE, ...r, then: r.then.map(a => ({ ...NO_ACT, ...a })) });
const rules = mood === "signin" ? [] : [
  { id: "evening", rule: fullRule({ name: "Evening", at: "sunset", offset_min: -20, then: [{ scene: "scene0" }] }), on: true, next_ms: Date.parse(at(15, 58)), problem: null },
  { id: "night", rule: fullRule({ name: "Night", at: "23:30", days: ["sun", "mon"], then: [{ group: "group0", on: false }, { thermostat: 3, celsius: 17 }] }), on: false, next_ms: null, problem: null },
  { id: "hall", rule: fullRule({ name: "Hallway at night", when: { id: "hue.sensor.motion", on: true, above: null, below: null, text: null }, from: "22:00", until: "06:00", only_if: [{ id: "sun.up", on: false, above: null, below: null, text: null }], then: [{ light: "lamp1", on: true, percent: 15 }] }), on: true, next_ms: null, problem: null },
  { id: "broken", rule: fullRule({ name: "Too hot", at: "08:00", then: [{ thermostat: 2, celsius: 45 }] }), on: true, next_ms: null, problem: "celsius must be from 5 to 30" },
];
put("list.rules", "Rules", 1);
put("hue.sensor.motion", "Hallway sensor", false); put("hue.warmth.temperature", "Hallway sensor", 19.4); put("hue.cell.battery", "Hallway sensor", 81);
for (const r of rules) if (!r.problem) { put(`rule.${r.id}.on`, r.rule.name, r.on); put(`rule.${r.id}.ran`, r.rule.name, ""); }
const told = ["Reading lamp, Hallway and Bookshelf turned on", "Scene Evening chosen", "Rule Evening ran", "Living room set to 21 \u00b0C", "Music started", "Hallway sensor saw movement", "The sun set", "Porch out of reach", "Studio set to 20 \u00b0C", "Bedside left turned off", "The sun rose", "Rule Night ran"];
const log = Array.from({ length: 60 }, (_, i) => ({ at_ms: Date.now() - 600e3 - i * 47 * 60e3, text: told[i % told.length], ids: [["hue.lamp0.on"], ["hue.scene0.scene"], ["rule.evening.ran"], ["hilo.2.target"], ["music.playing"], ["hue.sensor.motion"], ["sun.up"], ["hue.lamp9.on"], ["hilo.4.target"], ["hue.lamp5.on"], ["sun.up"], ["rule.night.ran"]][i % told.length] }));
const PAST = [
  [/\.motion$/, (h, i) => ({ on: h > 7 && h < 23 && i % 7 < 2 })],
  [/\.on$/, (h, i) => ({ on: h >= 17.5 || h < .5 || (h > 7 && h < 8.5) })],
  [/\.brightness$/, h => ({ number: h >= 21 || h < 1 ? 28 : h > 17 ? 72 : 100 })],
  [/\.target$/, h => ({ number: h > 6 && h < 22 ? 21 : 18 })],
  [/power$/, (h, i) => ({ number: 700 + 900 * Math.max(0, Math.sin((h - 5) / 3)) + 120 * Math.sin(i * 1.7) })],
  [/weather\.temperature$/, (h, i) => ({ number: -6 + 4 * Math.sin((h - 9) / 3.8) + .3 * Math.sin(i) })],
  [/weather\.(wind|humidity|cloud)$/, (h, i) => ({ number: 40 + 20 * Math.sin(h / 4) + 3 * Math.sin(i) })],
  [/./, (h, i) => ({ number: 19.6 + 1.7 * Math.sin((h - 9) / 3.8) + .1 * Math.sin(i) })],
];
// As `history.Drawn`: an object, whose points hold until the next one.
const past = (id, from, to, most) => { const say = PAST.find(([r]) => r.test(id))[1]; let last = ""; return { id, from_ms: from, to_ms: to, thinned: false, points: Array.from({ length: most }, (_, i) => { const at_ms = Math.round(from + (to - from) * i / most), d = new Date(at_ms); if (at_ms > Date.now()) return null; if (i > most * .3 && i < most * .34) return { at_ms }; return { at_ms, ...say(d.getHours() + d.getMinutes() / 60, i) }; }).filter(p => { const { at_ms, ...v } = p ?? {}, now = JSON.stringify(v), fresh = p && now !== last; if (p) last = now; return fresh; }) }; };

// ---- a made-up music library, about as large as a real one
const pick = (list, i) => list[i % list.length];
const ARTISTS = ["The Paper Harbour", "Ines Valdor", "Northern Static", "Kite Season", "Marlow & Finch", "Oda Bright", "Glass Orchard", "Tomas Reyel"];
const WORDS_A = ["Slow", "Golden", "Winter", "Paper", "Quiet", "Electric", "Salt", "Hollow", "Violet", "Distant"], WORDS_B = ["Lantern", "Harbour", "Signal", "Garden", "Mirror", "Engine", "River", "Letters", "Window", "Tide"];
const music = (uri, kind, title, artists = "", more = {}) => ({ uri, kind, title, artists, album: "", seconds: 0, art: "", favourite: false, ...more });
const local = mood === "playing" || mood === "join" ? "ready" : "none";
const songs = Array.from({ length: 1000 }, (_, i) => music(i % 3 === 1 ? `apple:track:${1000 + i}` : `spotify:track:made${i}up`, "track", `${pick(WORDS_A, i)} ${pick(WORDS_B, Math.floor(i / 10) + i)}`, pick(ARTISTS, i * 3), { album: "Night Ferry", seconds: 150 + (i * 37) % 140, art: `/art/${i % 24}.svg`, favourite: i % 9 === 0 }));
const stations = ["Harbour Radio", "Classic Strings", "Jazz at Night", "Morning News"].map((n, i) => music(`stream:https://radio.example/${i}`, "station", n, "", { favourite: i === 0 }));
const ambient = ["Rain", "Ocean", "Brown noise", "Fan"].map(n => music(`ambient:${n.toLowerCase().replace(" ", "-")}`, "ambient", n));
const recordings = ["Grandmother's stories", "Piano, March"].map(n => music(`file:${n}.m4a`, "recording", n));
const playlists = Array.from({ length: 516 }, (_, i) => ({ id: i + 1, name: i < 2 ? ["Dinner", "Sunday"][i] : `${pick(WORDS_B, i)} ${pick(["mix", "nights", "drive", "sessions", "favourites"], i >> 1)} ${i}`, favourite: i === 1 || i === 7, spotify: i > 1, from: i < 2 ? "" : i % 9 === 4 ? "apple" : "spotify", uris: i % 11 === 5 ? [] : songs.slice(i, i + 12 + i % 20).map(s => s.uri) }));
Object.assign(playlists[515], { name: "Made by Spotify", from: "spotify", hidden: true, uris: [] });
Object.assign(playlists[4], { name: "Old Apple favourites", from: "apple", uris: songs.filter(s => s.uri.startsWith("apple")).slice(0, 14).map(s => s.uri) });
playlists[0].uris = [songs[3], stations[1], recordings[1], songs[0]].map(s => s.uri);
const shelf = new Map([...songs, ...stations, ...ambient, ...recordings].map(i => [i.uri, i]));
const queue = { rows: [], now: 0, shuffled: false, repeat: "off" };
let rowId = 0, look = 0, changes = 1;
const looks = new Map();
const rows = uris => uris.map(uri => ({ id: ++rowId, item: shelf.get(uri) }));
queue.rows = rows(local === "ready" ? songs.filter(s => s.uri.startsWith("spotify")).slice(0, 9).map(s => s.uri) : [stations[0].uri, recordings[1].uri]);
put("music.library_account", "Spotify library", "ready"); put("music.can_start_spotify", "Starts Spotify songs", local === "ready"); put("music.library_sign_in", "Sign-in page", "");
put("music.queue", "Queue", 1); put("music.library", "Library", 1); put("music.found", "Search", 0);
put("music.shuffle", "Shuffle", false); put("music.repeat", "Repeat", "off"); put("music.crossfade", "Crossfade", 0); put("music.problem", "Problem", "");
function heard(playing) {
  const i = queue.rows[queue.now]?.item;
  const station = i?.kind === "station";
  return { "music.playing": i ? playing : null, "music.source": i?.kind ?? "", "music.title": station ? "" : i?.title ?? "", "music.station": station ? i.title : "", "music.artists": i?.artists ?? "", "music.art": i?.art ?? "", "music.length": i?.kind === "recording" ? 754 : i?.seconds ?? 0, "music.started_ms": Date.now() - 48e3, "music.position": 48 };
}
if (mood !== "signin") for (const [id, v] of Object.entries(heard(playing))) put(id, id, v);

const extra = more({ songs, music, shelf, put, change: (id, v) => change(id, v), home, heard, queue, playlists, radio: local === "ready" });
function musicCommand(what, b) {
  const done = extra.command(what, b);
  if (done !== undefined) return done;
  if (what === "control" && b.op === "stop") { for (const [id, v] of Object.entries({ "music.playing": null, "music.title": "", "music.station": "" })) change(id, v); return true; }
  const tell = playing => { for (const [id, v] of Object.entries(heard(playing))) change(id, v); };
  const touched = what => change(`music.${what}`, ++changes);
  if (what === "control") {
    if (b.op === "play" || b.op === "pause") return change("music.playing", b.op === "play"), true;
    if (b.op === "next" || b.op === "previous") queue.now = Math.min(queue.rows.length - 1, Math.max(0, queue.now + (b.op === "next" ? 1 : -1)));
    if (b.op === "seek") return change("music.started_ms", Date.now() - b.seconds * 1000), true;
    if (b.op === "crossfade") return change("music.crossfade", b.seconds), true;
    tell(true); touched("queue");
  } else if (what === "queue") {
    const at = queue.rows.findIndex(r => r.id === b.id);
    if (b.op === "go") { queue.now = at; tell(true); }
    if (b.op === "remove") queue.rows.splice(at, 1);
    if (b.op === "move") queue.rows.splice(b.to, 0, ...queue.rows.splice(at, 1));
    if (b.op === "clear") queue.rows.splice(queue.now + 1);
    if (b.op === "shuffle") change("music.shuffle", b.on);
    if (b.op === "repeat") change("music.repeat", b.how);
    touched("queue");
  } else if (what === "play") {
    if (b.playlist) { // A list whose songs are hidden plays by its own address.
      const p = playlists.find(p => p.id === b.playlist);
      if (!p.hidden) return false;
      for (const [id, v] of Object.entries({ "music.source": "spotify", "music.title": "First of the list", "music.artists": "Glass Orchard", "music.playing": true, "music.problem": "" })) change(id, v);
      return true;
    }
    if (b.address) shelf.set(`stream:${b.address}`, music(`stream:${b.address}`, "station", new URL(b.address).host));
    const uris = b.uris ?? [`stream:${b.address}`];
    if (uris.some(u => (u.startsWith("apple:") && shelf.get(u).note !== "") || (u.startsWith("spotify:") && local !== "ready"))) return false;
    if (b.when === "next") queue.rows.splice(queue.now + 1, 0, ...rows(uris)); else if (b.when === "last") queue.rows.push(...rows(uris));
    else { queue.rows = rows(uris); queue.now = b.first ?? 0; tell(true); }
    touched("queue");
  } else if (what === "favourite") {
    if (b.uri) shelf.get(b.uri).favourite = b.on; else playlists.find(p => p.id === b.playlist).favourite = b.on;
    touched("library");
  } else if (what === "playlist") {
    let p = playlists.find(p => p.id === b.id);
    if (!p) playlists.unshift(p = { id: 1000 + playlists.length, name: b.name, favourite: false, spotify: false, from: "", uris: b.uris ?? [] });
    if (b.name) p.name = b.name;
    if (b.uris) p.uris = b.uris;
    if (b.add) p.uris.push(...b.add);
    if (b.remove) playlists.splice(playlists.indexOf(p), 1);
    touched("library");
  } else return false;
  return true;
}
function musicAnswer(path, ask) {
  const [place, id] = path.split("/").slice(3);
  const found = extra.answer(place, id, ask);
  if (found !== undefined) return found;
  if (place === "library") {
    const words = (ask.get("text") ?? "").toLowerCase(), kind = ask.get("kind");
    const items = [...shelf.values()].filter(i => (!kind || i.kind === kind) && (!ask.get("favourites") || i.favourite) && `${i.title} ${i.artists}`.toLowerCase().includes(words)).slice(0, 500);
    return { items, folders: [], problem: "" };
  }
  if (place === "browse") return { items: ask.get("path") ? [] : ask.get("place") === "ambient" ? ambient : recordings, folders: ask.get("path") || ask.get("place") === "ambient" ? [] : ["Concerts"], problem: "" };
  if (place === "playlists") return { playlists: playlists.map(({ uris, ...p }) => ({ ...p, items: uris.length })) };
  if (place === "playlist") { const { uris, hidden, ...p } = playlists.find(p => p.id === Number(id)); if (hidden) setTimeout(() => change("music.problem", "Spotify does not show the songs of this playlist. It can still be played as a whole"), 200); return { ...p, items: uris.map(u => shelf.get(u)) }; }
  if (place === "queue") return queue;
  if (place === "history") return { plays: [stations[2], songs[0], songs[2], stations[2], songs[1]].map((item, i) => ({ at: Date.now() / 1000 - i * 900, item })) };
  if (place === "found") return looks.get(Number(id));
}
const cover = n => { const h = n * 47 % 360, r = 90 + n * 31 % 120; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="hsl(${h} 38% 26%)"/><circle cx="${120 + n * 53 % 190}" cy="${130 + n * 29 % 170}" r="${r}" fill="hsl(${(h + 34) % 360} 72% 62%)"/><path d="M0 ${250 + n * 17 % 90}Q200 ${190 + n * 23 % 120} 400 ${270 + n * 11 % 70}V400H0z" fill="hsl(${(h + 190) % 360} 34% 17%)"/></svg>`; };

const tune = { stage: "idle", why: "", seconds: 0, reference: "", clipped: false, applied: false, can_undo: false, rooms: [] };
put("tune.stage", "Timing", "idle");
let tuneTimers = [];
// Rooms as a phone might hear them: how loud, how dull, and from which band on they play at all.
const HEARD = [[-11, -.5, 4], [6, .1, 0], [2, .45, 3], [-3, .3, 2]];
const roomSound = new Map();
let sounding = null;
const shape = (i, n) => Array.from({ length: 26 }, (_, b) => HEARD[i % 4][0] - 40 - Math.max(0, HEARD[i % 4][2] - b) * 6 + (b - 12) * HEARD[i % 4][1] * n + 2.6 * n * Math.sin(b * (.7 + i * .23) + i * 2));
const soundOf = (id) => roomSound.get(id) ?? { on: true, measured: false, trim: 0, most: 100, sides: "both", sound: [], after: [], low_end: 0 };
const soundTold = () => ({ on: home.get("sound.on")?.on === true, can_undo: tune.can_undo, areas: roomSound.areas ?? [], rooms: rooms().map(r => ({ id: r.id.split(".")[1], name: r.name, ...soundOf(r.id.split(".")[1]) })) });
function soundCommand(b) {
  for (const k of ["on", "quiet", "night"]) if (k in b) { if (!home.has(`sound.${k}`)) put(`sound.${k}`, "Sound", null); change(`sound.${k}`, b[k]); }
  if (b.areas) roomSound.areas = b.areas;
  return true;
}
function roomSoundCommand(id, b) {
  const r = { ...soundOf(id) };
  if ("matched" in b) r.on = b.matched;
  for (const k of ["trim", "most", "sides"]) if (k in b) { r[k] = b[k]; if (!home.has(`room.${id}.${k}`)) put(`room.${id}.${k}`, home.get(`room.${id}.chosen`).name, null); change(`room.${id}.${k}`, b[k]); }
  roomSound.set(id, r);
  return true;
}
function stage(to, more = {}) { Object.assign(tune, { stage: to }, more); change("tune.stage", to); }
function tuneCommand(what, b, size) {
  if (!what) {
    if (!(b.rooms?.length >= (b.more ? 1 : 2))) return false;
    sounding = b.whole ? { take: 1, names: b.rooms } : null;
    if (b.whole) {
      const before = b.more ? tune.rooms.filter(r => r.sound === "good") : [];
      Object.assign(tune, { why: "", reference: b.reference, applied: false, whole: true, take: 1, near: [b.rooms.slice(0, 2)], rooms: [...before, ...b.rooms.map((room, i) => ({ room, name: home.get(`room.${room}.chosen`).name, heard: true, late_ms: [0, 46.4, -2.1, 12][i], delay_ms: 0, next_ms: 0, tone: true, sound: i === 2 && !b.more ? "far" : "good", louder_db: i === 2 && !b.more ? null : [-6.2, 11.4, 1, -3][i] }))] });
      stage("waking");
      tuneTimers = [setTimeout(() => stage("playing", { seconds: 2 }), 700), setTimeout(() => stage("waiting"), 2700)];
      return true;
    }
    tune.whole = false;
    Object.assign(tune, { why: "", reference: b.reference, applied: false, rooms: b.rooms.map((room, i) => ({ room, name: home.get(`room.${room}.chosen`).name, heard: i !== 3, late_ms: i === 3 ? null : [0, 146.4, -2.1, 0, 38][i] ?? 12, confidence: 9, spread_ms: 1, delay_ms: 0, next_ms: 0 })) });
    stage("waking");
    tuneTimers = [setTimeout(() => stage("playing", { seconds: 2 }), 700), setTimeout(() => stage("waiting"), 2700)];
  } else if (what === "stop") { tuneTimers.forEach(clearTimeout); stage("failed", { why: "stopped" }); }
  else if (what === "recording") { if (tune.stage !== "waiting" || size < 40_000) return false; stage("working");
    // The faint ones play once more.
    if (sounding?.take === 1 && sounding.names.length > 1) { sounding.take = 2; tuneTimers = [setTimeout(() => stage("playing", { seconds: 1.5, take: 2 }), 300), setTimeout(() => stage("waiting"), 1800)]; }
    else setTimeout(() => stage("done"), 200); }
  else if (what === "apply") {
    Object.assign(tune, { applied: true, can_undo: true });
    if (tune.whole) { tune.rooms.forEach((r, i) => { if (r.sound === "good") roomSound.set(r.room, { ...soundOf(r.room), measured: true, sound: shape(i, 1), after: shape(i, .38), low_end: [125, 50, 100, 80][i] }); }); for (const [k, v] of [["ready", true], ["quiet", true], ["night", 100], ["on", true]]) { if (!home.has(`sound.${k}`)) put(`sound.${k}`, "Sound", null); change(`sound.${k}`, v); } }
  }
  else if (what === "undo") { if (tune.whole) { roomSound.clear(); change("sound.on", false); change("sound.ready", false); } stage("idle", { applied: false, can_undo: false, rooms: [] }); }
  else return false;
  return true;
}

let seq = 1;
const open = new Set();
const reload = () => { for (const r of open) r.write(`event: reload\nid: ${++seq}\ndata: ${JSON.stringify({ seq, items: [] })}\n\n`); };
function change(id, value) {
  const old = home.get(id);
  put(id, old?.name ?? id, value);
  const { name, ...item } = home.get(id);
  if (name) item.name = name;
  for (const r of open) r.write(`event: change\nid: ${++seq}\ndata: ${JSON.stringify({ seq, items: [item] })}\n\n`);
}
const skies = ["lightsnow", "lightsnow", "cloudy", "cloudy", "cloudy", "partlycloudy_night", "partlycloudy_night", "clearsky_night"];
const forecast = Array.from({ length: 62 }, (_, i) => ({ time: new Date(Math.floor(Date.now() / 3600e3) * 3600e3 + i * 3600e3).toISOString(), temperature: -4 - 5 * Math.sin(i / 8), symbol: skies[Math.min(7, i >> 2)], rain: i < 8 ? .2 : 0 }));

function command(path, b) {
  const [, kind, a, c] = path.split("/").slice(1).map(decodeURIComponent);
  if (kind === "hue" && a === "automation") return change(`hue.${c}.enabled`, b.enabled), true;
  if (kind === "hue" && a === "scene") for (const k of home.keys()) { if (k.endsWith(".scene")) change(k, k === `hue.${c}.scene`); }
  else if (kind === "hue") {
    const g = a === "group" ? "group_" : "";
    if ("with_all" in b) { put(`room.${a}.with_all`, home.get(`room.${a}.chosen`).name, null); change(`room.${a}.with_all`, b.with_all); change("group.all-speakers.rooms", rooms().filter(r => home.get(r.id.replace("chosen", "with_all"))?.on !== false).map(r => r.name).join(", ")); }
    if ("on" in b) change(`hue.${c}.${g}on`, b.on);
    if ("percent" in b) change(`hue.${c}.${g}brightness`, b.percent);
    if (!g && "mirek" in b) change(`hue.${c}.mirek`, b.mirek);
    if (!g && "x" in b) { change(`hue.${c}.mirek`, null); change(`hue.${c}.color_x`, b.x); change(`hue.${c}.color_y`, b.y); }
  } else if (kind === "hilo") change(`hilo.${c}.target`, b.celsius);
  else if (kind === "volume") { const on = rooms().filter(r => r.on).map(r => r.id.replace("chosen", "volume")).filter(v => home.get(v).number !== undefined), top = Math.max(...on.map(v => home.get(v).number)); for (const v of on) change(v, Math.round(home.get(v).number * b.percent / top)); }
  else if (kind === "backup") { change("backup.running", true); setTimeout(() => { kept.unshift({ time: new Date().toISOString(), bytes: 1_262_000 }); change("backup.running", false); change("backup.good", true); change("backup.last", kept[0].time); }, 900); }
  else if (kind === "room" && c === "remove") { for (const w of ["chosen", "connected", "volume", "delay"]) if (home.has(`room.${a}.${w}`)) change(`room.${a}.${w}`, null); for (const f of nearby) if (f.here === home.get(`room.${a}.chosen`).name) f.here = ""; home.delete(`room.${a}.chosen`); change("group.all-speakers.rooms", rooms().map(r => r.name).join(", ")); }
  else if (kind === "room" && c === "sound") return roomSoundCommand(a, b);
  else if (kind === "sound") return soundCommand(b);
  else if (kind === "room") {
    if (b.name) { if (rooms().some(r => r.name.toLowerCase() === b.name.toLowerCase() && r.id !== `room.${a}.chosen`)) return `another room is called "${b.name}"`; if (!own.has(a)) own.set(a, home.get(`room.${a}.chosen`).name); for (const i of home.values()) if (i.id.startsWith(`room.${a}.`)) i.name = b.name; reload(); }
    if ("delay" in b) { if (!home.has(`room.${a}.delay`)) put(`room.${a}.delay`, home.get(`room.${a}.chosen`).name, 0); change(`room.${a}.delay`, b.delay); }
    if ("on" in b) change(`room.${a}.chosen`, b.on); if ("volume" in b) change(`room.${a}.volume`, b.volume); }
  else if (kind === "speakers") return speakerCommand(a, b);
  else if (kind === "tune") return tuneCommand(a, b);
  else if (kind === "music") return musicCommand(a, b);
  else if (kind === "group") {
    const id = decodeURIComponent(a).toLowerCase().replace(/[^a-z0-9]+/g, "-"), key = `group.${id}.rooms`;
    if (b.rooms) { if (!home.has(key)) put(key, decodeURIComponent(a), null); change(key, b.rooms.length ? b.rooms.join(", ") : null); }
    if ("spotify" in b) { if (!home.has(`group.${id}.spotify`)) put(`group.${id}.spotify`, decodeURIComponent(a), null); change(`group.${id}.spotify`, b.spotify); }
    if (b.name) { for (const i of home.values()) if (i.id.startsWith(`group.${id}.`)) i.name = b.name; reload(); }
    if (b.choose) for (const r of rooms()) change(r.id, `, ${home.get(key).text}, `.includes(`, ${r.name}, `));
  } else if (kind === "list") {
    const i = shopping.items.find(x => x.id === b.id);
    if (b.add) shopping.items.push({ id: Math.max(0, ...shopping.items.map(x => x.id)) + 1, name: b.add, done: false });
    for (const name of b.add_all ?? []) shopping.items.push({ id: Math.max(0, ...shopping.items.map(x => x.id)) + 1, name, done: false });
    if (i && b.name) i.name = b.name;
    if (i && "before" in b) { shopping.items.splice(shopping.items.indexOf(i), 1); shopping.items.splice(b.before ? shopping.items.findIndex(x => x.id === b.before) : shopping.items.length, 0, i); }
    if (i && "done" in b) i.done = b.done;
    if (b.remove) shopping.items.splice(shopping.items.indexOf(i), 1);
    if (b.clear_done) shopping.items = shopping.items.filter(x => !x.done);
    change("list.shopping", ++shopping.version);
  } else if (kind === "rules" || c === "change") {
    const id = b.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), old = rules.find(r => r.id === a);
    if (!b.then?.length || rules.some(r => r.id === id && r !== old)) return "another rule has the same name";
    if (old) { Object.assign(old, { id, rule: fullRule(b), problem: null }); if (id !== a) change(`rule.${a}.on`, null); } else rules.push({ id, rule: fullRule(b), on: true, next_ms: b.at ? Date.now() + 3600e3 : null, problem: null });
    put(`rule.${id}.on`, b.name, null); put(`rule.${id}.ran`, b.name, ""); change(`rule.${id}.on`, old?.on ?? true); change("list.rules", Date.now());
  } else if (kind === "rule" && c === "remove") { rules.splice(rules.findIndex(r => r.id === a), 1); if (home.has(`rule.${a}.on`)) change(`rule.${a}.on`, null); change("list.rules", Date.now());
  } else if (kind === "rule") {
    if (c === "run") change(`rule.${a}.ran`, new Date().toISOString());
    else { rules.find(r => r.id === a).on = b.enabled; change(`rule.${a}.on`, b.enabled); }
  } else if (kind === "sign-in") { if (b.address) { change("music.account", /code=/.test(b.address) ? "ready" : "failed"); } else { change("music.sign_in", "https://example.com/authorize"); change("music.account", "waiting"); } }
  else if (kind === "join") {
    const name = home.get(`join.${a}.waiting`)?.name ?? refused.find(g => g.id === a)?.name, k = `room.${(b.room ?? name).toLowerCase().replaceAll(" ", "-")}`;
    if (refused.some(g => g.id === a)) refused.splice(refused.findIndex(g => g.id === a), 1); else change(`join.${a}.waiting`, null);
    if (!b.accept) refused.push({ id: a, name }); else { for (const [w, v] of [["chosen", true], ["connected", true], ["volume", 30]]) { put(`${k}.${w}`, b.room, null); change(`${k}.${w}`, v); } reload(); }
  }
  else return false;
  return true;
}

const KINDS = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", woff2: "font/woff2", avif: "image/avif", png: "image/png", webmanifest: "application/manifest+json" };
createServer(async (q, r) => {
  const path = q.url.split("?")[0];
  if (mood === "lost" && path.startsWith("/api/")) return r.destroy();
  if (path === "/api/home") return r.end(JSON.stringify({ seq, items: [...home.values()] }));
  const ask = new URL(q.url, "http://x").searchParams;
  if (path.startsWith("/art/")) { r.setHeader("Content-Type", "image/svg+xml"); return r.end(cover(parseInt(path.slice(5)))); }
  if (q.method === "GET" && path.startsWith("/api/music/")) return r.end(JSON.stringify(musicAnswer(path, ask) ?? null));
  if (q.method === "GET" && path === "/api/list") return r.end(JSON.stringify(shopping));
  if (q.method === "GET" && path === "/api/tune") return r.end(JSON.stringify(tune));
  if (q.method === "GET" && path === "/api/sound") return r.end(JSON.stringify(soundTold()));
  if (q.method === "GET" && path === "/api/speakers") return r.end(JSON.stringify(speakers()));
  if (q.method === "GET" && path === "/api/speakers/found") return r.end(JSON.stringify({ looking: home.get("speakers.look")?.text === "looking", looked, found: looked ? nearby : [] }));
  if (q.method === "GET" && path === "/api/backups") return r.end(JSON.stringify({ folder: "/home/you/.config/emberline-backups", opens: true, files: 14, kept }));
  if (q.method === "GET" && path === "/api/rules") return r.end(JSON.stringify(rules));
  if (path === "/api/log") return r.end(JSON.stringify(log.filter(t => t.at_ms < Number(ask.get("before") ?? Infinity)).slice(0, Number(ask.get("limit") ?? 50))));
  if (path.startsWith("/api/history/")) return r.end(JSON.stringify(past(path, Number(ask.get("from")), Number(ask.get("to")), Number(ask.get("points") ?? 300))));
  if (path === "/api/forecast") return r.end(JSON.stringify(forecast));
  if (path.startsWith("/api/changes/")) { r.writeHead(200, { "Content-Type": "text/event-stream" }); r.write(":\n\n"); open.add(r); q.on("close", () => open.delete(r)); return; }
  if (q.method === "POST") {
    const parts = [];
    for await (const d of q) parts.push(d);
    const body = Buffer.concat(parts);
    if (path.startsWith("/api/tune/recording/")) {
      const loud = Math.max(0, ...new Int16Array(body.buffer.slice(body.byteOffset, body.byteOffset + (body.length & ~1))).subarray(0, 100_000));
      console.log(path, body.length, "bytes, loudest", loud);
      r.statusCode = tuneCommand("recording", {}, body.length) ? 202 : 409;
      return r.end();
    }
    const text = body.toString();
    console.log(path, text);
    if (path === "/api/music/look") {
      const b = JSON.parse(text), id = ++look;
      if (b.place === "spotify") { looks.set(id, { items: songs.filter(s => s.uri.startsWith("spotify")).slice(20, 24), folders: [], problem: "" }); setTimeout(() => change("music.found", id), 300); r.statusCode = 202; return r.end(JSON.stringify({ look: id })); }
      looks.set(id, { items: [`${b.text} FM`, `Radio ${b.text}`].map((t, i) => { const s = music(`stream:https://far.example/${id}/${i}`, "station", t); shelf.set(s.uri, s); return s; }), folders: [], problem: "" });
      setTimeout(() => change("music.found", id), 300);
      r.statusCode = 202;
      return r.end(JSON.stringify({ look: id }));
    }
    const done = q.headers["x-emberline"] && command(path, JSON.parse(text || "{}"));
    r.statusCode = done === true ? 202 : 400;
    return r.end(typeof done === "string" ? done : "");
  }
  const name = path === "/" ? "index.html" : path.slice(1);
  if (!/^(things\/)?[\w-]+\.\w+$/.test(name)) { r.statusCode = 404; return r.end(); }
  const small = !name.startsWith("things/") && /\bbr\b/.test(q.headers["accept-encoding"] ?? "");
  let body = small && await readFile(join(root, `${name}.br`)).catch(() => null);
  if (body) r.setHeader("Content-Encoding", "br"); else body = await readFile(join(root, name)).catch(() => null);
  if (!body) { r.statusCode = 404; return r.end(); }
  r.writeHead(200, { "Content-Type": KINDS[name.split(".").at(-1)] ?? "text/plain", "Cache-Control": name.startsWith("things/") ? "max-age=31536000, immutable" : "no-cache", ...(name === "index.html" && { "Content-Security-Policy": POLICY }) });
  r.end(body);
}).listen(port, "127.0.0.1", function () { console.log(`http://localhost:${this.address().port} (${mood})`); });
