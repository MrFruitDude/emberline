// The made-up answers for the radio, automatic lists, podcasts, artists and lyrics, as described in
// server/music_web.md. `preview.mjs` brings the library and tells the page what changed.
export function more({ songs, music, shelf, put, change, home, heard, queue, playlists }) {
  const NOTES = ["Not on Spotify", "Not looked for yet", "Only another version is on Spotify"];
  // Most songs of the other service were found, and each of the others says why not.
  songs.filter(s => s.uri.startsWith("apple:")).forEach((s, i) => { s.note = i % 6 === 2 ? NOTES[(i / 6 | 0) % 3] : ""; });
  for (const i of shelf.values()) i.note ??= "";
  put("music.facts", "Facts", 1); put("music.to_match", "Songs to look for", 56);

  const stations = [["harbour", "Harbour FM"], ["neon", "Neon City"], ["vinyl", "Vinyl House"], ["northern", "Northern Lights"], ["cafe", "Corner Café"], ["static", "Static"], ["sunday", "Sunday Drive"], ["orbit", "Orbit One"], ["paper", "Paper Radio"]].map(([id, name], i) => ({ id, name, clips: 40 + i * 13 }));
  const set = { every: 5, blend: true, level_songs: true, level_clips: false };
  put("music.radio", "Radio", ""); put("music.on_air", "On air", ""); put("music.clip_every", "Songs between clips", 5); put("music.blend", "Blend", true); put("music.level_clips", "Level clips", false); put("music.level_songs", "Level songs", true);

  const lists = [["recently-played", "Recently played", "The last things you heard", 5], ["recently-added", "Recently added", "The newest songs of the library", 100], ["most-played", "Most played", "The songs you play most", 100], ["favourites", "Favourites", "All songs that are favourites", 112], ["random-songs", "Random songs", "50 songs of the library", 1000], ["random-album", "Random album", "One album of the library", 80], ["random-artist", "Random artist", "One artist of the library", 0], ["endless-library", "Endless mix", "Songs of the library, for ever", 1000], ["endless-favourites", "Endless favourites", "Your favourites, for ever", 112]].map(([id, name, about, items]) => ({ id, name, about, items, endless: id.startsWith("endless") }));
  const show = music("spotify:show:harbour", "podcast", "Letters from the Harbour", "Ines Valdor", { art: "/art/7.svg" });
  const shows = [show, music("spotify:show:static", "podcast", "Static and Signal", "Northern Static", { art: "/art/12.svg" })];
  const TOPICS = ["The lamp that would not go out", "A year of small repairs", "What the tide brought back, and why nobody had missed it until the winter came", "Bread, slowly", "Listening to rooms"];
  const episodes = Array.from({ length: 70 }, (_, i) => music(`spotify:episode:e${i}`, "episode", `${70 - i}. ${TOPICS[i % 5]}`, show.title, { art: show.art, seconds: 1500 + i * 61 % 1800, resume: i === 1 ? 640 : 0, done: i === 2 || i > 40, about: "A short talk about ordinary things, recorded in a kitchen with the window open.", date: new Date(Date.now() - i * 7 * 86400e3).toISOString().slice(0, 10) }));
  for (const i of [...shows, ...episodes]) { i.note = ""; shelf.set(i.uri, i); }
  const WORDS = ["Morning on the water", "The harbour light is low", "", "I kept a paper lantern", "For everyone I know", "", "And if the tide comes early", "We will not mind the rain", "The windows hold the evening", "Until you come again"];
  const asked = new Set();
  // The first time, it has to look. Then it knows.
  const looks = what => { if (asked.has(what)) return false; asked.add(what); setTimeout(() => change("music.facts", Date.now()), 500); return true; };
  const about = "Made up for this preview. They began in a boat shed, moved to a kitchen, and never quite left it.";

  return {
    answer(place, id, ask) {
      if (place === "radio") return { stations, station: home.get("music.radio").text, ...set };
      if (place === "lists") return { lists };
      if (place === "list") { const l = lists.find(l => l.id === id), seed = Number(ask.get("seed") ?? 412); return { ...l, seed, items: songs.slice(seed % 700, seed % 700 + (l.endless ? 25 : Math.min(l.items, 50))) }; }
      if (place === "podcasts") return { podcasts: shows };
      if (place === "podcast") { const from = Number(ask.get("from") ?? 0); return { state: "ready", podcast: { ...shelf.get(ask.get("uri")), about: "Ten minutes about ordinary things. A new one every Sunday." }, items: episodes.slice(from, from + 50), more: from + 50 < episodes.length }; }
      if (place === "lyrics") return looks(`words ${home.get("music.title").text}`) ? { state: "looking", timed: false, instrumental: false, lines: [], source: "" } : { state: "ready", timed: true, instrumental: false, lines: WORDS.concat(WORDS).map((text, i) => ({ at: 8 + i * 8.4, text })), source: "LRCLIB" };
      if (place === "art") return { state: "none", art: "" };
      if (place === "artist") { const name = ask.get("name"), own = songs.filter(s => s.artists.split(", ").includes(name)).slice(0, 8), looking = looks(`artist ${name}`); return { state: looking ? "looking" : "ready", name, about: looking ? "" : about, about_link: looking ? "" : "https://en.wikipedia.org/wiki/Example", picture: looking ? "" : "/art/5.svg", albums: looking ? [] : Array.from({ length: 8 }, (_, i) => ({ title: ["Night Ferry", "Low Tide", "Lantern Songs", "Kitchen Tapes"][i % 4], year: 2025 - i * 2, kind: ["album", "single", "ep"][i % 3], art: `/art/${i + 9}.svg` })), songs: own, source: "MusicBrainz" }; }
    },
    command(what, b) {
      if (what === "radio") {
        for (const k of ["every", "blend", "level_songs", "level_clips"]) if (k in b) { set[k] = b[k]; change(`music.${k === "every" ? "clip_every" : k}`, b[k]); }
        if ("station" in b) {
          if (b.station && b.station !== "any" && !stations.some(s => s.id === b.station)) return "there is no such station";
          change("music.radio", b.station); change("music.on_air", b.station === "any" ? "harbour" : b.station);
          queue.rows = queue.rows.filter(r => !r.radio && r.item.kind !== "clip");
          if (b.station) { queue.rows.splice(queue.now + 1, 0, { id: 9001, item: music("clip:harbour:1", "clip", "Harbour FM"), radio: true }); queue.rows.push(...songs.filter(s => s.uri.startsWith("spotify")).slice(40, 46).map((item, i) => ({ id: 9100 + i, item, radio: true }))); for (const [id, v] of Object.entries(heard(true))) change(id, v); }
          change("music.queue", Date.now());
        }
        return true;
      }
      if (what === "match") { const s = shelf.get(b.uri); if (!s?.uri.startsWith("apple:")) return "only songs of another service can be matched"; s.note = b.to ? "" : "Not looked for yet"; change("music.library", Date.now()); return true; }
      if (what === "heard") { const e = shelf.get(b.uri); e.done = b.done === true; e.resume = b.seconds ?? 0; change("music.library", Date.now()); return true; }
      if (what === "keep") { change("music.library", Date.now()); return true; }
      if (what === "play" && b.list) { const l = lists.find(l => l.id === b.list); queue.rows = songs.slice(b.seed % 700, b.seed % 700 + 25).map((item, i) => ({ id: 8000 + i, item })); queue.now = b.first ?? 0; queue.endless = l.endless ? l.id : ""; for (const [id, v] of Object.entries(heard(true))) change(id, v); change("music.queue", Date.now()); return true; }
      if (what === "play" && b.playlist) { const p = playlists.find(p => p.id === b.playlist); if (!p?.hidden && b.when === "last") return true; }
    },
  };
}
