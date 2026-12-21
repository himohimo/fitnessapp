# Setwise

Mobile/tablet sets & rest timer. Pick one or more exercises, set sets / reps / weight / rest,
then: do a set → tap **Set done** → log reps (and weight) while the rest timer runs → the
timer beeps and buzzes, and the next set starts on its own.

React + TypeScript + Vite, installable as a PWA (works offline, add to home screen).
All data stays on the device (localStorage).

```sh
npm install
npm run dev        # http://localhost:5173 (also exposed on your LAN)
npm test           # workout engine tests
npm run build && npm run preview
```

## Layout

- `src/workout/engine.ts` – pure reducer for the work → rest → work → done flow (tested)
- `src/screens/Builder.tsx` – pick exercises, sets, target reps, weight, rest; saved routines
- `src/screens/Workout.tsx` – active workout: set screen, rest timer + quick reps/weight entry, finish
- `src/screens/History.tsx` – past workouts
- `src/lib/alerts.ts` – beeps scheduled on the Web Audio clock, vibration

## Notes

- Timers are absolute timestamps, so a running workout survives the phone sleeping or a page reload.
- Screen wake lock, service worker (offline/install) and reliable audio need HTTPS or `localhost`.
  On a phone over plain `http://192.168.x.x` the app works but won't keep the screen on.
- iOS doesn't support vibration from the web; it relies on the beeps (silent switch off).

## Deploy to PocketHost

The app is static, so it's served from the instance's `pb_public` folder.

```sh
curl -fsSL https://pockethost.io/install.sh | sh     # once: install the PocketHost CLI
pockethost link https://<your-instance>.pockethost.io # once: sign in + link (writes .pocketbase/remotes.json)
npm run deploy                                        # build into pb_public/ and upload it
```

`pockethost deploy` mirrors your local `pb_*` folders, so files on the instance that aren't in
`pb_public/` here are removed. Use `pockethost deploy --dry-run` to check first.
