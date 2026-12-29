# Sparkzz Zity

[Play the town](https://town.electrosparkzz.in/) · [Operations and recovery](RECOVERY.md)

The GitHub Pages build runs React Three Fiber and Rapier. The public site uses
the Node town API at sparkzz-zity.onrender.com for guest and resident sessions,
saves, actions and the live relay. Deployment of the API is separate. The optional
visitor-only build uses a different transport. Do not infer save durability from
a guest response. Check backup receipts and perform an isolated restore rehearsal.

## Zity Life · Phase 9

Open **Phone → Town → Zity Life**. Explore includes Valley Zoo, a three-stop safari notebook, Dolphin Point and the new Wonder Bay rides. Start swim mode at the beach, swim west into deep water, then tap Dive in Explore. Reopen Explore to surface. Fleet offers eight more vehicles. Start the plane in an open area and hold Fly or W to accelerate and take off. At Neon Live you can turn on the existing town music and dance.

Residents can adopt up to six animals. One follows the player locally. Vet visits and breeding use Spark Coins. Family and marriage invitations require friendship and mutual consent. Marriage requires adult profiles. Neither relationship changes keys or finances. Home upgrades cost 40 coins each. Practice trading uses a separate simulated balance with no conversion. Camera records ten seconds of silent gameplay for local download in supported browsers.

Use `node tools/check-living.mjs` after a build. Run with `--family` for two profiles, `--home` for renovation and diving, or `--ride="Lazy river"` and `--ride="Sky spinner"` for accelerated ride checks. All use an in-memory server.

## Wildlife · Phase 8

Open **Phone → Town → Wildlife** as a visitor or resident. Pick a stop, then reopen the guide there or interact on foot. Try the pasture for cows, goats and hens, the tea stall for Kuttu, Central for a cat and pigeons, Emerald Forest for deer and an elephant, or Sunset Beach for dolphins. Return to the clearing after dark for the owl.

The guide also works between stops. It lists the closest animal of each nearby species within 42 metres, with its distance and current activity. The marked destinations are reliable sightings with changing visitors. Elsewhere, small groups appear according to the landscape and time of day. Moving slowly helps you watch deer before they flee. Birds can land, take off, glide and regroup.

Treats are free and apply to the selected individual. Wildlife movement, feeding, petting and observation reactions are local to the player. Watching wildlife does not change inventory or save data. After building, run `node tools/check-wildlife.mjs` and `node tools/check-wildlife.mjs --night` for the desktop and touch walkthroughs.

## Kerala excursions · Phase 8

Open **Phone → Town → Kerala** to meet Veyil at Central. Help find Kuttu, pet him by Thanal Chaya, then report back for a postcard. This quest lasts for the current session. At the counter, confirm the simulated payment to buy one chaya with 12 Spark Coins. No real payment details are used. The town kitchen sends a bicycle courier for food orders. Collect after 15 seconds from the rider or Delivery.

The Kochi line runs between Central and Market Row for 8 coins. Four underground lines connect the rest of the network. Choose Kochi or Kasaragod weather on the Kerala screen. Heavy rain floods part of Market road and adds vehicle drag. The weather service uses fixed city coordinates. Use `?weather=rain` for a local rain preview.

Explore → Visit free → Ember Peak leads to the spiral climb. Call a vehicle or walk to the rim. Clothing and facial hair are in My ID. The local server supports the extended character codes. Update the backend before publishing a client that saves these looks.

Run `node tools/check-kerala.mjs` and `node tools/check-roads.mjs --volcano` after the production build. Both use disposable Chrome profiles.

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

## Local Phase 8 and LAN play

See [PHASES.md](PHASES.md) for the development tracker and numbered task workflow.
Run `npm start` with Node 24 and open http://127.0.0.1:8787/. The local server saves to `sparkzz-zity.sqlite`. The shared world is scoped to this server. Use separate browser profiles to test two players. No external database setup is needed.

### Play together on the same Wi-Fi without internet

On one laptop, run `LAN_MODE=1 HOST=0.0.0.0 PORT=8788 npm start` from the world directory, or use the local desktop shortcut `bash "$HOME/electrosparkzz/ES Town/Open ES Town.sh" --lan`. Keep its terminal open, then open one of the printed `http://<laptop-ip>:8788/` addresses on each phone or computer connected to the same Wi-Fi. Everyone joins the same local SQLite world and local live relay; the LAN mode ignores cloud credentials and makes no cloud database calls. Keep router port forwarding off. The weather badge uses the local seasonal fallback when internet is unavailable. Voice calls need HTTPS or localhost in browsers that restrict microphone access, so local HTTP play is text and gameplay focused.

- Choose a district or a home you hold a key to. New permanent accounts receive 5,000 Spark Coins once. Visitors can walk, visit districts and play arcade games.
- Press M or tap Zity. Choose free travel or select a service, then a destination to pay and board. SparkGo costs 20 coins, Coastal Express runs every 15 seconds for 10, Zity Metro runs on dedicated tracks for 8, and a one-way rental with autopilot costs 35. Zity Flight uses helicopter transfers for 60. The ferry connects Ocean Harbour and Secret Island for 18, including pier transfers. V cycles views. E skips to the stop.
- To take a player taxi, open Player taxis outside, post a destination and reward, then wait for another resident to accept. The driver can use Meet here, board a vehicle and offer a seat in Player taxis. The passenger accepts the seat, then uses Pay worker at the end of the trip.
- For personal vehicles use Garage to buy, repaint, refuel or repair. Call the speedboat at the shoreline. Use the GPS selector while driving for a direct bearing and distance. The arrow points toward the destination regardless of obstacles.
- Press B to open Spark Mart, name your shop and list stock. The local server can sell your stock while you are signed out. The Bank records transactions.
- In Zity → Claim a home, select a residential plot and design, reserve it, then name and claim it. A claim sets your default start. The expanded map has 741 distributed residential and commercial plots across the town.
- Visit Wonder Bay for the Sky Wheel. E or the ticket button spends 25 coins. V switches camera and E gets off.
- On foot use WASD, Shift, G and V to move, run, change camera and call a vehicle. Use E to board. Drive with the arrows. Release the brake and press it again at rest to reverse.
- Space jumps. F or the touch Swim button lets you cross water near shore; press again to leave swim mode.
## Browser checks

Use Node 24 and installed Google Chrome. Run `npm ci --include=dev` on a fresh checkout to install the locked Playwright dependency. Run `npm test` and `npm run build` before the browser checks. Both checks launch an isolated local server with disposable saves.

- `npm run test:arrivals` walks through all 18 destinations in Chrome using desktop controls and an emulated touch joystick. Open [the gallery](../../Zity%20QA/Arrivals/index.html) to review the starting views. Use `npm run test:arrivals -- --headless` without a display.
- `node tools/watch-town.mjs --auto-close` runs the resident walkthrough. Omit `--auto-close` to keep Chrome open afterwards.

Phase 3 checks use disposable Chrome profiles. Run `node tools/check-fleet.mjs` for shared rides, `FLEET_VISUAL=1 node tools/check-fleet.mjs` for model materials, `TRANSIT=1 node tools/check-fleet.mjs` for ticketed trips with accelerated movement after departure, and `TAXI=1 node tools/check-fleet.mjs` for a shared taxi trip from home.

The district version below is historical. Its routes and standalone preview are no longer the active game.

---

# ES Town · Explore Kasaragod

The playable district uses React Three Fiber, Three.js and Rapier. Start beside the Sky Wheel in Spark Bay, select a landmark, look up a village or tap the map and preview the nearby road. Residents with keys can wake up inside their own or a shared home. Spark Bay is a fictional funfair. The Explore menu leads to the geographic district map. A saved starting point takes priority over the fairground.

## Run locally

Use Node 24. From this folder, install dependencies with `npm ci` if needed. Run `npm start` to build and serve the full experience at http://127.0.0.1:8787/. `npm run serve` reuses the production build. For development, keep the server running and use `npm run dev` in another terminal for the Vite client. The repository's static Pages workflow alone serves a visitor experience.

- WASD moves, Shift runs, G switches camera, V calls a vehicle, E boards your nearby vehicle or leaves a ride, M opens the map, P opens the phone, Enter opens chat. The microphone starts off.
- Drive with W or ↑. Steer with A/D or ←/→ and release to straighten. Release the accelerator to coast to a stop. Hold S or ↓ to brake, then release and press again to reverse. Phones have Go, Brake and steering arrows.
- Explore offers five themed trips and 23 passport stops. Pick a destination for road guidance or fast travel. The passport points are at road approaches, which can be several hundred metres from a landmark. The road graph and footprints are approximate game data.
- A custom pin snaps to a dry road position. Blue marks the arrival. Residents save their choice on the account. Visitors use browser storage. Claiming a home selects it as the next start. Homes can switch the default. A temporary visitor pass cannot set a home as a start.
- Real players control the visible people. Contacts, messages, clubs, events, shared rides and town feed use the server. Arcade sports are timing games with recorded scores. The street bag and its points remain separate from resident inventory and Spark Coins.
- In the Play app, choose the funfair, wheel or crystal trail. At the gate use E or Ride the Sky Wheel. V or View cycles through cabin, panorama and wheel views. Walk or press E to exit. Vehicles have chase, forward and high views on the same control. Use Camera to save a postcard or share it to the town feed.
- Preview options include `?time=19:30`, `?weather=clear`, `?quality=fast` and `?cam=x,z,yaw,height,pitch`.

## Data and accounts

SQLite is the default. Keep `town.sqlite` and its journal files private. For a shared server use one Node process, persistent disk, HTTPS and a matching `PUBLIC_URL`. The default host is loopback. Multiple people can test on the same computer using separate browser profiles.

The optional Supabase mode uses Auth, a private PostgreSQL document and private Storage. The Node server still manages gameplay, sessions and live presence. Local and cloud accounts are separate. Switching modes does not migrate existing SQLite accounts.

Run `../../Connect Supabase.sh` from a network-connected terminal to use an authenticated [management token](https://supabase.com/dashboard/account/tokens). Paste it only at the hidden local prompt. The setup helper checks the [organisation](https://supabase.com/docs/reference/api/v1-get-an-organization), refuses unconfirmed or paid plans, then reuses an exact ES Town name in that organisation or requests a [new project](https://supabase.com/docs/reference/api/v1-create-a-project) in Mumbai. If several organisations are available, use `SUPABASE_ORG` to choose the intended slug. The script applies `server/supabase.sql`, verifies the state row, media bucket and email registration settings, then writes a new ignored `.env` with server keys. Revoke the management token after setup.

For manual setup, apply the same SQL to a dedicated project. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` in `.env`. Run `npm run cloud:check` and restart the Node server. Never expose the secret key in browser code. A free plan has service limits. The setup helper has mock coverage and needs verification against the actual account.

Visitors can enter directly. Residents can register or sign in with a town username and password, then choose a free starter home.

## Checks and limitations

Run `npm test` for map and entry checks plus the Node tests. `npm run build` rebuilds `dist/`. After a build, `node tools/preview.mjs` refreshes the standalone visitor file. Recreate the roadside stops after changing the map with `node tools/tour.mjs`.

Before a public launch, test two browsers, account confirmation, revocation of shared keys, media uploads and voice across different networks. Household age and gender choices are self-reported. Movement and arcade scores originate on the client. The server checks recent movement for passport awards but the game has no independent anti-cheat or identity verification. Review moderation, backups, free-tier capacity and child safety before inviting the public.

### NH 66 and local roads

In Explore, open **NH 66 and local roads** to start at a Mogral entry or exit, either level of the Arikady crossing, or a zebra crossing. Open Menu → My vehicle to call a ride. The two Arikady approaches take you to different roads at the same crossing.

The road overlay uses OpenStreetMap data under ODbL. The input snapshot reported 1 June 2026. Lane counts and link tags come from matching highway ways. Entry and exit signs are inferred from branches in the local routing graph. Elevations, lane widths, piers, barriers and sign placement are game approximations. Tunnel crossings keep the lower road at terrain height. The upper road rises up to 6.6 metres above terrain with a gradual 100 metre approach. These dimensions and the routing graph are for gameplay only.

The generated file src/world/highways.json indexes the existing tile road arrays. After regenerating public/map, rerun the Overpass query in tools/highways.py, save the response as JSON and run `python3 tools/highways.py /path/to/overpass.json` before building. No map API is needed at runtime.

## Phase 10 · Zity Metro

Open Phone → Town → Metro and select a departure station and destination. Booking saves a route without charging or moving you. Walk to the indicated entrance, open the station menu, and choose the listed platform. The platform lift only works at that station. Visitors ride free in a local preview without a shared seat reservation.

Tap Board next train or press E on the booked platform to queue. With doors open the same control boards immediately. Resident boarding costs 8 coins once for the entire route. The server checks the last reported walking position against the booked platform, checks the departure and assigns a free seat. If the train is full or you miss it, keep the booking and try the next train. Friends on the same departure share four seats and a separate driver cab.

Transfers are automatic. Press E or the named exit button while moving to request the next stop, or get off during a station stop. Your ticket ends when you leave. The train lets you off automatically at the booked destination. Use Tickets & exit → Exit to street or the platform exit sign. Choose View to switch cameras. Announcements appear on screen with optional browser speech.

Each link uses a shuttle with eight seconds at the platform and fourteen seconds in motion. The server timetable runs even when nobody is riding. Underground scenery loads on demand. Six lines serve 21 stations with 18 elevated links and five underground links. Lagoon connects the offshore destinations including Secret Island.

For a driver shift choose a direct link, dispatch during the stop and brake during the last seven seconds. Complete both cues and remain aboard through arrival for 35 coins. Timetable automation handles speed and missed cues. Leaving early forfeits the payout.

Build the client and restart the matching town server together. Test with `node tools/check-metro.mjs`, `node tools/check-metro.mjs --transfer` `node tools/check-metro.mjs --early`, `node tools/check-metro.mjs --visual` and `node tools/check-metro.mjs --cab` after `npm run build`. All checks use an in-memory town and disposable accounts.

## Phase 11 · Station services

Approach a metro gate and tap **Ride metro · Regional** or press **E**. The menu works without the phone. Select a metro destination to take the lift or escalator and queue automatically. The live board lists platforms and times. Choose **Stand** to move through the aisle with W/S or the on-screen arrows. **Sit** returns to the seat. Use **Exit to street** before booking a regional service.

The Regional tab offers 62 directional services across 21 gates. Scheduled departures use town time. Tap a service to board, or cancel before departure to refund one ride. Transfers between separate regional services require a new booking.

| Service | Try it from | Destination |
| --- | --- | --- |
| Local bus | Zity Central | Market Row |
| Electric bus | Zity Central | Neon Downtown |
| Passenger flight | Zity Central | Zity Airport |
| Night sleeper | Zity Central | Thunder Fort |
| Island ferry | Ocean Harbour | Secret Island |
| Reef express | Ocean Harbour | Orbit Pier |

The express skips the Secret Island metro stop on the harbour to pier run. The sleeper has two coaches, a gangway and a berth view. Use View to switch cameras. The airport departures counter opens Regional. Turbo City has a maintenance yard with a shunting locomotive, parking tracks and crossing arms.

The travel card starts with four regional rides. A free recharge adds up to four more, capped at twelve. The card is saved per browser and resident, with a separate guest balance. Storage-disabled sessions keep credits in memory. Regional rides use local vehicles on a common schedule, without server seat reservations. Delays and relief buses are timetable simulations. The depot and barriers are animated scenery and do not route city traffic.

The Jobs tab offers three ticket checks or three gate assignments for up to two card credits. Driver shifts keep the existing resident and server fare checks. Card credits never convert into game coins. Spoken calls use the browser's speech engine.

Run the build, then start a local server with an isolated database. Set METRO_URL to the running local URL with a trailing slash. Run node tools/check-regional.mjs with no flags for flight, --coast for ferry and --road for local bus. Add --touch to each command for sleeper, express and electric bus respectively. Set CHROME to a Chromium executable if Chrome is unavailable. Each run uses a fresh profile.

## Street controls and station access

On foot, use **Wave**, **Laugh**, **Cry**, **Dance** or **Punch** directly on screen. The number keys **1–5** work in the same order. A punch plays a practice animation unless another player is close and in front of you. A hit shows brief recoil without changing health, coins or position. Personal Space prevents incoming reactions. Swim appears on touch screens near water.

Zity Central now starts on the pedestrian forecourt. Select **Metro & travel** or press **E**, choose a destination and follow the platform number and first stop. The station moves you via escalator or lift and queues you for boarding. A green gate light indicates boarding after passengers leave. Press **E** or the named stop button during travel for an early exit. The booked destination is automatic.

The local simulation uses accelerated journeys. The passenger sequence follows [Metro guidance on letting riders exit](https://www.wmata.com/help/help-topics/trip-tools/being-nice-on-metro.html). Wildlife cues include [pigeon flock behaviour](https://www.allaboutbirds.org/guide/rock_pigeon/id) and [deer alarm signals](https://home.nps.gov/thingstodo/deer.htm). Behaviours vary by species and surroundings.

After building, run `node tools/check-actions.mjs` for two disposable resident profiles. With a local preview on port 8811, use `node tools/check-world-views.mjs` for camera checks and `REVIEW_DIR=../../Polish/ node tools/check-rail-guest.mjs --touch` for a visitor trip.

## Phase 14 · Health and rescue

Tap the heart beside the wallet or press **J**. Casual mode starts on and reduces injury and day-to-day needs. Its setting stays on this device per profile. Health and drill progress last for the play session. Food, water, rest and first aid are free game actions. First aid restores up to 25 health with a 30-second cooldown. Sprinting and swimming tire you. Surface when the air meter falls and shelter from temperature extremes.

Hard crashes, falls and wildlife attacks can limit movement. Seat belts reduce crash injuries. At high speeds the vehicle can roll, with a short third-person camera view. These animations use the impact speed and steering direction while the collision body comes to a stop. Nearby players can respond to an SOS within four metres. They see the request, never the sender's health meters. Sparring remains cosmetic.

Request an ambulance or helicopter outdoors on foot. In water, call a helicopter. Stay within 14 metres for ten seconds. An animated pickup transfers you to Central Hospital beside the Central Road Club. Treatment takes five seconds. If health runs out and no one helps, recovery starts after 20 seconds. In locations where a transfer would interrupt another activity, recovery happens in place.

Open **Rescue drills** to visit the training site for a fire, flood, landslide or missing person. Use the action in Health near the scene, then lead the survivor east to the hospital and hand them to the nurse. The drills, NPCs and response vehicles run locally. They do not create town-wide disasters.

Run the production build before testing. Use `node tools/check-health.mjs` and repeat with `--touch` for helicopter pickup. Use `node tools/check-actions.mjs` for two-profile rescue and interaction checks. These scripts launch isolated Chrome profiles against disposable databases.

## Phase 15 · Daily Adventures & Special Events

Tap **Daily** below the map or press **K**. The town offers one adventure per IST date. Use **Track objective** to see the arrow and distance. Reopen Daily to interact at the marker. **Travel nearby** is available for distant stops on foot. Metro, driving, diving and boating objectives require their indicated mode. Monday's forest rescue starts at Central Hospital. The weekly rotation uses a shared fictional forecast, so devices with different local weather see the same steps.

Guest practice saves on this browser and earns no currency. Sign in to earn Spark Coins. For co-op, two friends enable **Co-op with friends today**, reach the same objective and choose **Complete with**. Either can continue solo. The server checks the IST date, ordered step, recent reported positions, required mode, friendship and consent before applying both updates in one transaction. A Central to Market Row trip needs a completed server ticket. As with passport stamps, positions are client-reported. The server validates each checkpoint independently.

Open **Calendar** for completion history and upcoming events. Enter MM-DD on this device for a personal birthday treasure clue with a cosmetic celebration. Festival routes replace regular adventures. Fixed dates repeat annually. The movable dates for 2027 follow the [Kerala government diary](https://gad.kerala.gov.in/sites/default/files/inline-files/diary27.pdf#page=183). Confirm Eid against the moon sighting and add each new year's movable dates in adventure.mjs.

Operation Midnight runs 31 December 2026. Restore station lights, collect 20 and 27, set up the stage and arm the fireworks. Meet at Central for the automatic IST midnight show. The 1 January encore gives late arrivals the same one-time 1,000 coins, badge, outfit and vehicle paint. Players who already earned them get 300 coins for the separate January route. Equip cosmetics in **Rewards**. Paint replaces the selected vehicle's paint. The birthday date never leaves this browser.

Three, seven and fifteen consecutive completions grant 100, 300 and 750 extra coins. The 30-day Trailblazer is a special Jeep variant available from Rewards. Existing Jeep customisations are retained. The Legendary Adventurer title needs 100 lifetime completions. The arcade Daily Double remains separate.

Run npm test and npm run build, then node tools/check-adventure.mjs and node tools/check-adventure-solo.mjs. Both Chrome checks use isolated profiles, simulated dates and disposable servers. Deploy the matching server before the client.

## Phase 16 · Living NPC population

Tap a person in a square or use **Phone → Town → Locals**. Ask about family, friends and plans. Follow the family or friendship buttons to meet the next person. The six Malayalam guides still appear below the neighbourhood. Visit an open tea stall for **Share tea** or find a performer for **Dance together**.

The 220 townspeople form 110 households across 22 locations. Each resident has a stable appearance, name, occupation and routine. Check the square around 08:00 IST for the commute, 12:30 for outdoor dining or 19:00 for performers. Central, Neon Downtown, Wonder Bay and Sunset Beach also host late crowds. The Daily Adventures calendar drives festival evenings. Weekends change school and work routines.

Local conversations remember the most recent topic. Friendly contact can raise the relationship once per IST day. A frightened witness can become wary. Revisit them and apologise. Social memories and reputation stay in browser storage under the player ID or the local visitor profile. Clearing site data removes them.

The server clock sets the routine, with deterministic household and route selection. Street positions, reactions, patrols and ranger calls are local simulations. Homes and classroom attendance are schedule data. The game renders nearby outdoor activity, scheduled vehicles and passengers, without simulating every interior or a continuous walk between each building. The fast preset shows up to four or six people per square, with higher limits on other presets.

Run `npm test`, `npm run build`, `node tools/check-citizens.mjs`, `node tools/check-citizens.mjs --touch`, `node tools/check-neighbourhood.mjs` and `node tools/check-crossing.mjs` from the world directory. Chrome tests use disposable local sessions.

## Phases 17–19 · Explore Sparkzz Zity

Select **Explore** directly on the game screen, or use the signs at venues and field locations. Visitors can travel and explore. Residents can earn pay, save discoveries and help with repairs.

- **Buildings** lists 23 venues by distance. Use search to find one, travel to the entrance and walk inside. Lifts are on the left and stairs on the right. Start and finish a shift on foot near the counter. The minimum shift lasts 15 seconds and the payout cooldown lasts one minute. Services link to the existing apps. A venue shift uses a timed check-in.
- **Homes → Home improvements & utilities** offers a terrace, alarm, sofa, solar panels and aquarium at 60 coins each. The owner can arm the alarm to restrict access to the household. A trusted roommate can be appointed co-owner to pay for upgrades. Revoking the key removes that permission. Paying for terrace lighting and the fountain costs 6 coins per India calendar day or 2 with solar panels. No automatic charges apply. Existing roommate consent, age and one-time rental rules remain in effect.
- **Forecast** shows one simulated incident and the next three. Travel to the cones and complete either step on foot within five metres. The second step unlocks after five seconds. Each step earns 35 coins once across the town. Club contributions are visible to members. The schedule changes every 20 minutes. Local storm effects, snow, seasonal foliage and tides are game effects.
- **Explore** tracks 18 field stamps. Select Cloud City to reach the raised platform or return to street level. Aurora Quay is also a starting option. Existing residents keep their previous starting choice.

Run `npm run build` and `npm test`. Run `node tools/check-city.mjs` for the lobby and lift. Run it again with `--tour`, `--mobile`, `--home --mobile` and `--quay` separately for the atlas, two-profile recovery, household and arrival checks. These Chrome runs use a disposable in-memory database. Set CITY_SHOTS to a directory ending in a slash to retain screenshots there.
