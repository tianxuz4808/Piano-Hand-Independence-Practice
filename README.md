# Two Hands

A browser-based trainer for piano hand independence. It shows an on-screen keyboard, takes input from a MIDI keyboard or your computer keyboard, and runs you through exercises from easy to hard where each hand plays its own part. Every scored attempt is saved, so you can compare progress over time and replay exercises to improve.

## Run it

No install or server is needed. Open `index.html` in a desktop browser (Chrome, Edge or Firefox).

To serve it locally instead:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## MIDI keyboard

A MIDI keyboard works in browsers with Web MIDI: Chrome and Edge on a desktop (Firefox asks for an extra permission; Safari has none). Open Setup, press **Connect MIDI keyboard** and allow MIDI when the browser asks. After the first connection the page reconnects by itself on later visits.

Embedded viewers, such as the Claude artifact viewer, usually block Web MIDI. Use **Download page** on the Setup screen (or take `index.html` from this repository) and open the file in Chrome or Edge, or serve it locally as above.

In MIDI mode:

- Exercises use their real pitches instead of being squeezed onto the computer-keyboard strip, and songs use their original key and voicing. Bach's BWV Anh. 117a is the Polonaise in F major with both left-hand voices, transcribed from the Mutopia Project's LilyPond source (CC0); grace notes and ornaments are left out.
- A note the exercise expects goes to the hand that owns it. Wrong and extra notes go to a hand by the split point: **Auto** puts it between the two hands' parts of each exercise (middle C when that fits), or you can fix it at any white key from C3 to C5.
- Key velocity is recorded. The **Dynamics balance** family (MIDI only) marks notes p (soft) or f (loud); a right note at the wrong dynamic counts as half a note for accuracy and half the timing points. The soft/loud line is a velocity you set on the Setup screen, which also shows the velocity of each key you play.
- Computer keys still sound and still score, but they keep the computer-keyboard layout.

Switch between **Computer keys** and **MIDI keyboard** on the Setup screen. Attempts record which input was used.

## Computer keyboard mapping

The home row is one continuous piano strip, like the typing keyboard in music software: home-row keys are white keys and the row above gives the black keys. The hands split at middle C, so the left index finger rests on `G` (B3) and the right index finger on `H` (middle C). `Y` is unused, matching the gap between B and C on a piano.

| Hand  | White keys        | Black keys    | Default range |
|-------|-------------------|---------------|---------------|
| Left  | `A S D F G`       | `E R T`       | E3 to B3      |
| Right | `H J K L ; '`     | `U I P [ ]`   | C4 to A♯4     |

Other controls:

- `Z` / `X` (or `←` / `→`): shift the left hand down / up an octave
- `.` / `/` (or `↓` / `↑`): shift the right hand down / up an octave
- `Space`: start, pause or resume
- `Esc`: stop without saving

## Practice modes

- **Wait**: the track pauses until you play the right notes.
- **Loop**: the bars you pick repeat until you stop.
- **Play**: notes keep moving; the attempt is scored and saved.

You can also practise one hand while the app plays the other.

## Songs

The library includes a few public-domain songs. In computer-keyboard mode each is arranged to fit the keys each hand owns (left hand E3 to B3, right hand C4 to A4, at most two notes per hand at once), so some notes are moved by an octave or swapped for a neighbour. Left-hand parts wider than five white keys, such as the Alberti basses, are folded into that range. Bach's BWV 117a was converted from a MIDI file: it is in 3/4, its grace notes are left out, and its left-hand chords are cut to two notes. Exercises can set their own meter with `bpb` (beats per bar) in `src/data.js`.

## Your data

Settings live in `localStorage`, and attempts are stored in IndexedDB in your browser. Use the backup export on the Setup screen to keep a copy.

## Project layout

```
index.html      the built app: one self-contained file, ready to open
build.py        rebuilds index.html from src/
src/
  shell.html    page markup (CSS and JS are inlined at /*CSS*/ and /*JS*/)
  style.css     styles
  data.js       exercise and song library
  audio.js      sound
  store.js      settings and saved attempts
  engine.js     keyboard drawing, input mapping, timing and scoring
  app.js        app state, practice sessions, MIDI and key handling
  views.js      screens: library, practice, progress, replay, setup
```

## Editing

Change files in `src/`, then rebuild:

```sh
python3 build.py
```

This writes a fresh `index.html`. Commit both the source and the rebuilt file.
