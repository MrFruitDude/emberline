# Emberline for iPhone

The first screen and its most used cards are drawn by SwiftUI. Every word and number on them comes from
[`face`](../face), a Blood package without I/O that is linked into the app as a library: the state of the
home, what a touch should change and how it is taken back, what has to be read from the server and when.
Cards that are used less often, such as rules, are the page's own, from your server, inside a native card.

The page says the same in TypeScript, because `face` as WebAssembly would double what a browser has to
load. `face/told.json` holds both together: made-up homes at a fixed moment, and every text that the page
shows for them. `blood test` compares `face` with it, and `node app/same.mjs` the built page. After words
changed on purpose, on both sides, `node app/same.mjs record` writes it again.

```sh
# On a Mac with Xcode 27, Blood 0.0.28 and xcodegen:
app/face.sh                                   # builds `face` and Emberline.xcodeproj
# Anywhere, after a change of what `face` sends:
blood run face.types.main -- face app/Emberline/Face/Types.swift face/types.ts
```

`Checks` uses the app like a person would, with the made-up home of `node web/studio/preview.mjs`. Give its
address as `TEST_RUNNER_HOME_ADDRESS` to `xcodebuild test`.

To put it on your phone, pass `EMBERLINE_ID` and `DEVELOPMENT_TEAM` to `xcodebuild`. At its first start, the
app asks for the address where you open Emberline in the browser. It talks to nobody else.

| Folder | What it does |
|---|---|
| `Emberline/Face` | The bridge to `face`. `Types.swift` is written by `face.types` |
| `Emberline/Home`, `Cards`, `Setup` | The screens |
| `Emberline/Look` | Colours, pictures, the station and small pieces |
| `Emberline/Page` | The cards that the page draws |
| `Emberline/Intents` | Siri and Shortcuts |
| `Widgets` | Widgets, controls and the Live Activity |
