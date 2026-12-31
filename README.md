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
  between 5 and 30 °C.
- **Sun and weather:** sun times are calculated locally. Forecasts come from MET Norway.
- **The page:** the front of a house, where each lamp is a window glowing in its real colour.
- **Synchronised sound:** a test chime has played on two Google Home speakers together, within a few
  milliseconds of each other by their own reports.
- **Speaker timing by microphone:** rooms take turns with a soft sound, and a recording says how late
  each one is heard. Tested in made-up rooms only, not yet with real speakers.
- **Music building blocks:** finding beats, matching loudness and blending songs. There is no music
  player yet.

Room and scene buttons are in the page but have not been tried on real lights yet.

## How it is built

| Folder | What it does |
|---|---|
| `core` | The state of the home and a feed of changes. No I/O |
| `link/tls` | TLS 1.2 and 1.3 through the system's OpenSSL. Blood's own TLS is 1.3 only, and some devices need 1.2 |
| `link/web` | One HTTPS request at a time, including replies that stream for hours |
| `link/hue`, `link/hilo` | One package per device family |
| `link/noise`, `link/speaker` | The encrypted connection to synchronised speakers |
| `sky` | Sun times and forecasts |
| `tvhome` | Shows a clock on displays while a TV launcher runs |
| `music` | Audio analysis and mixing |
| `acoustic` | Finds when each speaker is heard in a recording. `acoustic/trial` tests it in made-up rooms |
| `server`, `page` | The program, its HTTP API and the web page |

## Build

You need Linux, Blood 0.0.28, OpenSSL 4 and Clang 16 or newer. Avoid Clang 23 before 23.1.8, which
Blood warns can miscompile optimised loops.

```sh
blood test
blood build server.pair.main -o pair
blood build server.main -o emberline
```

Pair a Hue bridge with `./pair ADDRESS:443`, then press its button. Start `./emberline` from this
folder and open <http://localhost:8140>.

Settings and keys are kept in `~/.config/emberline`, readable only by you. Set `EMBERLINE_CONFIG` to
use another folder.

## Access

Emberline listens on the local machine only. To reach it from a phone, put
[Tailscale Serve](https://tailscale.com/kb/1312/serve) in front of it and write the one account that
may use it to `access.json`:

```json
{"owner": "you@example.com"}
```

## Licence

Emberline is under the [MIT licence](LICENSE). The typeface keeps its own licence, listed below.

## Credits

- Synchronised playback is compatible with the Sendspin protocol. It is written from the
  [Sendspin specification](https://github.com/Sendspin/spec), 1.0.0-rc2 and 1.0.0-rc3, by the Sendspin
  Working Group, under the Community Specification License 1.0. It is not certified or endorsed by them.
- The typeface is Familjen Grotesk, under the [SIL Open Font License](page/familjen-LICENSE.txt).
- Weather data is from [MET Norway](https://api.met.no), under CC BY 4.0.

Emberline is an independent project. It is not affiliated with or endorsed by Philips Hue, Signify,
Hilo, Hydro-Québec or Tailscale.
