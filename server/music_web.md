# Music: addresses and states for the page

All commands (`POST`) need the header `X-Emberline: 1` and a JSON body. They answer `202` when
accepted, `400` for a value that makes no sense, `404` for something unknown, `409` when it cannot be
done to this item, and `503` when too much is waiting. An error's body is one line for people.
What a command changes arrives through `/api/changes`, like everything else.

## States

| Id | Value |
|---|---|
| `music.playing` | whether music is heard |
| `music.source` | `track`, `station`, `recording`, `ambient`, `spotify` (from Spotify's player) or `clip` (a few words or a commercial of a radio station between two songs. `music.title` is then the station) |
| `music.title`, `music.artists` | what is heard now. For a station, the song it reports, if any |
| `music.station` | the station's name, else empty |
| `music.art` | address of a picture, or empty. The page's policy has no `img-src` yet, so it has to allow `https:` |
| `music.length` | seconds, or 0 without an end |
| `music.started_ms` | the wall clock time at which the item would have started. Position = now − this, while playing |
| `music.position` | seconds, set by a pause |
| `music.problem` | one line for people, or empty |
| `music.can_start_spotify` | on while Emberline can start a given Spotify song itself |
| `music.start_ms`, `music.start_steps` | how long the last Spotify song took to its first sound, and where the time went |
| `music.shuffle`, `music.repeat`, `music.crossfade` | on or off; `off`, `all` or `one`; seconds |
| `music.radio` | the radio that is on: `any` for My Radio, which changes stations by itself, the id of a station, or empty |
| `music.on_air` | the station whose clip was heard last |
| `music.clip_every` | how many songs are between two clips. 0 for no clips |
| `music.blend`, `music.level_songs`, `music.level_clips` | whether songs from Spotify blend into each other, are equally loud, and clips are as loud as the song before |
| `music.queue`, `music.library` | a number that changes when the queue, or the library or a playlist, has to be loaded again |
| `music.found` | the number of the search that has just finished |
| `music.account`, `music.sign_in` | the speaker's sign-in, as before |
| `music.library_account`, `music.library_sign_in` | the Spotify library's sign-in: `none` (no client id), `signed_out`, `waiting` with the page to open, or `ready` |

An item is `{uri, kind, title, artists, album, seconds, art, favourite}`, with `kind` one of `track`,
`station`, `recording`, `ambient` or `clip`. The page only ever sends back a `uri` it was given.

## Reading

- `GET /api/music/library?text=&kind=&favourites=1` answers `{items}`: at most 500 of the library, best
  match first, or newest first without a text. It answers at once, so it can be asked per letter.
- `GET /api/music/browse?place=recordings|ambient&path=` answers `{items, folders}`. A folder is the
  `path` of the next question.
- `GET /api/music/playlists` answers `{playlists: [{id, name, favourite, items, spotify, from}]}`. `spotify` means that it
  cannot be changed here. `from` says where it lives: `spotify`, `apple`, or empty for one made here.
- `GET /api/music/playlist/{id}` answers `{id, name, favourite, spotify, items}`. When a Spotify playlist
  is empty, its songs are being fetched: load it again when `music.library` changes.
- `GET /api/music/queue` answers `{rows: [{id, item, radio}], now, shuffled, repeat}`, in the order in which it
  will be heard. `now` is the position of the current row. `radio` marks songs that the radio added by itself.
- `GET /api/music/radio` answers `{stations: [{id, name, clips}], station, every, blend, level_songs, level_clips}`.
  Without `stations` there is no radio here, so hide it.
- `GET /api/music/history` answers `{plays: [{at, item}]}`, newest first, `at` in seconds.
- `GET /api/music/found/{look}` answers `{items, problem}` for one of the last four searches.

## Doing

- `POST /api/music/look {place: "stations"|"spotify", text}` answers `{look}`. When `music.found` has that
  number, `found` has the answer. Not for every letter: Spotify limits how often it may be asked.
- `POST /api/music/play` with one of `{uris}`, `{playlist}` or `{address}` (a stream someone typed), and
  optionally `when`: `now` (default, replaces the queue), `next` or `last`, and `first`, the position to
  begin at.
- `POST /api/music/queue {op, id, to, on, how}`: `go`, `remove` and `move` (to position `to`) for row `id`;
  `clear`; `shuffle` with `on`; `repeat` with `how`: `off`, `all`, `one`.
- `POST /api/music/control {op, seconds}`: `play`, `pause`, `stop`, `next`, `previous`, `seek` (recordings
  only) and `crossfade` (0 to 12).
- `POST /api/music/radio {station}` turns a radio on (`any` or an id) or off (empty). What plays from our queue
  stays, and the radio goes on from there. Otherwise it starts at once, also when the Spotify app was playing.
  `next` and `last` put songs in front of the radio's own. Playing something `now`, and `clear`, end it.
- `POST /api/music/radio {every, blend, level_songs, level_clips}` changes how it all sounds, each on its own.
  `every` is from 0 to 50.
- `POST /api/music/favourite {uri | playlist, on}`, and `POST /api/music/keep {uri, on}` for the library.
- `POST /api/music/playlist {name, uris}` makes one. With `id`: `name` renames, `uris` replaces, `add`
  adds, `remove: true` removes it. Spotify's own playlists cannot be changed here (`409`).
- `POST /api/sign-in/spotify-library {}` begins a sign-in, and `{address}` ends it with the address of
  the last page, which does not load.

Pausing and playing on also work for music from the Spotify app. Skipping it needs the library
sign-in.
