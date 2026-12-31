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
| `music.uri`, `music.album` | the item that is heard, by the name that `favourite`, `lyrics` and others take, and its album. Both empty for a clip, and the album when nobody knows it |
| `music.favourite` | whether it is a favourite in our library. Follows every change, whoever makes it |
| `music.favourites_in` | `here`, or `spotify` when a favourite is also a liked song there and the other way round |
| `music.can_seek` | whether `seek` works for it: songs, recordings and episodes. Off for stations, ambient sounds and clips |
| `music.led_by` | who chose the music: `queue` for our own, `spotify` for the Spotify app, empty when nobody did yet or another device took the app's music away |
| `music.list` | the name of the playlist or album that the Spotify app plays, if it says one. Else empty |
| `music.station` | the station's name, else empty |
| `music.art` | address of a picture, or empty. The page's policy has no `img-src` yet, so it has to allow `https:` |
| `music.length` | seconds, or 0 without an end |
| `music.started_ms` | the wall clock time at which the item would have started. Position = now − this, while playing |
| `music.position` | seconds, set by a pause, and by going to another place while paused |
| `music.problem` | one line for people, or empty |
| `music.can_start_spotify` | on while Emberline can start a given Spotify song itself |
| `music.start_ms`, `music.start_steps` | how long the last Spotify song took to its first sound, and where the time went |
| `music.shuffle`, `music.repeat`, `music.crossfade` | on or off; `off`, `all` or `one`; seconds. The first two are those of whoever leads, see `music.led_by` |
| `music.radio` | the radio that is on: `any` for My Radio, which changes stations by itself, the id of a station, or empty |
| `music.on_air` | the station whose clip was heard last |
| `music.clip_every` | how many songs are between two clips. 0 for no clips |
| `music.blend`, `music.level_songs`, `music.level_clips` | whether songs from Spotify blend into each other, are equally loud, and clips are as loud as the song before |
| `music.queue`, `music.library` | a number that changes when the queue, or the library, a playlist or a podcast, has to be loaded again. The queue's also changes with the Spotify app's songs |
| `music.facts` | there from the start on, a number that changes when lyrics, an artist, a picture or a podcast that was asked for is there |
| `music.to_match` | how many songs of another service still have to be looked for in Spotify. 0 or absent when all are done |
| `music.found` | the number of the search that has just finished |
| `music.account`, `music.sign_in` | the speaker's sign-in, as before |
| `music.library_account`, `music.library_sign_in` | the Spotify library's sign-in: `none` (no client id), `signed_out`, `waiting` with the page to open, or `ready` |

An item is `{uri, kind, title, artists, album, seconds, art, favourite, note, resume, done}`, with `kind` one of
`track`, `station`, `recording`, `ambient`, `episode`, `podcast` or `clip`. The page only ever sends back a `uri`
it was given.

- `note` is empty for everything that can be played. Else it says in a few words why this cannot be, such
  as "Not on Spotify". Show the item greyed out with the note. A list that plays skips it.
- `resume` is where somebody stopped in an episode, in seconds, and `done` whether it was heard to its end.
  Both are 0 and false for everything else. Playing an episode goes on at `resume` by itself.
- A `podcast` holds episodes and is not played itself: open it with `podcast` below.

## Reading

- `GET /api/music/library?text=&kind=&favourites=1` answers `{items}`: at most 500 of the library, best
  match first, or newest first without a text. It answers at once, so it can be asked per letter. Podcasts
  only come with `kind=podcast`.
- `GET /api/music/browse?place=recordings|ambient&path=` answers `{items, folders}`. A folder is the
  `path` of the next question.
- `GET /api/music/playlists` answers `{playlists: [{id, name, favourite, items, spotify, from}]}`. `spotify` means that it
  cannot be changed here. `from` says where it lives: `spotify`, `apple`, or empty for one made here.
- `GET /api/music/playlist/{id}` answers `{id, name, favourite, spotify, items}`. When a Spotify playlist
  is empty, its songs are being fetched: load it again when `music.library` changes.
- `GET /api/music/queue` answers `{rows: [{id, item, radio}], now, shuffled, repeat}`, in the order in which it
  will be heard. `now` is the position of the current row. `radio` marks songs that the radio added by itself.
  While `music.led_by` is `spotify`, our queue rests, and the answer also has the app's own order:
  `spotify: {list, uri, shuffled, repeat, now: item, rows: [{key, item}]}`, else `null`. `rows` are the next songs, at
  most 40. A song that nobody looked up yet has an empty `title`. `music.queue` changes when it is known. What the app
  plays is not in `rows` of our queue, and cannot be moved or taken out here.
- `GET /api/music/radio` answers `{stations: [{id, name, clips}], station, every, blend, level_songs, level_clips}`.
  Without `stations` there is no radio here, so hide it.
- `GET /api/music/history` answers `{plays: [{at, item}]}`, newest first, `at` in seconds.
- `GET /api/music/found/{look}` answers `{items, problem}` for one of the last four searches.

## Doing

- `POST /api/music/look {place: "stations"|"spotify", text}` answers `{look}`. When `music.found` has that
  number, `found` has the answer. Not for every letter: Spotify limits how often it may be asked. When it allows
  no more, `problem` says at what time a search will work again, so show it as it is.
- `POST /api/music/play` with one of `{uris}`, `{playlist}`, `{list}` or `{address}` (a stream someone typed), and
  optionally `when`: `now` (default, replaces the queue), `next` or `last`, and `first`, the position to
  begin at.
- `POST /api/music/queue {op, id, to, on, how}`: `go`, `remove` and `move` (to position `to`) for row `id`;
  `clear`; `shuffle` with `on`; `repeat` with `how`: `off`, `all`, `one`. While the Spotify app leads, `shuffle` and
  `repeat` are for its music, and the app shows it. `{op: "go", key}` goes to one of the app's next songs (`409` when it
  is not coming anymore). `go` with an `id`, `remove`, `move` and `clear` are always about our own queue.
- `POST /api/music/control {op, seconds}`: `play`, `pause`, `stop`, `next`, `previous`, `seek` and `crossfade` (0 to 12).
  All of them are for whoever leads. `seek` is for songs from Spotify too, in both cases, and the app then shows the new
  place. It does nothing while `music.can_seek` is off.
- `POST /api/music/radio {station}` turns a radio on (`any` or an id) or off (empty). What plays from our queue
  stays, and the radio goes on from there. Otherwise it starts at once, also when the Spotify app was playing.
  `next` and `last` put songs in front of the radio's own. Playing something `now`, and `clear`, end it.
- `POST /api/music/radio {every, blend, level_songs, level_clips}` changes how it all sounds, each on its own.
  `every` is from 0 to 50.
- `POST /api/music/favourite {uri | playlist, on}`, and `POST /api/music/keep {uri, on}` for the library. A song
  that only the Spotify app plays, or has coming, is put into the library by it. The same recording
  under another name counts as the same song.
- `POST /api/music/favourites {place}` with `here` or `spotify` says where favourites are kept. `spotify` puts them
  together with the liked songs there once, and removes nothing. From then on, a heart set or taken away on one side is
  set or taken away on the other. `here` ends that, and both sides keep what they have. `409` without Spotify.
- `POST /api/music/playlist {name, uris}` makes one. With `id`: `name` renames, `uris` replaces, `add`
  adds, `remove: true` removes it. Spotify's own playlists cannot be changed here (`409`).
- `POST /api/sign-in/spotify-library {}` begins a sign-in, and `{address}` ends it with the address of
  the last page, which does not load.

## Songs from another service

Songs of Apple Music cannot be played here. Emberline looks for the same recording in Spotify, slowly and once
per song, and plays that. The item keeps its own `uri`, its place in every list and its heart. Nothing in the page
has to know about it, apart from `note`:

| `note` | Meaning |
|---|---|
| empty | It can be played |
| `Not looked for yet` | Its turn has not come |
| `Not on Spotify` | Spotify has no such song |
| `Only another version is on Spotify` | A live version, a remix, a cover, another length and so on. It is not played instead |
| `Clean or explicit? Spotify has both` | Nobody knows which one this is |

- `POST /api/music/match {uri, to}` settles it by hand: `to` is the `uri` of a song that a Spotify search found.
  `{uri, again: true}` looks once more. Only for items with an `apple:track:` name (`409` for others).
- Playing one song with a `note`, or going to it in the queue, answers `409` with the note.

## Lists that make themselves

- `GET /api/music/lists` answers `{lists: [{id, name, about, items, endless}]}`. The ids never change, names may:

| `id` | What is in it |
|---|---|
| `recently-played` | The last 100 different things, newest first |
| `recently-added` | The 100 newest songs of the library |
| `most-played` | The 100 songs played most, most first |
| `favourites` | All songs that are favourites, newest first |
| `random-songs` | 50 songs of the library |
| `random-album` | All songs of one album in the library |
| `random-artist` | All songs of one artist in the library |
| `endless-library` | Songs of the library, for ever |
| `endless-favourites` | Favourites, for ever |

  `items` is how many there are now, or for a random list how many there are to choose from. One with 0 is empty,
  so it may be hidden. Other sources, such as the radio, may add lists with other ids, so show what comes.
- `GET /api/music/list/{id}?seed=` answers `{id, name, about, endless, seed, items}`. A random list is another one
  each time. Its `seed` brings the same one back. For an endless one, `items` are the first 25.
- `POST /api/music/play {list, seed}` plays it. Send the `seed` you were given, so that people hear what they see.
  `when` and `first` work as for playlists, but an endless list can only be played `now` (`409`).
- While an endless list plays, `GET /api/music/queue` also has `endless` with its id, else empty. New songs join the
  queue by themselves before it ends, and songs heard long ago leave it. Any other `play` with `now`, `clear`, or
  turning on a radio, ends it.

Example: `{"id":"random-album","name":"Random album","about":"One album of the library","endless":false,"seed":412,"items":[…]}`

## Lyrics, artists and pictures

These come from open directories on the internet, only when somebody looks, and are then kept for a while. Each
answers at once. With `state` `looking`, ask again when `music.facts` changes. `state` is `ready`, `looking`,
`none` (nobody has it) or `failed` (no answer, ask again later).

- `GET /api/music/lyrics?uri=` answers `{state, timed, instrumental, lines: [{at, text}], source}`. With `timed`,
  `at` is in seconds from the start of the song, and the line to show is the last one whose `at` is not after the
  position. Else every `at` is 0. An empty `text` is a pause. For what plays now, also a station's song or one from
  the Spotify app, leave `uri` out.

  `{"state":"ready","timed":true,"instrumental":false,"lines":[{"at":12.4,"text":"First line"}],"source":"LRCLIB"}`
- `GET /api/music/artist?name=` answers `{state, name, about, about_link, picture, albums: [{title, year, kind, art}],
  songs: [item], source}`. `name` is one name: split an item's `artists` at `, `. `about` is a short text and
  `about_link` the Wikipedia page it is from, which has to be shown with it. `kind` is `album`, `single` or `ep`.
  `songs` are those in the library, and are there at once, whatever `state` says.
- `GET /api/music/art?uri=` answers `{state, art}` for an item without a picture. What is found is kept with the
  item, and `music.library` changes.

The addresses of pictures are `https:` and may be on `coverartarchive.org`, `archive.org` or
`wikimedia.org`. One may lead nowhere, so have something to show instead.

## Podcasts

- `GET /api/music/podcasts` answers `{podcasts: [item]}`: the shows in the library, by name.
- `GET /api/music/podcast?uri=&from=` answers `{state, podcast, items, more}` with 50 episodes from the place
  `from`, newest first, and `more` when there are older ones. `podcast` is the show's item with `about`. `state` is
  as for lyrics: with `looking`, ask again when `music.facts` changes. An episode has `about` and `date`
  (`2026-12-24`) as well.
- Episodes are played with `play {uris}`, can be queued and mixed with songs, and `seek` works in them.
- `POST /api/music/keep {uri, on}` puts a show into the library here or takes it out. Spotify is not told.
- `POST /api/music/heard {uri, seconds, done}` corrects where somebody stopped. `{uri, done: true}` marks it as heard,
  `{uri, seconds: 0}` as new.

## Finding stations

`look` with `place: "stations"` finds names in any order, countries in English, French, Spanish or German ("jazz
canada"), and styles, and forgives a wrong letter. `text` may also be the address of a station's page at TuneIn,
such as `https://tunein.com/radio/Some-Station-s1234/`: Emberline reads the name in the address and looks for
that station in Radio Browser. TuneIn itself is never asked, as it only allows that under a contract.

## Music from the Spotify app

Pausing and playing on also work for music from the Spotify app. Skipping it needs the library
sign-in.
