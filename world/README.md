# Sparkzz Zity

[Play the town](https://town.electrosparkzz.in/) · [Operations and recovery](RECOVERY.md)

The GitHub Pages build runs React Three Fiber and Rapier. The public site uses
the Node town API at sparkzz-zity.onrender.com for guest and resident sessions,
saves, actions and the live relay. Deployment of the API is separate. The optional
visitor-only build uses a different transport. Do not infer save durability from
a guest response. Check backup receipts and perform an isolated restore rehearsal.

## Local development

From world/ use Node 24, run `npm ci`, then `npm test` and `npm run build`.
Use `LAN_MODE=1 HOST=127.0.0.1 node server/index.mjs` for a local server
without cloud credentials. Use an isolated working directory for local saves.
For hot reload, also run `npm run dev` with the API on port 8787.
Use `node tools/check-community.mjs` for mobile navigation and
`node tools/check-apps.mjs` for two disposable residents. Set TOWN_CHROME
to a Chromium executable if needed. Both use in-memory stores.
Run `node tools/check-capacity.mjs` for local relay checks.
After publishing, run `node tools/check-live.mjs` for public site, backend,
and physics asset availability and timings. It never reads player data.

## Coast and player update

* Open Explore, choose Visit free, and select Azure Quays, Lantern Coast or
  Orbit Pier. These islands add land to the existing map. They are separate
  from the 18 passport districts and do not change saved progress or fares.
* The HUD player count opens the current room's list. Nearby players and
  friends sharing their position can be joined with Find. For a distant visit
  the recipient must approve the request within 30 seconds. Closing the list
  cancels your pending visit. Meet outside homes. No real-world location is used.
* The HUD microphone is off by default. Tap it once to enable voice, then
  again to mute. Android microphone permission remains optional.
* Rendering pauses when the page is hidden. Active play targets up to 60 FPS,
  idle play up to 30, and most phone panels up to 20. Cool mode in Settings
  caps play at 30 FPS while keeping graphics choices. Android beta 1.1 uses
  the Android 10+ thermal status signal to apply the same cap when needed.
* Run `node tools/check-islands.mjs` for nearby and distant visits and new
  destination tests. The community UI check uses synthetic microphone input.

## Community update

* Approach a guide near the district start and use the interaction control,
  or open Phone → Town → Locals. Malayalam voice playback requires a device
  voice. Guides have scripted lines and are separate from connected players.
* Phone → Town → Daily trail follows Kerala midnight. Stops and the three
  saved outfit slots in My ID are local to this device. Save character to
  publish the selected outfit. The trail grants no currency.
* Phone → Games → Cinema includes an original short and a private video
  player for your own films. Selected files stay on the device.
* Phone → Settings shows live rendering resolution, frame rate and connection.
  The production build extracts the embedded Rapier binary as a hashed asset.
* Android beta uses a first-party WebView with the online town. Build with
  Android platform 35, build-tools 35.0.0, JDK 17+ and zip. Set ANDROID_HOME,
  KEYSTORE and KEYSTORE_PASSWORD outside the repository and run
  `bash android/build.sh`. Keep signing credentials private and stable for
  distribution. The app needs WebGL 2. Microphone permission is optional.

<details>
<summary>Historical prototypes and development notes (pre-resident town)</summary>

# Electrosparkzz Town

The shared 3D town at electrosparkzz.in (React Three Fiber + Rapier). It is the home page;
the classic book site lives at /book.html.

```bash
cd world
npm install
npm run dev        # http://localhost:5173/
npm run build      # the Deploy workflow builds this and publishes it at the site root
```

## One town for everyone

Every visitor lands on the same footpath opposite the Electrosparkzz building and sees everyone
else who is there: their person (walking, sitting or riding), a name tag, chat bubbles and their
vehicle. It runs over Supabase Realtime **broadcast** on the Glazy project, channel
`es-world:town` (see `src/net/`). Nothing is stored: no tables, no history. Positions are sent
about 6 times a second while someone moves, plus a heartbeat every 2.5 s; people disappear after
10 s of silence.

- Enter / T: chat · V: call your own vehicle (scooter, auto, car or bicycle) · M: town map
- Phones play in landscape: entering goes full screen and locks sideways where the browser allows
  (Android); otherwise a "turn your phone sideways" screen shows until you rotate.

## The town

`src/world/layout.ts` is the plan: the main street (x −205…205, z 5…15), Temple Road (z −95),
School Road (z 115), Market Avenue (x −100), Station Avenue (x 100), Hill Road (x 205) and Beach
Road (x −205), with the beach and the Arabian Sea to the west. `Town.tsx` fills it with shops,
Kerala houses, coconut groves, a football ground and a market, all from fixed seeds so everyone
sees the same town. Traffic drives every road and gives way at the main street.

## Smoothness

- **Graphics** (⚙️ in the HUD): Auto watches the frame rate and moves between Fast (lower
  resolution, smaller shadow area), Balanced and Pretty; built-in graphics and phones start on
  Fast. `?quality=fast|pretty` pins it.
- Palms are low-poly instances in 64 m tiles; far tiles aren't drawn, only near ones sway or cast
  shadows. Vehicles, cupboards, the building and its interiors are merged into one mesh per
  material (`mergeStatic`; parts that move, come and go or can be clicked are tagged and kept).
- Only four real point lights exist; lamps borrow them by distance (`Lamps.tsx`), so the light
  count never changes and shaders never recompile mid-game.
- Riders, pedestrians and other visitors use baked poses and a baked 8-frame walk cycle instead
  of skeletons (no per-frame bone uploads). The building's insides are hidden beyond 75 m.

## Previews

These only change the view:

- `?time=19:30` — that time in Kasaragod today
- `?weather=clear|cloudy|rain|storm|fog`
- `?cam=x,z,yaw[,height,pitch]` — start somewhere else (height 4.5 = first floor)
- `?off=town,beach,people,vehicles,cafe,corner,library,held` — turn parts off (profiling)
- `?debug` — logs the town connection and exposes `esSay`, `esRide`, `esPeers`, `esGl`… on `window`;
  `esWorld.freeCam = { at, yaw, pitch }` looks from anywhere

Time, sun and moon follow Kasaragod (12.50° N, 74.99° E); live weather comes from Open-Meteo.
Credits: see public/CREDITS.txt.

## The town game

Points, life and a bag, on top of the town.

- **Pick** from the coconut palms, the mango trees, the hibiscus and jasmine shrubs and the marigold beds
  (aim at them, or tap). Each has a few to pick; they grow back on their own, a little at a time.
- **Sell** at the Fruit & Flower Mart 🧺 (on the footpath, left of the building). It also makes garlands
  from your flowers.
- **Buy** with points at the shops along the footpath: 💊 Medical Store (first-aid kits, tonics),
  🥤 Juice & Snack Bar (drinks and ice cream, which give life back), ☂️ Umbrella & Sun Shop, and
  🪖 Helmet & Gear. Gear is worn from then on.
- **Life** (❤️, 100 at the start) goes down in accidents (a vehicle that runs into you), in the rain
  without an umbrella and in the heat (33 °C and up) without a sun cap. It comes back slowly when you're
  safe. At 0 you faint: you're taken home to the building and drop 10% of your points.
- **B** opens your bag: what you carry, what you can use, what you wear.

Everything is tuned in `src/game/catalog.ts` (`TUNE`, `ITEMS`, `SHOPS`, `SOURCES`). Points, life, the bag
and gear are saved in this browser only (localStorage); nothing is shared between visitors. Harvest stock
lives in the page and resets on reload. `?debug` exposes `esGame` (the game state) and `esPick(x, y)`.

## Explore, and the bots

- **Explore:** walk into a named place (a town, village or suburb) to discover it: +10 points, and it's
  marked 📍 on the map (M). The HUD counts how many you've found.
- **Bots:** Ravi, Anu, Joseph and Fathima walk the north footpath. Their walk runs on the wall clock, so
  everyone sees them in the same place. Say hi to one for a tip of 5 points, once a day per bot.
- **Map (M):** the town at 1:4 (the 1:4 button) with the bots, the shops and the places you've found.

</details>
