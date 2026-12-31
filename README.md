<img src="assets/icon.svg" width="64" height="64" alt="">

# Emberline

A small home server written in [Blood](https://github.com/anomalyco/blood). It runs lights, heating
and weather from one process and serves a web page made for phones.

> [!WARNING]
> This is early work built around one home. Blood itself is pre-alpha, and its cryptography is
> unaudited. Do not expose Emberline to the internet.

![Private memory: Home Assistant 527 MB, Emberline 3.8 MB. CPU time per hour: Home Assistant 6.5 seconds, Emberline 0.73 seconds.](assets/benchmark.png)

Both ran in the same home, on the same machine, for the same ten minutes. This is not a like-for-like
test: Emberline ran only lights, heating and weather, and Home Assistant did those and more.

## What works

- **Philips Hue:** pairing, live changes, and switching, dimming and colouring lights. Lamps the
  bridge has lost show as out of reach, even though the bridge still calls them on.
- **Hilo** (Hydro-Québec's home service): thermostats and the power meter, and setting temperatures
  between 5 and 30 °C. It also shows the gateway, challenges, savings and Hilo's weather.
- **Sun and weather:** sun times are calculated locally. Forecasts come from MET Norway.
- **Looking back:** charts of any reading over the last 13 months, and a log in plain words.
- **Your own rules:** at a time, by the sun, or when something changes, only on some days, between two times
  or while something else is so. Make them on the page, in plain words.
- **A shopping list** that all open pages share. Paste a whole list into it.
- **Daily backups** of settings and history, on the same machine. The page says whether the last one is good.
- **The page:** made for phones first. The things in your home are its pictures, and they show their
  real state: a lamp glows in its own colour, and a thermostat carries the temperature on its face.
  The station at the top is an imagined object, not a product. Drag it to turn it. Its ember rests low
  and wakes with music. Everything Emberline can do has its place here, and works with a keyboard, a
  screen reader, on a phone of 320 px and on a display on the wall. A page that nobody sees does nothing.
- **Synchronised sound:** a test chime has played on two Google Home speakers together, within a few
  milliseconds of each other by their own reports. Older Google speakers cannot keep time by
  themselves, so Emberline steers a plain stream for them. By its own reports a real one stayed
  within 5 milliseconds, for a few minutes so far.
- **AirPlay speakers:** they play along with all other rooms. Tested against an independent receiver
  program, sample by sample, and not yet on a real speaker.
- **Spotify:** "All speakers" is a speaker in the Spotify app, and a group can be one of its own.
  Emberline can do this by itself, or through librespot. Through librespot, real songs have played on
  five speakers at once. By itself, it has signed in and started real songs, so far without any speaker.
  It needs Spotify Premium and is for personal use only.
- **Speaker groups:** choose which rooms play together. "All speakers" has every one, apart from
  those you keep out of it. TVs that you add begin outside.
- **Adding speakers:** the page looks for Google and AirPlay speakers on the home network when you ask, and
  [adds one without a restart](#new-speakers). Tried with made-up speakers so far.
- **Music:** a queue of radio stations, recordings and ambient sounds, with favourites, playlists,
  history, even loudness and crossfade. Tested without speakers so far. [Its addresses
  are described here](server/music_web.md).
- **A radio of your own:** songs you like without an end, with clips of radio stations between them that fit
  the music. You bring the clips. Songs can blend on the beat without two voices at once. [How to set it
  up](server/radio.md).
- **Songs from Apple Music:** Emberline finds the same recording in Spotify and plays that, first by the
  recording's code and then by strict rules. A live version, a remix or a cover is never taken instead.
- **Lists that make themselves:** recent, most played, random, favourites and mixes without an end.
- **Lyrics, artists and podcasts:** lyrics with times come from [LRCLIB](https://lrclib.net), artists from
  [MusicBrainz](https://musicbrainz.org) and Wikipedia, and podcasts from Spotify, with the place where you
  stopped. Episodes have been looked up with a real account, and not been heard yet.
- **Speaker timing by microphone:** rooms take turns with a soft sound, and a recording says how late
  each one is heard. Tested in made-up rooms only, not yet with real speakers.
- **One volume and one kind of sound everywhere:** the same recording says how loud each speaker is at each
  volume and how it sounds. After that the same number is equally loud in every room, and gentle filters bring
  the rooms closer in tone. [How it works](server/sound.md). Tested in made-up houses only, not yet with real speakers.
- **Displays:** a speaker with a screen can show and control the home through the encrypted connection it
  already has, [once you allow it](#displays). Tried with a made-up home so far.
- **AI agents:** an assistant such as Claude can see and control all of this, [with short
  scripts](#ai-agents). Tried with a made-up home so far.

Room and scene buttons are in the page but have not been tried on real lights yet.

## How it is built

| Folder | What it does |
|---|---|
| `core` | The state of the home and a feed of changes. No I/O |
| `link/tls` | TLS 1.2 and 1.3 through the system's OpenSSL. Blood's own TLS is 1.3 only, and some devices need 1.2 |
| `link/web` | HTTPS requests, replies that stream for hours, and connections that stay open |
| `link/hue`, `link/hilo` | One package per device family |
| `link/noise`, `link/speaker` | The encrypted connection to synchronised speakers |
| `link/cast` | Opens the player on Google speakers, and sets their volume |
| `link/stream` | Radio streams, their titles, and the playlist files that lead to them |
| `link/spotify` | The Spotify speaker: a port of the needed parts of librespot. It asks for each song's key and stops if Spotify refuses it. Songs are never stored |
| `link/decode` | Decodes sound with the system's FFmpeg, in a child process that can open no file and no connection |
| `link/mdns` | Finds devices that announce themselves on the network |
| `link/airplay` | Sound for AirPlay speakers of both generations |
| `sky` | Sun times and forecasts |
| `history` | Packs changes into less than 1 MB a month, thins them for charts and tells them in words |
| `history.bring` | Brings over what Home Assistant knows about the past |
| `rules` | Decides when a rule is due |
| `script` | Runs small scripts from agents in a strict part of JavaScript, with hard limits. No I/O |
| `tvhome` | Shows a clock on displays while a TV launcher runs |
| `music` | Audio analysis and mixing, a room's own version of the sound (`music/shape`), the library and queue, ambient sounds, and moving a library here |
| `acoustic` | Finds when each speaker is heard in a recording. `acoustic/tone` finds how loud it is and how it sounds, and `acoustic/trial` tests both in made-up houses |
| `server`, `page` | The program, its HTTP API and the web page |
| `web` | The source of the page: React, Tailwind and ObsidianUI components |
| `face`, `app` | The iPhone app. `face` says every word and number on its screens, [and a check holds it to the page](app/README.md) |
| `web/studio` | The 3D scene behind the pictures, and a made-up home for looking at the page |

## Build

You need Linux, Blood 0.0.28, OpenSSL 4, FFmpeg 9 and Clang 16 or newer. Avoid Clang 23 before 23.1.8, which
Blood warns can miscompile optimised loops.

```sh
blood test
blood build server.pair.main -o pair
blood build server.main -o emberline
```

Pair a Hue bridge with `./pair ADDRESS:443`, then press its button. Start `./emberline` from this
folder and open <http://localhost:8140>.

The page is built already: `page` holds the files Emberline serves. You only need
[Bun](https://bun.sh) to change it. Run `bun install` and `bun run build` in `web`, and commit what
changes in `page`.

To see the page without a real home, run `node web/studio/preview.mjs` and open
<http://localhost:8150>. `node web/studio/check.mjs` uses the page like a person would. Both need Node
22, and the second needs Chromium. With `DEV=1` it checks the source without a build, and
`node web/studio/pictures.mjs FOLDER` takes a picture of every card. When words change on the page, `node
app/same.mjs` tells you to change them in the app too. The pictures of things come from Blender: see `web/studio/scene.py`.

Settings and keys are kept in `~/.config/emberline`, readable only by you. Set `EMBERLINE_CONFIG` to
use another folder.

## Rules

Make them on the page, under Home, or ask an agent. They are kept in `~/.config/emberline/rules.json`,
which you can also write by hand while Emberline is stopped. A rule with a mistake is left out, and the
page says why.

```json
[
  {"name": "Evening", "at": "sunset", "offset_min": -20, "then": [{"scene": "SCENE"}]},
  {"name": "Night", "at": "23:30", "days": ["sun", "mon"], "then": [{"thermostat": 7, "celsius": 17}]},
  {"name": "Hall", "when": {"id": "hue.SENSOR.motion", "on": true}, "from": "22:00", "until": "06:00",
   "only_if": [{"id": "hue.LAMP.on", "on": false}], "then": [{"light": "LAMP", "on": true, "percent": 30}]}
]
```

- `at` is a time, `sunrise`, `sunset`, `dawn` or `dusk`.
- `when` waits for a state from `/api/home` to become `on`, `above` or `below` a number, or a `text`
  that begins in a certain way.
- `days`, and `from` with `until`, say when it may run. `only_if` is a list of states, written as in `when`,
  that all have to be so.
- `then` sets a `light`, a `group` (`on`, `percent`, `mirek`), a `scene` or a `thermostat` (`celsius`).

## Looking back, and the shopping list

| Address | What it does |
|---|---|
| `GET /api/history/ID?from=&to=&points=` | One state over time, in Unix milliseconds. The last day in 300 points unless you say otherwise. An average has `low` and `high` too |
| `GET /api/log?before=&limit=` | What happened, newest first |
| `GET /api/list`, `POST /api/list` | The list, and one change to it: `{"add": "Milk"}`, `{"add_all": ["Milk", "Tea"]}`, `{"id": 3, "done": true}`, `{"id": 3, "name": "Tea"}`, `{"id": 3, "before": 1}`, `{"id": 3, "remove": true}` or `{"clear_done": true}` |
| `POST /api/list/import` | Takes over Home Assistant's `.shopping_list.json` |
| `GET /api/rules`, `POST /api/rule/ID`, `POST /api/rule/ID/run` | The rules, switching one with `{"enabled": false}`, and running one now |
| `POST /api/rules`, `POST /api/rule/ID/change`, `POST /api/rule/ID/remove` | Makes a rule from the JSON above, replaces one, and deletes one. The first two answer `{"id"}`, which follows the name |

Every `POST` needs the header `X-Emberline`.

History waits in memory for up to 15 minutes, so that the disk can rest. A power cut loses no more.

## Backups

Emberline makes one a day in `~/.config/emberline-backups`, reads it back to check it, and keeps the
last 7 days, 4 weeks and 6 months. It holds your keys, so only you can read it. To keep it on another
disk, write `{"folder": "/path"}` to `backup.json`.

```sh
./emberline backup
./emberline restore ~/.config/emberline-backups/emberline-DATE.tar.gz
```

The page shows when the last one was made and whether it still opens, and can make one at once.

Stop Emberline before you restore. Files that would be replaced are moved to a `before-restore` folder.

`tools/archive-container.sh` archives the data of a stopped container, such as Home Assistant's, and
tests that the archive can be restored.

## Music

`spotify.json` in the settings folder makes Emberline a speaker in the Spotify app:

```json
{"engine": "blood", "name": "All speakers"}
```

With `"engine": "librespot"` and `"program": "/path/to/librespot"`, that program does it instead. Both use
the same login. A group appears in the app too, as a speaker of its own, after
`POST /api/group/NAME` with `{"spotify": true}`. That needs the engine `blood`.

`music.json` in the settings folder names your own folders. `loops` holds sounds to repeat for ever:

```json
{"recordings": "/music/recordings", "loops": "/music/loops", "crossfade_ms": 3000}
```

For your Spotify library, make an app for yourself in
[Spotify's dashboard](https://developer.spotify.com/dashboard) with the redirect address
`http://127.0.0.1:5589/callback`, and put its client id into `spotify.json` as `client_id`. This needs
Spotify Premium, and is for personal use only. The sign-in has to be renewed every six months.

Your library comes over once a day. Emberline asks at most five questions in half a minute by itself, and none
for a while after you used Spotify. If Spotify still asks to be left alone, the log says until when, and
`spotify_calm.json` keeps that over a restart. Searches go through the built-in player when it is signed in.

To move a Music Assistant library here, once, give a copy of its `library.db` to `music.bring`. Emberline
adds the result when it next starts:

```sh
blood build music.bring.main -o bring
./bring copy-of-library.db ~/.config/emberline copy-of-cache.db
```

The copy of `.cache/cache.db` may be left out. It holds the songs of Apple Music's playlists and where you
stopped in podcasts. Emberline then looks for songs of Apple Music in Spotify, one every 20 seconds.

To keep what Home Assistant remembers, let Emberline run beside it for a day, so that it knows your things. Then
give `history.bring` a copy of the recorder's database and of the list of entities:

```sh
blood build history.bring.main -o bring_history
mkdir -m 700 ha-copy
docker cp homeassistant:/config/home-assistant_v2.db ha-copy/
docker cp homeassistant:/config/home-assistant_v2.db-wal ha-copy/
docker cp homeassistant:/config/.storage/core.entity_registry ha-copy/
./bring_history ha-copy/home-assistant_v2.db ha-copy/core.entity_registry ~/.config/emberline
```

It brings thermostats, the meter, the weather and Hue lamps: every change of the last ten days, and the average,
lowest and highest value of each hour before. Hours in which Home Assistant only repeated old values, because Hilo was
out of reach, stay open. It compares both histories and leaves out what does not agree. With
`check` at the end it only tells. Emberline adds the result when it next starts, but only where it knows nothing
itself. You can run it again right before Home Assistant goes: stop it first, and copy into a new folder. Its
`-wal` file is then gone, and the rest is enough.

Lyrics, artists and missing pictures are fetched when you look at them, and kept in `facts.cache` in the
settings folder, at most 3 MB. The directories learn the name of the song or artist and your network
address, but not who you are. `./sources_check` asks them from a terminal: build `server.sources_check.main`.

## How soon speakers play

Each speaker says how long before the first sound it needs to have it. The quickest one that is ready
waits for the others for up to 300 ms. Slower ones join a moment later, in the right place, so nobody
waits for them and nothing is ever out of step. The rule is in `server/lead.blood`.

Opening the page on a Google speaker takes seconds and makes it chime. So speakers without a screen
keep it open for half an hour after the music, and others for two minutes. When someone opens
Emberline or picks it in the Spotify app, it only connects to the speakers, which they do not show. If
you have heard that opening the page is silent on yours, add `"opens_silently": true` to it in
`cast.json`, and it is opened then already. The rules are in `server/early.blood`.

`blood build server.start_check.main -o start_check` makes a tool that measures all this:

```sh
# Five made-up speakers on this machine, a hundred rounds of start, volume, skip, pause and resume.
./start_check pretend 100
# Real speakers, with nothing but silence. They fetch it from port 8929 here.
./start_check real 8929 20 silent page=192.0.2.10 stream=192.0.2.11 air=Kitchen joins=1
```

## New speakers

"Add a speaker" on the page asks the home network once who is there, for about five seconds. Nothing that
answers is connected to before you add it. Give it the name of its room, and it plays along at once. An
AirPlay speaker that wants a code shows it then, and the page asks you for it. The code is not stored or
logged. A TV, or a screen that Emberline does not know, begins switched off and outside "All speakers", and
is not connected to until you switch it on. What cannot be added says why.
Groups from the Google Home app are not offered, because one may have a TV in it. Add their speakers instead.

Speakers are kept in `cast.json` and `airplay.json`. An `id` in `cast.json` is the speaker's own number.
With it, Emberline finds a speaker again whose address has changed, when music should play there or when you
look for speakers. One without a number gets it at the next look.

A speaker that connects by itself asks to join. The page shows it with a card, where you let it in and
name its room, or turn it away. Until then it plays nothing. If it has a screen, both show the same six
digits. Being let in is only about sound: it never lets a device control the home. Speakers in `cast.json`
and `airplay.json` were added by you, so they do not ask.

Who was let in is kept in `guests.json`, by the key that the speaker proves. When there is no such file yet,
speakers that played here before are let in once by their name. The addresses are described in
`server/house_web.blood`. A speaker shows the digits when its greeting (`client/hello`) has
`"shows_join_code": true`: they are `join_code` in `link/speaker/session.blood`.

## AirPlay speakers

`blood build server.airplay_check.main -o airplay_check` makes a tool that lists the speakers it finds
(`./airplay_check find`), plays a quiet chime on one (`./airplay_check chime NAME`) and pairs with one
that shows a code (`./airplay_check pair NAME`). The page [does the same](#new-speakers), or name the
speakers to use in `airplay.json`:

```json
{"speakers": [{"name": "Kitchen", "speaker": "001122334455"}]}
```

`name` is the room. `speaker` is the speaker's hardware number or the name it announces, and can be
left out when that is the room's name. With an address instead, such as `"addr": "192.0.2.10:7000"`,
nothing on the network is searched. `"way": "classic"` or `"modern"` tries only that generation.

Speakers may ask for lost packets on UDP ports 8930 to 8993. Emberline speaks first on each, so most
firewalls need no rule. The more exact clock of the second generation uses UDP ports 319 and 320,
which Linux reserves: allow them with `setcap cap_net_bind_service=+ep emberline`. Without them,
speakers are offered the simpler clock, which not all of them accept.

## AI agents

Emberline is a server for the [Model Context Protocol](https://modelcontextprotocol.io) (MCP), at
`/mcp`. Ask your assistant for something like "dim the bedroom to 20 % and turn the heating down a
degree, unless music is playing", and it writes one short script that does it all:

```js
const bedroom = home.lightGroup("bedroom");
if (!home.music.playing) {
  bedroom.set({on: true, percent: 20});
  const t = home.thermostat("bedroom");
  t.setTarget(t.target - 1);
}
```

A program on the same machine shows the secret in `~/.config/emberline/agent-token`, which Emberline
makes when it first starts. For Claude Code:

```sh
claude mcp add --transport http emberline http://localhost:8140/mcp \
  --header "Authorization: Bearer $(cat ~/.config/emberline/agent-token)"
```

A program that can only start another one runs `emberline mcp`. Through Tailscale, the owner needs no
token.

There are three tools: `run_script` acts, `read_home` runs the same scripts but only says what they
would change, and `find_actions` searches what there is.

**What a script can do.** Everything a person can do on the page, within the same limits, except
signing in to Spotify. It cannot reach files, the network or your keys, and it is stopped when it
works for more than 2 seconds, waits for more than 45, or grows too large. Actions that would disturb
people or lose something need your word each time. From 22:00 to 08:00 agents cannot start sound or
make it louder unless you asked for it. Your phone, Spotify and the page always can. Every script leaves one line in Emberline's log
that says who ran it and what it did.

**Adding something new.** Describe it once in a list like `server/home_actions.blood`, and agents have
it. `server/actions.blood` says how. A test fails when an address changes something but is in no list.

To try agents without touching a real device, `blood build server.made_up.main -o made_up` makes a
home that does not exist.

## Access

Emberline listens on the local machine only. To reach it from a phone, put
[Tailscale Serve](https://tailscale.com/kb/1312/serve) in front of it and write the one account that
may use it to `access.json`:

```json
{"owner": "you@example.com"}
```

## Displays

A display is a speaker that knows the role `_emberline_home@v1`, such as a Meta Portal with the
launcher Immortal. It gets everything the page gets, live, and nobody else on your network does. New
displays may do nothing. To allow one, first compare the six digits it shows with the ones here:

```sh
curl -s localhost:8140/api/displays
curl -s localhost:8140/api/display/kitchen -H 'X-Emberline: 1' -H 'Content-Type: application/json' \
  -d '{"control": true, "code": "418 203"}'
```

`"control": false` takes it away at once. The permission belongs to the display's key, is kept in
`speakers.json`, and cannot be given from a display.

Requests and answers share the connection with the sound, which always goes first. An answer comes in
pieces of 16 kB, and never more than 64 kB ahead of what the display has read. The messages are
described in `link/speaker/session.blood` and `server/tunnel.blood`.

## A TV launcher

`tv.json` names displays that show a clock while a TV launcher plays, and can play the TV's sound:

```json
{"hook": "SECRET", "displays": [{"addr": "192.0.2.20:8723", "token": "KEY"}]}
```

The launcher posts `{"event": "start"}`, `stop`, `audio_start` (with `url` and `volume`) or
`audio_stop` to `/api/webhook/SECRET` on port 8123, where Home Assistant would be. Nothing else
answers on that port, and only the home network is heard. While another program has the port,
Emberline tries again every ten seconds and takes over by itself. `"port"` changes it, and 0 turns it off.

## Licence

Emberline is under the [MIT licence](LICENSE), and so are its pictures. The page contains other people's work under
their own licences, listed in [page/NOTICE.txt](page/NOTICE.txt).

- `link/spotify` contains work from [librespot](https://github.com/librespot-org/librespot) and the `shannon`
  crate by Paul Lietar ([MIT](link/spotify/LICENSE-librespot)), and decodes with
  [korotkoff](https://github.com/sithtoast/korotkoff) by William Holt ([MIT](link/spotify/LICENSE-korotkoff)).
## Credits

- Synchronised playback is compatible with the Sendspin protocol. It is written from the
  [Sendspin specification](https://github.com/Sendspin/spec), 1.0.0-rc2 and 1.0.0-rc3, by the Sendspin
  Working Group, under the Community Specification License 1.0. It is not certified or endorsed by them.
- AirPlay is written from the [Unofficial AirPlay Specification](https://openairplay.github.io/airplay-spec/),
  the protocol notes of [pyatv](https://pyatv.dev/documentation/protocols/), public standards and
  captures of our own. No code comes from other AirPlay programs.
- The page uses [ObsidianUI](https://github.com/Atharvsinh-codez/ObsidianUI) components and the look of
  [cliproxy-panel](https://github.com/MrFruitDude/cliproxy-panel), a fork of the CLI Proxy API
  Management Center. Both are MIT licensed.
- Weather data is from [MET Norway](https://api.met.no), under CC BY 4.0.

Emberline is an independent project. It is not affiliated with or endorsed by Philips Hue, Signify,
Hilo, Hydro-Québec, Apple, Spotify or Tailscale.

## Recordings the voice detector learned from

`music/beat/voice_weights.blood` was trained on three collections, all CC BY 4.0. No recording is part of
this repository.

- Jamendo Corpus for Singing Voice Detection, by Ramona, Richard and David: https://zenodo.org/records/2585988
- Electrobyte: https://zenodo.org/records/6757945
- LibriSpeech, by Panayotov and others: https://www.openslr.org/12
