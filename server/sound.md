# One volume and one kind of sound

Speakers differ. At 40 % one is twice as loud as another, one has no bass, and one is shrill. Emberline can
measure that with a phone and even it out.

## Measuring

Open "Match the speakers" on the page, tick the rooms, hold the phone where you usually listen and press the
button. Each speaker makes three soft rushes and one soft whistle from low to high. For six rooms that takes about
45 seconds, and about 25 more when some were too faint and play once more.

- The whistle is 9 dB softer than music at 40 %. A speaker that was too faint plays it as loud as music at the volume
  it has anyway, or at 40 %. That can be a room behind a door, so somebody there may notice.
- The speakers' own volumes change meanwhile: 40, 20 and 75 %. At 75 % the sound itself is made softer by as
  much, so it is not loud in the room. All volumes are back before the result shows, also when you stop it.
- Only differences between speakers are used, because a phone is not calibrated: what it does to the sound, it does
  to all of them.
- A phone that evens out loudness or removes noise is found out, and so is one that was moved. Then there is no
  result instead of a wrong one.
- For a room behind a door, take the phone there and go on. Each room counts where it was heard best.
- The recording stays in memory and is dropped as soon as it has been measured. The microphone is on only then.

`tune_check rooms=kitchen,hall whole -- COMMAND` does the same from a terminal.

## What changes

**Volume.** All matched rooms share one level, and the same number is equally loud everywhere. 100 is what the weakest
of them can do. So they match over the whole range, and none gets louder than it could before. A room can be up to
12 dB louder or softer than the others, and that stays. If you turn a speaker up at the speaker or by voice, that
becomes its difference to the others. If you silence it there, it stays silent until you turn it up.

**Tone.** Up to four broad filters for each speaker, mostly cuts, and at most 4 dB of boost each. They lead to what
the speakers have in common and to how good speakers measure in rooms: a little more bass and gently falling highs. A
speaker whose tone was not heard clearly keeps its own. A narrow dip is left alone, because it is the room at that one
spot.

**Bass.** If you confirm that rooms hear each other, the one that plays lowest has the bass, and the small ones are
relieved of it. They get it back when that one does not play.

**One box.** Speakers with one box get both sides together, without losing what differs between them. Google speakers
start that way. Two equal speakers in one room can be left and right.

**Quiet.** The quieter it is, the more the lowest and highest notes are lifted, by 6 dB at most. This goes by a guess
of how loud it really is, which may be 6 dB off.

**Limits.** Each room can have a highest volume, and all rooms one for the night, from 22:00 to 08:00. They bind
Emberline, not a hand at the speaker.

## How it stays in time

A room's version of a piece of sound has the same number and the same moment as the original. The filters add no
delay. The limiter looks 4 ms ahead, into the next piece, which is already there. Rooms without a correction get the
same bytes as before. Equal versions are made once.

A change of tone is heard after 3 seconds, or 8 on older Google speakers, because so much sound is on its way. That
is why the volume is set in the speaker and not in the sound. Where a version makes a room softer, its speaker is
turned up only once that is heard, so nothing is ever too loud in between.

A room with every correction on costs 0.27 % of one core of an Intel i5-8400, and usually about 0.1 %. While nothing
plays it costs nothing.

## Settings

`sound.json` in the settings folder holds all of it. The addresses and states are described in
`sound_actions.blood`, and the rules in `levels.blood`. `trial match 5` (build `acoustic.trial.main`) shows how far
made-up houses of six speakers are apart before and after.
