# Two Hands

A browser-based trainer for piano hand independence. It shows an on-screen keyboard, takes input from a MIDI keyboard or your computer keyboard, and runs you through exercises from easy to hard where each hand plays its own part. Every scored attempt is saved, so you can compare progress over time and replay exercises to improve.

## Run it

You need [Go](https://go.dev/dl/) 1.24 or later. The built app is committed, so no Node install is needed to run it:

```sh
cd server
go run .
# then open http://localhost:8000
```

Use `-addr :9000` (or set `PORT`) to pick another port. `go build` makes a single `twohands` binary with the whole app embedded in it.

Use a desktop browser (Chrome, Edge or Firefox). A MIDI keyboard works in browsers with Web MIDI (Chrome, Edge, Firefox; not Safari). Connect it from the Setup screen.

## Computer keyboard mapping

The two hands use separate rows so they can play at the same time.

| Hand  | Keys (chromatic, low to high)        | Home row            | Default start |
|-------|--------------------------------------|---------------------|---------------|
| Left  | `Z S X D C V G B H N J M`            | `Z X C V B N`       | C3            |
| Right | `Q 2 W 3 E R 5 T 6 Y 7 U I 9 O 0 P`  | `T Y U I O P`       | C4            |

Bottom-row letters (and `Q W E R T Y U I O P`) are white keys; the row above (`S D G H J`, `2 3 5 6 7 9 0`) gives the black keys.

Other controls:

- `←` / `→`: shift the left hand down / up an octave
- `↓` / `↑`: shift the right hand down / up an octave
- `Space`: start, pause or resume
- `Esc`: stop without saving

## Practice modes

- **Wait**: the track pauses until you play the right notes.
- **Loop**: the bars you pick repeat until you stop.
- **Play**: notes keep moving; the attempt is scored and saved.

You can also practise one hand while the app plays the other.

## Your data

Settings live in `localStorage`, and attempts are stored in IndexedDB in your browser. Use the backup export on the Setup screen to keep a copy.

## Project layout

```
web/                 the frontend: React, built with Vite
  index.html         page shell
  src/
    main.jsx         starts React and the practice engine
    App.jsx          header, navigation and the current screen
    style.css        styles
    lib/
      music.js       exercise and song library, difficulty model
      audio.js       sound
      store.js       settings and saved attempts
      engine.js      keyboard drawing, input mapping, timing and scoring
      learner.js     your level, skills and recommendations
      util.js        formatting helpers and toasts
    app/
      controller.js  app state, practice sessions, MIDI and key handling, frame loop
      replay.js      replay transport and drawing
      bus.js         tells React when the engine's state changes
    views/           screens: practice, library, results, replay, progress, setup
server/              the Go server
  main.go            serves the built app, embedded in the binary
  dist/              the built frontend (generated; committed)
Makefile             shortcuts: make run, make build, make dev, make test
```

The practice engine runs outside React, in a `requestAnimationFrame` loop and global key handlers, so note timing never waits on a render. It keeps its state in plain objects and calls `bump()` when something on screen should change; the screens are React components that render from that state.

## Editing

For a dev server with hot reload (needs Node 20 or later):

```sh
cd web
npm install
npm run dev
# then open http://localhost:5173
```

When you are done, rebuild the frontend into the Go server:

```sh
cd web
npm run build
```

This writes a fresh `server/dist/`. Commit both the source and the rebuilt files, so the app runs from a fresh clone with `go run .` alone.

Server tests:

```sh
cd server
go test ./...
```
