# The radio, and clips between songs

Emberline can play short clips of radio stations between songs from Spotify, and run a radio of its own
that never ends. You bring the clips. None come with Emberline, and it has none to offer.

## Setting it up

Put a folder for each station into one folder, and name that in `music.json`:

```json
{"stations": "/music/stations"}
```

```
/music/stations/
  Night Owl FM/      hello.mp3, weather.flac, ...
  Commercials/       ...
  stations.tsv       optional
  clips.tsv          optional
```

Without the two lists, every folder is a station that goes with any music. The lists make it clever. Both
are text files with tabs between the columns and a first line with the names of the columns. A dot stands
for nothing.

`stations.tsv`, one line per station:

| Column | What it is |
|---|---|
| `station` | A short id, such as `night-owl` |
| `name` | The name, which is also that of its folder |
| `styles` | What it plays, from 0 to 1: `jazz:1,blues:0.6`. The styles are hiphop, rnb, pop, rock, punk, indie, folk, country, blues, jazz, electronic, latin, afro, reggae and calm |
| `eras` | The same for decades: `1960:0.4,1970:1` |

`clips.tsv`, one line per clip:

| Column | What it is |
|---|---|
| `file` | `Night Owl FM/hello.mp3` |
| `station` | The id of its station, or `all-radio-commercials` for a commercial, which any station may play |
| `kind` | `ident` when it says the station's name. Those come first when the station changes |
| `quality` | From 1 to 5. 0 is never played |
| `energy` | From 1 to 5. Lively clips are rarer at night |
| `when` | `morning`, `day`, `evening`, `night` or `any` |
| `weather` | `sun`, `rain`, `storm`, `heat`, `wind` or `any`. Played only while that is true outside |
| `styles` | Styles that it only fits, or nothing |
| `series` | A word that clips about the same thing share. Two of them are not played soon after each other |

Changes are noticed within a minute. With `clips.tsv`, a clip that is not in it is left out.

## What it does

- **Clips** come after every five songs, whole. The station is one that fits the songs around, and it stays for
  two or three clips. This also works for songs that you start in the Spotify app.
- **The radio** keeps eight songs ready: some that you keep in Spotify, and some that Spotify calls similar to
  them. `any` turns to another station after two or three clips. Two skips in a row make it turn at once.
- **Your songs come first.** What you add is never moved or taken out by the radio, and is heard before its own.
- **Learning.** It remembers what you skip and what you listen to, in `radio.json`. That never leaves your machine.

The style of a song comes from what Spotify says about its artist, from songs that are similar to it, and last
from a small network that listens to its first 45 seconds.

## Blending

Songs can blend into each other on the beat, for up to 24 seconds. A second small network finds where somebody
sings, so that two voices are never on top of each other, and nobody talks over a singer.

> [!NOTE]
> Blending is off until you turn it on. Spotify's rules for developers do not allow apps to mix its songs with other
> sound, so that is your decision.

## Moving from Music Assistant

`./bring library.db ~/.config/emberline radio_breaks.json` also takes over what the radio for Music Assistant
learned about your taste. It is added at the next start, and can be done again later.
