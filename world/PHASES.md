# Sparkzz Zity development tracker

**Completed** Phases 1–16, road upgrades and Phase 20 at root. Phases 17–19 and 21–22 tested in the initial preview. Newbiee now uses a standalone Sunset Bay map and task progression.
**Active** Physical Android verification pending
**Status** Stable Phase 20 client a00e679 · Newbiee and shared server d1b50b6 · Pages d2f250d · [Pages deployment history](https://github.com/afkar-3374/es/actions/workflows/deploy.yml). Instagram permanently dropped.
**Next command** Verify Newbiee on physical Android
**Public release** https://town.electrosparkzz.in/
**Newbiee** https://town.electrosparkzz.in/newbiee/ · [Expansion scope](ROADMAP.md)

## How to use this file

This is the source of truth for numbered requests. Work from `web/world` in the ES Town folder. Read the latest handoff in [STATUS.md](../../STATUS.md) and recent [PROGRESS.md](../../PROGRESS.md) entries before starting. Historical geographic builds are archived. The only playable world is Sparkzz Zity.

1. On `2.1 start`, check Phase 1 and its evidence. For any other number, check its Requires column and the chain before it. Confirm the relevant implementation still works. If a prerequisite is missing, report the gap and pause the dependent task. Never silently skip ahead.
2. If ready, mark that row **Active** and update the header. Resume existing progress if already active. If already done, verify and report its result without rebuilding the feature unless requested.
3. Implement the requested row fully. Run relevant tests and the build. Check visible or interactive work in Chrome, including touch layouts when affected. Test shared changes with separate browser profiles. Use disposable test accounts and preserve local saves.
4. Mark **Done** only when the acceptance checks pass. For unfinished work use **Active** or **Blocked** and record the exact remaining work. Append a dated evidence entry, update the header and STATUS.md, then run `node ../../log-progress.mjs` from web/world. Keep the ten-minute log running during development.
5. Tell the user what changed, what passed, any limitations and the next command. Stop after the requested number. A whole phase is done when all its rows are done.

## Phase 1 · Local foundation

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 1 | — | Done | One fictional shared town. Local login and avatar, one 5,000-coin grant, bank, player listings, starter homes and household permissions, basic driving, automated cab and bus, wheel and arcade. |

## Phase 2 · Island, graphics and roads

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 2.1 | 1 | Done | Build the original island layout below. Verify scale, separation, usable arrivals and streaming. |
| 2.2 | 2.1 | Done | Give each of the 18 destinations its own skyline or natural silhouette, landmark, usable space and reason to visit. Verify each entry on foot. |
| 2.3 | 2.2 | Done | Upgrade buildings, interiors, vegetation, water, terrain, skyline, moving clouds, shadows, reflections, lights, rain and day/night transitions. Compare desktop and mobile views. |
| 2.4 | 2.3 | Done | Connect districts with local streets, divided highways, ramps, flyovers, underpasses, roundabouts, signals, crossings, bridges, tunnels, mountain bends, footpaths, cycle lanes, parking, stops and distance signs. Drive the routes both ways. |
| 2.5 | 2.4 | Done | Inspect every district and major route. Fix collisions, inaccessible doors, floating objects, flicker, scale, ride camera clipping and overlapping controls. Record remaining defects and retest fixes. |

### 2.1 · Island layout checklist

- [x] Target roughly 4 × 4 km. Define world bounds, elevations, coastline, inland water, district centres and reserved road corridors. Record final coordinates and scale.
- [x] Separate the northern highlands into Misty Hills, Emerald Forest, Crystal Falls and Adventure Park.
- [x] Place Thunder Fort, Sunset Beach, Wonder Bay and Ocean Harbour along the western coast.
- [x] Distribute Zity Central, Market Row, Palm Heights and Green Valley across the interior.
- [x] Reserve distinct eastern sites for Zity Airport, Neon Downtown, Sports City and Turbo City.
- [x] Place Secret Island and Electro Island offshore. Reserve the Rainbow Bridge crossing as a landmark.
- [x] Update the map, spawn selector, travel stops and world boundaries together. Preserve returning residents’ keys, homes, saved starts and balances. Keep new arrivals at Zity Central.
- [x] Load and unload distant scenery progressively. Check travel across boundaries, reloads, district separation, spawn safety and the absence of overlapping terrain. Record a map and browser evidence.

The 18 destinations include Crystal Falls and Adventure Park. Rainbow Bridge is a crossing between destinations. Full district detailing and finished road engineering follow in 2.2 and 2.4.

## Phase 3 · Characters, housing and travel

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 3.1 | 2.5 | Done | Customise face, skin, hair, clothes and accessories. Test walking, running, jumping, swimming, sitting, sleeping, eating, gestures, boarding and camera modes. |
| 3.2 | 3.1 | Done | Expand to hundreds of distributed plots and the planned home types. Verify furnishing, working fixtures, gardens, garages, nameboards, invitations, privacy, consent, age safeguards, revocation and home starts. |
| 3.3 | 3.2 | Done | Add road, commercial, marine and air vehicles. Verify simple controls, passenger seats, lights, steering, fuel, repairs, plates, paint, GPS and multiple views for each. |
| 3.4 | 3.3 | Done | Test SparkGo, scheduled buses, metro, ferry, flights, rentals and player taxis from booking through arrival. Complete a shared trip from home and back. |

## Phase 4 · Business, economy and entertainment

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 4.1 | 3.4 | Done | Place distinct official shops and services across districts, with interiors and functioning self-service purchases. Test alone with all other players offline. |
| 4.2 | 4.1 | Done | Rent, brand and furnish a business, source stock, set prices, hire and pay staff, deliver orders, rate service, review accounts and fulfil offline sales. |
| 4.3 | 4.2 | Done | Build and test all 17 attractions below. Verify ticket prices, seat selection, group boarding, complete ride cycles, camera views, safe exit and souvenir photos. |
| 4.4 | 4.3 | Done | Provide resident and town jobs across transport, hospitality, trades, farming, fishing, creative work, events and exploration. Verify solo earnings with a zero balance. |
| 4.5 | 4.4 | Done | Verify sports, swimming, fishing, gardening, bowling, billiards, racing, camping, treasure hunts, arcade, photography, climbing, permitted screenings and tech challenges. |
| 4.6 | 4.5 | Done | Balance grants, rewards, transfers, bank history, business accounts and inventory. Test duplicate requests, insufficient funds and concurrent purchases. No real-money conversion. |

**Official services** include Spark Bank, SparkMart, SparkBites, Spark Café, Spark Style, Spark Motors, Spark Energy, Spark Living, Spark Stay, Spark Cinema, Spark Express, SparkGo, Spark Tech, Spark Fitness, Spark Salon, Spark Cruises and Spark Land.

**Planned tickets in coins** include Sky Wheel 25, roller coaster 75, pirate ship 35, drop tower 60, bumper cars 40, go-karts 60, haunted house 50, water slides 40, carousel 20, zipline 50, balloon 100, speedboat 80, helicopter tour 150, mirror maze 30, giant swing 45, aquarium 50 and cable car 60.

## Phase 5 · Shared life and local release

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 5.1 | 4.6 | Done | Verify one shared world, real-player-only avatars, nearby synchronisation, disconnect cleanup, persistent property, consent-based location sharing, group travel, gatherings and clubs. Online only. Owner excluded Wi-Fi and LAN hosting. |
| 5.2 | 5.1 | Done | Verify phone apps for banking, rides, shopping, food delivery, housing, businesses, feed, messages, voice, maps, tickets, garage, camera, jobs, events, passport and safety. |
| 5.3 | 5.2 | Done | Test invitations, parties, festivals, tournaments, exhibitions, markets, fireworks, community projects and player-run events. |
| 5.4 | 5.3 | Done | Award persistent titles for founding residents, exploration, business, wealth, racing, fishing, photography, cooking, housing and Zity Legend. Check repeat awards. |
| 5.5 | 5.4 | Done | Complete the local release audit. Test roads, entrances, buildings, every ride and vehicle, camera views, commerce, save/reload, multiplayer, solo use, mobile controls, loading and low-end performance. Resolve blockers and document limits. |

## Phase 6 · Database integration and public hosting

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 6.1 | 5.5 | Done | Plan backups and rollback. Set up Supabase authentication, PostgreSQL, access policies and storage. Rehearse migration and reconcile balances, ownership and accounts. |
| 6.2 | 6.1 | Done | Integrate realtime services, moderation, reporting, administration and scheduled backups. Test isolation, restore and load limits. |
| 6.3 | 6.2 | Done | Verify hosting costs and launch readiness. Deploy with user authorization, configure domain and PWA, test the production site and document recovery. |

## Phase 7 · Graphics and immersion

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 7.1 | 6.3 | Done | Upgrade world lighting, shadows, textures and colours. Check daylight, night and touch rendering. |
| 7.2 | 7.1 | Done | Enhance waves, waterfalls, reflections and weather. |
| 7.3 | 7.2 | Done | Refine road junctions, tunnels, flyovers, signals and streetlights. |
| 7.4 | 7.3 | Done | Expand character styles and improve expressions and animation. |
| 7.5 | 7.4 | Done | Improve vehicle interiors, lights, mirrors and handling. |
| 7.6 | 7.5 | Done | Refine mobile UI, navigation, minimap and performance. |
### Phase 8 · Life in Sparkzz Zity

Physical Android testing is a separate hardware check. Functional tasks can proceed with desktop and touch emulation.

| Step | Requires | State | Scope |
|---|---|---|---|
| 8.1 | 7.6 | Done | Performance, camera, multiplayer, voice and crowd checks |
| 8.2 | 7.6 | Done | Home interiors, furniture, gardens and roommates |
| 8.3 | 7.6 | Done | Shop cart, food and resident businesses |
| 8.4 | 7.6 | Done | Daily missions, streaks, treasure and rewards |
| 8.5 | 7.6 | Done | Parties, trips and neighbourhood activities |
| 8.6 | 7.6 | Done | Sports, racing and competitions |
| 8.7 | 7.6 | Done | Camera, album and shareable postcards |
| 8.8 | 7.6 | Done | Festivals, fireworks and seasonal events |
| 8.9 | 7.6 | Done | Moderation, economy dashboard and access checks |
| 8.10 | 7.6 | Done | Full regression, deployment and public checks |


### Kerala additions · Released

Phone → Town → Kerala opens the new activities. See the 27 December evidence below for test results and open performance work.

### Wildlife · Released

Phone → Town → Wildlife opens the guide to five habitats. See 27 December evidence for checks and limits.

### Phase 9 · Living world

| Step | State | Scope |
|---|---|---|
| 9.1 | Done | Daily routines, traffic, emergency vehicles, fuel and seasonal weather |
| 9.2 | Done | Pet adoption, care, breeding, safari, zoo, aquarium and farming |
| 9.3 | Done | Family consent, home upgrades, pools, roof gardens, appliances and stays |
| 9.4 | Done | Service careers, transport shifts, property and simulated stocks |
| 9.5 | Done | Air, water and off-road vehicles, rail, trekking and diving |
| 9.6 | Done | Sports, attractions, concerts and festivals |
| 9.7 | Done | Friends, groups, feed, gestures, selfies and video clips |

### Wildlife movement and distribution · Done

Check individual motion, mixed populations, player reactions, terrain, the field guide and performance.

### Phase 10 · Living public transport

| Step | Requires | State | Acceptance checks |
|---|---|---|---|
| 10.1 | 3.4, 9.5 | Done | Dedicated rails, elevated and underground links, connected districts and continuous trains |
| 10.2 | 10.1 | Done | Walkable stations, countdowns, announcements, doors, cabin seats and simulated passengers |
| 10.3 | 10.2, 5.1 | Done | Shared departures and distinct seats, validated fares and driver shifts |

### Station boarding and transit design · Done

Physical origin checks, intermediate and final exits, platform and vehicle design.

### Phase 11 · Public transport

| Step | Requires | State | Acceptance checks |
|---|---|---|---|
| 11.1 | 10.3 | Done | Direct station counters, departure screens, card recharge and regional connections at 21 gates |
| 11.2 | 11.1 | Done | Regional buses, express rail, sleeper coaches, ferry and passenger flights |
| 11.3 | 11.2 | Done | Walking, simulated disruptions, service yard, crossing arms and crew shifts |

### Phase 12 · Vehicles, accidents and traffic

| Step | Requires | State | Acceptance checks |
|---|---|---|---|
| 12.1 | 11.3 | Done | Impacts, weather, safety and mechanical wear |
| 12.2 | 12.1 | Done | Traffic, crossings, incident response and driving school |
| 12.3 | 12.2 | Done | Service, ownership, insurance, investigations and parking |

### Phase 13 · Wild and domestic animals

| Step | Requires | State | Acceptance checks |
|---|---|---|---|
| 13.1 | 12.3 | Done | Species, behaviour, territory and encounters |
| 13.2 | 13.1 | Done | Animal care, riding, breeding and farming |
| 13.3 | 13.2 | Done | Rescue, veterinary care and conservation |

### Phase 14 · Health, survival and emergencies

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 14.1 | 13.3 | Done | Survival needs, exposure, injuries and animated crashes |
| 14.2 | 14.1 | Done | First aid, treatment, recovery and casual mode |
| 14.3 | 14.2 | Done | Emergency transport, shared rescue, searches, disasters and firefighting |

### Phase 15 · Daily Adventures & Special Events

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 15.1 | 14.3 | Done | One IST adventure each day, validated objectives and payouts |
| 15.2 | 15.1 | Done | Direct tracker, countdown, navigation and completion |
| 15.3 | 15.2 | Done | Operation Midnight and 2027 collectibles |
| 15.4 | 15.3 | Done | Cooperative nearby objectives with consent |
| 15.5 | 15.4 | Done | Calendar, festivals, decorations and personal birthday |
| 15.6 | 15.5 | Done | Streaks, vehicle and legendary title |

### Phase 16 · Living NPC population

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 16.1 | 15.6 | Done | Names, occupations, homes and personalities |
| 16.2 | 16.1 | Done | School, work, shopping, restaurants and rest |
| 16.3 | 16.2 | Done | Commuters, traffic and crossings |
| 16.4 | 16.3 | Done | Family, friendship, conversation, memory and reputation |
| 16.5 | 16.4 | Done | Reactions to accidents, fights and wildlife, calls for help |
| 16.6 | 16.5 | Done | Tourists, street stalls, performers and diners |
| 16.7 | 16.6 | Done | Rush hours, nightlife, weekends and festivals |

### Phase 20 · Graphics and performance

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 20.1 | 16.7 | Done | Character detail and gait |
| 20.2 | 20.1 | Done | Terrain-aware animal feet |
| 20.3 | 20.2 | Done | Vehicles, suspension and train interiors |
| 20.4 | 20.3 | Done | Dynamic lighting and reflective surfaces |
| 20.5 | 20.4 | Done | Wind, grass and flowing water |
| 20.6 | 20.5 | Done | Ground traces and particles |
| 20.7 | 20.6 | Done | Camera modes and photos |
| 20.8 | 20.7 | Done | Directional sound effects |
| 20.9 | 20.8 | Done | Automatic placement checks |
| 20.10 | 20.9 | Done | Adaptive mobile rendering |

### Phase 17 · Buildings and property

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 17.1 | 16.7 | Done | Enter civic and commercial buildings with lifts and stairs |
| 17.2 | 17.1 | Done | Home additions, utilities, security and rental controls |

### Phase 18 · Weather and disasters

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 18.1 | 17.2 | Done | Weather forecasts, hazards and world reactions |
| 18.2 | 18.1 | Done | Emergency response and reconstruction |

### Phase 19 · World expansion

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 19.1 | 18.2 | Done | Landscapes and settlements |
| 19.2 | 19.1 | Done | Unusual destinations, industry and transport |

### Phase 21 · Multiplayer and social life

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 21.1 | 19.2, 20.10 | Done | Public and club activities, races and rankings |
| 21.2 | 21.1 | Done | Civic projects, elections, reputation and shared assets |

### Phase 22 · Economy and progression

| ID | Requires | State | Acceptance checks |
|---|---|---|---|
| 22.1 | 21.2 | Done | Savings, loans, financing and insurance |
| 22.2 | 22.1 | Done | Manufacture, trade, staff, tax, skills and prestige |

## Evidence and handoff history

- **28 December 2026 IST · Newbiee social expansion.** [Pages 52355995635](https://github.com/afkar-3374/es/actions/runs/52355995635) published d1b50b6 under /newbiee/. Render serves the matching revision. The original Town entry bundle remains index-CCnTb9dF.js. Production build and 178 tests passed. Chrome checked friend acceptance, consent and release for Carry, private messages, appearance, photo download, scooter, furnished apartment, café, beach, concert playback, daily start and cabin view. Two simulated microphones connected in a nearby group and disconnected at distance. Touch emulation verified task payout, style purchase, Find, chat, aimed punch and boarding through exit. Public guest entry, online status, station, stage, rooftop and original Town checks passed. Physical devices and real microphone quality remain unverified. Next command is `Verify Newbiee on physical Android`.

- **28 December 2026 IST · Newbiee · Sunset Bay.** [Pages 52352081885](https://github.com/afkar-3374/es/actions/runs/52352081885) pins e6c06bc under /newbiee/ only. Render 26c352b serves the isolated preview wallet and three glow purchases. All 174 tests and the build passed. Chrome verified public guest entry, online status, eight tasks and station access. Desktop and emulated touch covered task payment, instant Find, chat, boarding and exit. A registered player and visitor exchanged messages in separate local Chrome profiles. Aimed punch delivery, angled Find framing, overlapping arrivals, thumbstick movement and landscape controls were checked. Physical phones and live microphone audio are pending. Next command is `Verify Newbiee on physical Android`.

- **25 December 2026 IST** 4.3 done. Build, 33 tests, all 17 accelerated ticket tours with photos and real-time two-profile Sky Wheel boarding passed. Town jobs active.

- **25 December 2026 IST** 4.2 done. Build and 32 tests passed. Two Chrome profiles completed rent, stock, pricing, dispatch, rating and payroll. Offline collection and duplicate ratings tested. Attractions active.

- **25 December 2026 IST** 4.1 done. Production build, 31 tests and solo touch Chrome purchases and interior arrivals at all 17 services passed. Resident businesses active.

- **25 December 2026 IST** Phase 3 verified with 30 tests and the shared trip handoff. Building official services.

- **25 December 2026 IST · 3.4 · Done.** Production build and 30/30 tests passed. Two Chrome profiles verified all seven vehicles, passenger acceptance, GPS, view switching and service state. Chrome booked SparkGo, the scheduled Coastal Express, Zity Metro, an autopilot rental, Zity Flight and both ferry directions. Checked fares and real departures, then accelerated transit movement through arrival. Two residents left a claimed Palm Heights home, booked and accepted a player taxi, rode to the next block and back in real time, settled five coins and both entered the home again. See tools/check-fleet.mjs and README.md. Metro follows road corridors. Flights use helicopters. The physical Wi-Fi and handset audit remains in Phase 5. Next command `4.1 start`.

- **25 December 2026 IST · Phase 3.3 complete** Production build and 29 tests passed. tools/check-fleet.mjs passed for all seven vehicles with two resident Chrome profiles, touch seat acceptance, steering, GPS, view switching, fuel and dismount. FLEET_VISUAL=1 verified paint, lamps and plates. GPS gives a direct bearing. Physical Wi-Fi and handset checks belong to the local release audit.

- **2026-12-25 IST · 3.3 · Active.** Added the Speedboat to Garage pricing, the synchronized vehicle-kind protocol and the resident controller. It calls only onto water, rides at the sea surface, turns/brakes with the shared controls and dismounts into swim mode. Added server coverage for boat purchase, plate, paint, fuel use and repair. `npm test` passed 28/28 and `npm run build` passed. The mobile Chrome check passed touch bounds, jump, swim and no-error checks at render DPR 0.82 using SwiftShader. Same-Wi-Fi integration check passed with two resident profiles and cloud configuration stripped. The resident walkthrough passed all nine stages, including home reload, arcade and car boarding. Remaining before Done: browser-drive all seven resident vehicle types, check each camera/light/steering/fuel flow and shared passenger seats, and exercise the actual host laptop plus phones on one router. Next: `3.3 continue`.

- **2026-12-25 IST · 3.2 · Done.** Audited the existing 741 uniquely placed residential and commercial plots, home types, decoration/nameboards, fixture switches, gardens, guest and roommate invitations, private/friends/invitation/public access, consent and age safeguards, revocation, and saved home starts. Added a persistence/owner-only regression for decorated architecture, colours, furniture layout, access level and working fixtures. `npm test` passed 27/27; `npm run build` passed. Earlier Chrome resident walkthrough evidence covers reserve, claim, reload at home and door exit. Local SQLite saves are unchanged. Next command: `3.3 start`.

- **2026-12-25 IST · 3.1 · Done.** Added face-shape and hair-style choices while preserving the previous 9-bit appearance IDs; profile validation and live peer data now retain the expanded 13-bit appearance. Added Space/touch jump, shoreline swim mode with surface buoyancy and swim animation sync, and Eat/Sleep gestures. The character panel now offers eight clothes, four skin tones, four hair colours, four face shapes, four hair styles and four accessories. `npm test` passed 25/25; `npm run build` passed. Visible Chrome passed appearance persistence, run and jump; mobile emulation passed jump, shoreline entry, buoyancy, touch-control bounds and rendered DPR 0.72 with no page errors. Existing 2.5 evidence covers sitting, boarding and camera modes. Chrome used SwiftShader because `/dev/dri` is not exposed in this environment; physical phones and hardware-accelerated performance remain unverified. Next command: `3.2 start`.

- **2026-12-25 IST · 2.5 · Done.** Completed the district and route audit in Chrome. All 18 destinations passed desktop and touch arrival/movement checks (36 walks); visible controls were within bounds and did not overlap. The sea and Crystal Falls cascade rendered, with no page or WebGL errors. All 52 road drives passed in both directions. Moved the Fair road node clear of Wonder Bay and removed shoreline mound scenery from road corridors. The eight-step resident walkthrough passed, including home reload and moving Sky Wheel camera checks. `npm test` passed 24/24 and `npm run build` passed. Existing PWA-script and physics-chunk warnings remain. Physical phones and low-end performance remain unverified. [District audit](../../Zity%20QA/Audit/Districts/index.html) · [Road evidence](../../Zity%20QA/Roads/index.html) · [Resident walkthrough](../../Browser-check.log). Next command: `3.1 start`.

- **2026-12-25 IST · Road clearance follow-up · Verified.** Moved the Fair road junction 90 m south of Wonder Bay while keeping the district and attraction entry IDs at their existing location. Removed oversized shoreline mound scenery wherever it enters a road-clearance corridor. Increased signal-junction paving to cover wide-road corner gaps. Chrome confirmed the coastal approach and passed all 52 bidirectional road drives. `npm test` passed 24/24 and the production build passed. [Road and junction gallery](../../Zity%20QA/Roads/index.html). Physical devices remain unverified.

- **2026-12-25 IST · Junction and world UI follow-up · Verified.** Replaced the dense crossing pattern at the five-arm Market and four-arm Green Valley junctions with compact roundabouts, separated approach crossings and connected each road to the ring edge. Three-arm junctions retain phased signals and isolated crossings. Chrome inspection confirmed the updated junction views. Full world audit passed all 36 desktop and touch district walks, including visible-control bounds/overlap and WebGL checks. All 52 bidirectional road drives passed; `npm test` passed 24/24 and `npm run build` passed. Existing PWA-script and physics-chunk warnings remain. [Updated junction gallery](../../Zity%20QA/Roads/index.html) · [district UI audit](../../Zity%20QA/Audit/Districts/index.html). Phase 2.5 remains Active for remaining world-wide review; physical devices remain unverified.

- **2026-12-24 IST · 1 · Done.** Rechecked with Node 24.22.0. `npm test` passed 17/17 and `npm run build` succeeded. The [Chrome walkthrough](../../Browser-check.log) recorded eight successful steps. STATUS.md records two browser contexts, registration, purchases, automated transport, reload at home and wheel boarding. Local saves use sparkzz-zity.sqlite. Current scope is 20 plots, fixed transport routes and one ticketed amusement ride.
- **2026-12-24 IST · 2.1 · Ready.** Phase 1 prerequisite verified. No island redesign started.
- **2026-12-24 IST · Phase 1 maintenance.** Addressed all six [original Chrome findings](../../Zity%20QA/index.html). [Retest screenshots and logs](../../Zity%20QA/Retest/index.html) cover all eight design choices, registered villa persistence, shared arrivals and key revocation, the moving Sky Wheel, district entrances and touch emulation. Production build, 17 tests and eight Chrome steps passed. Physical phones still need testing. 2.1 remains Ready.

- **2026-12-24 IST · 2.1 · Done.** [Island atlas and Chrome evidence](../../Zity%20QA/Island/index.html) · [Map](../../Zity%20QA/Island/Map.svg) · [18 arrivals](src/town/island.json) · [Terrain and 25 corridor segments](src/town/island.ts). The 4 × 4 km bounds include sea. X east, Z south, one metre per unit. Minimum arrival separation 522 m. North plateau +88 m. One continuous surface, two lakes, two offshore islands and 310 m Rainbow Bridge. Verified on-foot arrivals, streamed scenery, water boundaries, car crossing, paired sessions and emulated touch travel. Production build, 20 tests and eight resident walkthrough steps passed. Secret Island uses free travel. Individual district design, road engineering and physical device testing remain scheduled.

- **2026-12-24 IST · 2.2 · Done.** Added individual silhouettes, landmarks, arrival plazas and activity guides to the remaining 12 destinations. Chrome verified all 18 destinations on foot in desktop and emulated touch layouts. `npm test` passed 20/20 and `npm run build` passed. Screenshots and walk data are saved in [Arrivals](../../Zity%20QA/Arrivals/index.html).

- **24 December 2026, 22:16 IST · Paused.** 2.1 complete. 2.2 is ready and has not started. Resume with `2.2 start`.

- **24 December 2026 IST · 2.2 · Done.** [Chrome gallery](../../Zity%20QA/Arrivals/index.html) and [walk coordinates](../../Zity%20QA/Arrivals/walks.json) cover all 18 arrivals on foot at 1366 × 768 and 844 × 390 with emulated touch. Fixed oversized landmark meshes and duplicate guide boards. Build, 20 automated tests, 36 arrival walks and the eight-step Chrome walkthrough passed. These are entry checks. Full attraction gameplay, route checks and physical device testing remain in later phases.


- **2026-12-24 IST · 2.3 · Done.** Verified town buildings and interiors, streamed vegetation, terrain, animated tidal water and falls, district silhouettes, moving clouds, dynamic sun/moon lights and shadows, wet reflections, rain and time transitions. Fixed missing `world.sunVector` state used by water reflections and updated it from the live sun direction. Chrome passed desktop clear noon/evening and emulated mobile clear night/storm at 844 × 390; canvas and touch controls remained active, WebGL stayed live and no page errors occurred. `npm test` passed 20/20; `npm run build` passed. Existing warnings remain for the PWA script and large physics chunk. Physical handsets and low-end performance are unverified.


- **2026-12-24 IST · 2.4 · Active.** Built a connected 25-link road network with divided east/highland spines, ramps and raised east flyover, drive-through mountain tunnel, roundabout, signals, road markings, footpaths, protected cycleways, district parking bays and destination signs. Added automated bidirectional graph and 200-point land/roadside checks. Chrome confirmed network meshes are present and rendered with live WebGL; fixed the central signal pole that blocked the forward view. `npm test` passed 21/21; production build passed. User review on 25 Dec: the bridge is not realistic without large support piers and visible entries/exits. Add these before final review. Remaining acceptance: full Chrome vehicle drives in both directions. SwiftShader distance validation was under 1 m after several seconds; repeat on hardware accelerated Chrome and record the route walkthrough before marking Done.


- **2026-12-25 IST · 2.4 handoff saved.** Work to date is recorded: 25 road links, divided highway spines, flyover/underpass, mountain tunnel, roundabout, signals, lane paint, footpaths, cycleways, parking, signs, the central signal-view fix, and 21/21 automated tests plus successful production build. User feedback: road system still does not look built/realistic; the overbridge needs large visible supports and clear entry and exit ramps. Next work is to make that structure read clearly in Chrome, then complete the bidirectional vehicle route checks. Phase 2.4 remains Active.

- **2026-12-25 IST · 2.4 · Done.** Rebuilt the East Flyover with a 12 m deck, paired concrete piers, guardrails, signed approaches and a separate lower road with a roundabout. Opened the tunnel, connected mountain bends to transit and maps, and adjusted landscape touch controls for sign visibility. Production build and 22/22 tests passed. Hardware-accelerated Chrome on AMD Radeon 610M passed 52/52 automated car drives across 25 links and the lower bypass in both directions. Keyboard and touch starts ran in real time. Route checks used accelerated controller and Rapier steps with independent starts per link. Two disposable profiles, no page errors. Physical phones, other vehicles and the full district audit remain unverified. Existing PWA script and chunk size warnings remain. [Road gallery and measurements](../../Zity%20QA/Roads/index.html). Run `npm run build` then `npm run test:roads`.

- **2026-12-25 IST · 2.4 follow-up · Verified.** Moved the Sports City and Electro Island road stops clear of the stadium and tower while retaining their district IDs. Added a curved, on-land approach from Rainbow Bridge around the Electro Tower. Confirmed the sea and Crystal Falls cascade are present in the rendered scene. Chrome passed 52/52 route drives in both directions, the bypass, and 36 desktop/touch district walks; no page errors. `npm test` passed 22/22 and `npm run build` passed. Checks used the available llvmpipe renderer; physical devices remain unverified. [Road evidence](../../Zity%20QA/Roads/index.html) · [district audit](../../Zity%20QA/Audit/Districts/index.html).

- **2026-12-25 IST · Junction repair · Verified.** Added shared paved aprons, approach stop bars, full-width zebra crossings, and signal placement to all nine multi-road junctions. Signals for crossing road axes now run separate green/amber/red phases. Made the underpass approach follow the road’s actual curve around its traffic island, and aligned the drive check with the rendered geometry. Chrome passed 52/52 bidirectional road drives. `npm test` passed 24/24 and the production build passed. District IDs and saved-home data were not changed. [Junction screenshots and road results](../../Zity%20QA/Roads/index.html). Physical devices and the wider Phase 2.5 audit remain open.

- **25 December 2026 IST · Visitor release.** Published the visitor release at https://town.electrosparkzz.in/ through GitHub Pages, commit 46fcb04, run 51751739225. Two Chrome profiles on a private test channel saw one peer each via electrosparkzz Realtime and touch travel reached Sunset Beach. The first live browser run closed early. The lower-resolution repeat passed. Resident API, migration of local saves and full Phase 6 release remain open. Local development continues at 4.4.

### 25 December 2026 IST · Resident deployment
The owner requested early public hosting. GitHub Pages main a707a6e, run 51755999421 serves https://town.electrosparkzz.in/ with the Render free Singapore service sparkzz-zity (phase-4 backend 8034fdc) and the existing electrosparkzz Supabase project. Migrated one local resident and verified the encrypted snapshot against the source. Authentication uses town usernames and server-side password hashes. Supabase stores the encrypted state and private media. Keep one writer. Preserve the private town.env storage key and the pre-migration SQLite backup outside Git. Do not rerun the initial import. For recovery, stop writes, back up the current row and media, verify the matching key and revision on an isolated copy, and restart a single service only after reconciliation. A visitor-only fallback is available from commit 46fcb04.
Production build and 35 tests passed. Live Chrome desktop and touch saw Visitor, Register and Sign in, mutually visible avatars and touch travel to Sunset Beach. Render rejected invalid credentials and signed out a guest. Chrome registration, 5,000 coins, reload, logout and repeat login used the published UI and isolated storage. Sealed restart was tested with a simulated Supabase endpoint. No production test resident created.
The free service shares workspace hours and may sleep. Outstanding work includes rotating the previously exposed legacy Supabase service role credential after checking other consumers, backup automation, production restore and load checks, Instagram setup and remaining gameplay phases. Next command `4.4 start`.

### 25 December 2026 IST · Resident activation preview
Local changes only. Visitor and Resident are the two tabs. Existing residents sign in. To approve a new resident manually, verify the sender follows the town account, run `node tools/approve-follower.mjs --verified` from web/world and privately send the one-use 24-hour link to that sender. The previous production build still permits open registration. Do not issue links before deploying the new backend. Confirm the dedicated Instagram handle before publishing. The proposed handle is @sparkzzzity. Automatic checks require Meta credentials and webhook setup. The build, 35 tests and isolated Chrome activation passed with the initial handle. No public changes made.

### 25 December 2026 IST · Direct resident access live
Supersedes the Instagram activation preview. Commit 2093c6a is live on GitHub Pages (51762396304) and Render. Visitor enters freely. Resident offers username sign-in and Create free account without Instagram. The invitation changes were archived privately for later. No Instagram action needed. Build and 35 tests passed. After rebuilding, isolated Chrome touch signup and separate desktop sign-in restored the same account with 5,000 coins. Render briefly returned 502 during deployment, then health and state returned 200. Two public Chrome checks verified both modes, registration fields, invalid login rejection and visitor entry. No production test accounts created. Next gameplay command `4.4 start`.

### 25 December 2026 IST · Friends and nearby voice live
GitHub Pages run 51767880495 and Render deployed 465e973. Select the player count to open Nearby (50 m), Friends, Requests or Town. Nearby voice requires both microphones within 14 m. Residents can send, cancel, decline and accept requests, send private messages, meet friends and accept or end private calls. Visitors have nearby voice only among these communication features.
Production build and 37 tests passed. Public desktop and landscape touch Chrome verified nearby visitors, microphone off at entry and resident actions unavailable to visitors. Isolated two-profile Chrome verified requests, Malayalam messaging, nearby connection, private WebRTC audio packets in both directions and both mics off after ending. Concurrent test runs were interrupted. Separate repeats passed at reduced frame rate using simulated microphones. Real handsets and cross-network audio remain unverified. Test commands are npm test, npm run build and node tools/check-friends.mjs. Next gameplay command `4.4 start`.

### 25 December 2026 IST · Single phone launcher live
GitHub Pages run 51771245141 and Render are live at 4789618. Open Phone or press P. Home, Town and Games each have 12 shortcuts. Explore, Friends, Messages and Settings stay in the dock. The separate Play, Zity and menu buttons were removed. Quick mute stays visible when the mic is on. Secret Island is in Games or Explore.
The build and 37 tests passed. CHECK_ALL=1 node tools/check-phone.mjs opened 34 screens with a disposable resident. A separate touch run tested swiping and the six direct shortcuts. Public desktop and landscape touch visitor profiles passed search, game controls, ride listings, settings, ferry selection and Secret Island travel. Screenshots saved in Zity QA/Phone. Physical devices remain untested. Next gameplay command `4.4 start`.


### 25 December 2026 · Voice repair d77b341

The production build and 39 tests passed. Two disposable residents in isolated Chrome profiles on desktop and touch received nonzero test audio at the output analyser in both directions for nearby chat and private calls. Both mics shut off at call end. Repeated with WebRTC disabled to exercise the town relay. Reproduce with `node tools/check-friends.mjs` then `FORCE_RELAY=1 node tools/check-friends.mjs` after a local build. The optional fallback carries live audio through the town server without recording it. Physical speakers and microphones remain unverified.
GitHub Pages run 51773851870 and Render deployed d77b341. Live touch Chrome loaded the capture worklet, authenticated a visitor WebSocket with no recipients and opened Nearby controls. No live audio transmitted.


### 25 December 2026 · Rider placement and controls fbc43f6

Checked seat alignment, new bent-knee poses, front and rear ticket map, view controls and button spacing. Build and all 39 tests passed. Local disposable Chrome runs boarded seven vehicle types and ran 17 accelerated tours with camera switching, photo capture and return to the park. Screens checked at 667×375 and 844×390 with touch and on desktop. Two profiles checked bike passenger placement and separate moving Sky Wheel seats. Run `node tools/check-seating.mjs` after a local build to check shared seating. Occupants are hidden inside opaque cars, buses and helicopters. UI work is a production fix outside numbered tasks.
GitHub Pages run 51776235956 and Render deployed fbc43f6. Live visitor touch Chrome passed bike boarding, camera switching, exit and ticket screen checks. The complete local two-profile seating regression passed.


### 25 December 2026 · Mobile display c1b9c76

Removed forced landscape and portrait blocking. Adjusted camera field of view, touchscreen targets, boarding visibility, compact HUD, in-game phone and keyboard-aware chat. Local production build and 39 tests passed. Visitor and disposable resident touch runs covered entry, phone, chat without sending, tickets, bike boarding, driving controls, exit and rotation. Checked the launcher at 320×568, 360×740, 390×844, 568×320, 667×375 and 844×390 in Chrome touch emulation. The phone regression opened 34 resident screens and tested visitor touch shortcuts. Reproduce with `node tools/check-portrait.mjs`, `RESIDENT=1 node tools/check-portrait.mjs` and `CHECK_ALL=1 node tools/check-phone.mjs`. Physical devices and native keyboards remain unverified.
GitHub Pages run 51777584009 and Render deployed c1b9c76. The public visitor test passed with chat, ride selection, vehicle controls, screen rotation and app layout checks.

### 25 December 2026 IST · Phase 4.4 · Jobs 2fdb7b7

Phone → Town → Jobs has 11 three-step shifts across eight categories and a separate resident contract board. Free travel and equipment allow work with an empty account. The server checks recent reported outdoor position, step and task response. Solo work pays 12–20 coins with a promotion every three completed shifts up to Master. Farming and fishing provide items for sale. Solo transport uses dispatch and parking puzzles. Actual passenger requests remain in Taxi.

Production build and 41 tests passed. HTTP tests completed every role, rejected off-site, incorrect and replayed steps, and checked promotion limits. Additional tests covered SQLite restart, cancellation and escrow. Chrome touch started at zero coins with an empty inventory, earned 12 for farming and sold a mango for 4. A second desktop profile accepted a Builder contract and received 5 coins. Fishing, timing, camera output and promotion passed in the same run. Reproduce with `npm test`, `npm run build`, `node tools/check-jobs.mjs`. Screenshots are in Jobs review. Resident tests used disposable local data and touch emulation. Next command `4.5 start`.
GitHub Pages run 51779257083 and Render both deployed 2fdb7b7. The health endpoint returned ready and public Chrome touch verified the new build and the Jobs sign-in prompt for visitors.

### 25 December 2026 IST · Phase 4.5 · Entertainment 066ae7d

Phone → Games includes bowling, billiards, climbing and camping as solo mini-games. Added quick access to swimming, the home garden and an original 12-second silent short in Spark Cinema. Corrected the Wonder Bay minimap offset and separated the hunt and time trial session records. Swimming stays active in water and resets on travel.

Production build and 44 automated tests passed. Chrome touch emulation completed cricket, football, volleyball, fishing with a catch, Circuit puzzle, all four new arcade games and a three-location photo walk. Both 12-crystal trails completed on foot with movement input. Swam out at Sunset Beach and returned, then harvested three mangoes after a two-minute grow cycle. The cinema reached Replay. A separate desktop visitor saw the resident score and bowled a strike without changing the scoreboard. Isolated test data reset the reward cooldown between arcade games. Physical devices and public resident transactions were not tested. Racing here is a solo time trial.

Reproduce with `npm run build`, `npm test`, `ONLY=world node tools/check-games.mjs`, `ONLY=arcade node tools/check-games.mjs` and `CHECK_ALL=1 node tools/check-phone.mjs`. Phone checks passed for 41 resident screens and visitor touch shortcuts. Screenshots are in Games review. Next command `4.6 start`.
GitHub Pages run 51780451876 and Render both deployed 066ae7d. Health returned ready. Public Chrome touch verified a bowling strike and full cinema playback as a visitor.

### 25 December 2026 IST · Phase 4.6 · Economy 96b8199

Spark Bank supports confirmed transfers of 1–10,000 whole Spark Coins between mutual friends. New ledger entries record the resulting balance. Transfers share a receipt ID. The Bank displays the latest 100 entries and held job funds. The shop shows on-hand and listed inventory, sales, rent, supplies, payroll and earlier costs. The stall uses the resident wallet. Town buybacks are capped at the ingredient price to stop profitable purchase and immediate resale loops. Player listings retain independent prices. Residents can collect prepayments hidden by a block. One grant of 5,000 per account, game and career rewards, and game-only currency remain in effect.

New clients tag economy requests and retry one network failure with the same ID. The durable commit queue checks 128 recent receipts per resident and rejects older tagged requests using the revision. Transfers require a key. Older clients without IDs for other transactions should reload. No manual migration or changes to existing balances. Legacy ledger entries retain their existing fields.

Production build and 49 tests passed. Checks included single grant on sign-in, simultaneous transfers, restart replay, receipt eviction, stale job acceptance, overdraft rollback, two buyers competing for one item, blocked delivery, inventory conservation, payroll and reward cooldowns. Two local Chrome profiles tested cancellation, recipient history, a lost transfer response after commit, one successful debit on retry, ledger filtering, supply costs and selling. Reproduce with `npm test`, `npm run build` and `node tools/check-bank.mjs`. Screenshots are in Bank review. Test transactions used local disposable accounts and touch emulation. Next command `5.1 start`.
GitHub Pages run 51781361206 and Render deployed 96b8199. Live health returned ready. Public Chrome touch verified server receipt support, the new Bank bundle and the visitor sign-in prompt. Local two-profile hiring, selling and career progression passed again.

### 25 December 2026 IST · Phase 5.1 · Online multiplayer 58a2069

Owner excluded Wi-Fi and LAN multiplayer. This supersedes older Wi-Fi audit notes. No local network feature or router test was added. The shared server sends nearby avatars within 50 m. Farther players receive presence without position unless a friend shares their in-game location or an accepted passenger needs their driver's position. Friend sharing is one-way, lasts up to five minutes and ends on stop, block, private home entry or disconnect. Meet up goes to Zity Central. Private club hosts can offer a public destination for ten minutes. Members choose whether to travel. Home access is checked again on reconnect.

Build and 53 tests passed. Local Chrome touch and desktop residents verified movement, friendship, distant presence, one-way sharing and stop, voluntary club travel to Sunset Beach, public gathering RSVP, reload, rejoining and disconnect cleanup. SQLite restart retained the claimed home, key and private club. Separate Chrome regression verified direct messages and two-way nearby and private audio with simulated microphones. Reproduce with `npm run build`, `npm test`, `node tools/check-shared.mjs` and `node tools/check-friends.mjs`. Screenshots in Shared world review. No physical handset or large-crowd test. Next command `5.2 start`.
GitHub Pages run 51782427345 and Render deployed 58a2069. Two live Chrome visitors saw one another, lost distant visibility at Sunset Beach, reunited at Zity Central and verified disconnect cleanup.

### 25 December 2026 IST · Phase 5.2 · Phone audit 082ad48

Phone → Town now includes Passport and Delivery. Passport tracks all 18 districts, including Secret Island. Visitor stamps stay in the browser. Resident stamps require a recent outdoor location within 60 m and pay 10 coins once per district. The property map uses the same stamp history. Food orders use resident listings or the town kitchen with one outstanding order, server pricing and a 15-second collection delay. Food is added to Market stock. Home returns to the first tab, Back retains the previous tab, and old notices clear on return to the launcher. Independent town databases now have separate rate counters.

Local evidence from disposable Chrome profiles and test data

- Bank, shopping and businesses. Transfer confirmation, cancellation, replay, account history, rent, stock supply, listing, sale, delivery and rating passed.
- Maps, housing, garage, tickets and rides. Travel to Secret Island, plot reservation and claim, vehicle purchase and plate, bike passenger seating and two seats on the moving Sky Wheel passed.
- Camera, feed and safety. Captured and published a postcard to the isolated feed, verified it from another profile, muted, unmuted, reported locally, blocked and unblocked.
- Friends, messages, voice, jobs and events. Friend requests, Malayalam DM, simulated two-way nearby and private audio, zero-balance shift, hiring, promotion, club travel, public gathering RSVP, rejoin and disconnect passed. The first shared browser run lost its page during a rebuild. A separate repeat passed.
- Passport and food. All 18 district rewards, off-site rejection, duplicate prevention, town kitchen menu, private collection and one-time fulfilment verified. Touch and desktop checks included two district stamps, timed sandwich collection, another resident ordering it and seller dispatch.
- Reproduce with npm test, npm run build, CHECK_ALL=1 node tools/check-phone.mjs and node tools/check-{apps,bank,friends,jobs,shared,seating}.mjs individually. Physical handsets, real microphones and live resident payments were outside these checks.

Production build, 55 tests and 43 resident app screens passed. Screenshots are in Phone audit. Next command `5.3 start`.
GitHub Pages run 51783874588 and Render deployed 082ad48. Render health ready. Public touch Chrome verified a visitor stamp, Delivery access restrictions, Home and Camera.

### 25 December 2026 IST · Phase 5.3 done

Phone → Events supports immediate and scheduled public events, friend invitations in IST, RSVP and withdrawal, spaced arrivals, vehicle exhibition and market shortcuts, one-hour cricket and football best-score tournaments and a 15-minute fireworks opening for Fireworks, New Year, Vishu and Music festival. Club funding stops at 250 coins. Local work only per web/AGENTS.md. Public site remains on 5.2.

Build and all 59 automated tests passed. Two disposable Chrome profiles verified the shared flow with touch emulation and desktop. Both final Chrome runs received SIGTERM after the last assertion during cleanup. Physical phones and production were outside the check. Tournaments use existing arcade scores, with no new anti-cheat or cash prizes. Next command `5.4 start`.

Evidence from npm test, npm run build and node tools/check-shared.mjs

- Tests cover friend-only message delivery, blocked residents, expired events, withdrawal, host cancellation, both sports, time boundaries, non-participant scores, project thresholds and excess payments.
- Chrome verified club projects, party invitation and withdrawal, opening Market and Garage from event cards, playing five rounds of cricket, the other player's standings, synced New Year display and cancellation, scheduled gathering after reload and disconnect. Earlier checks exposed repeated form submission issues and overlapping viewers. Controlled Start now, separate arrivals and a camera-aware assertion passed on repeat. The reload test keeps a separate scheduled gathering to avoid reusing a cancelled event.
- Both final Chrome runs reached the last assertion and logged disconnect passed. The shell exited with SIGTERM (143) during teardown both times. Clean browser teardown remains unverified. Screenshots in Community audit. Existing PWA and bundle-size build warnings remain.

### 25 December 2026 IST · Phase 5.4 done · ec89f87

Phone → My ID → My titles shows permanent awards. One chosen title appears in Friends. Explorer requires six districts, Coin Collector requires a 10,000-coin balance and Zity Legend requires all 18 districts plus eight gameplay titles. Founding status is optional for Legend. No extra coin grants. Older saves use retained evidence. Prior cooking cannot be inferred from inventory alone, so prepare Juice or Chaya again to unlock Chef.

Production build and 62 tests passed. Two disposable local Chrome profiles verified the touch picker and desktop Friends display. Physical phones were outside the check. Local only per web/AGENTS.md. Public site remains on 5.2. Next command `5.5 start`.

- npm test covers founders 1,000 and 1,001, non-founder Legend, all eight gameplay awards, denied locked selection, passive seller income, duplicate and replay protection, legacy restoration, private collection, database restart and re-login.
- npm run build passed with existing PWA and chunk size warnings. node tools/check-apps.mjs exercised housing, commerce, repeat cooking, feature and unfeature across two residents. See Title audit for screenshots.

### 25 December 2026 IST · Phase 5.5 done · 8d036e6

All five local development phases complete. Spark Bank moved off the southbound central road. 83 plots shifted within their localities to clear roads and shops. All 741 IDs, plot numbers, localities and shop flags are unchanged. A dismounted boat now clears its occupied state so passengers can leave and accept another ride.

Build, 63 tests, 52 directional drives, 36 arrival walks, 17 attractions, seven shared vehicle types, six transport modes, 17 service counters and eight home styles passed. Chrome checked mobile controls, avatar movement, home reload, solo visits, commerce, multiplayer, disconnect and camera switching. See Release55/README.md for evidence, commands, performance and limits.

Testing used local servers, disposable profiles, accelerated route and ride checks, and Chrome touch emulation. Physical phones, large crowds and production load remain unverified. Local only. Public deployment stays at 5.2. Next command `6.1 start` for backup, rollback and migration rehearsal.

[Release report](../../Release55/README.md) · [District views](../../Zity%20QA/Audit/Districts/index.html) · [Road measurements](../../Zity%20QA/Roads/drives.json)

A failed central-to-Palm drive led to the bank relocation. Early concurrent Chrome checks hit memory pressure. Sequential runs, corrected seat coordinates and respecting the existing request cooldowns isolated the stale boat state. The final vehicle run checked driver and passenger movement, three camera modes, dismount and cleared rides. The 4× CPU slowdown sample showed the HUD after 3.52 s at Fast quality and about 60 animation frames per second while standing in Central. Existing bundle size and PWA warnings remain.

### 25 December 2026 IST · Road network upgrade done · 5db86bf

Six new flyovers and lower crossings, eight controlled highways, 16 parallel service roads and 16 signed merge locations. Added two mountain bends, guardrails, junction aprons, lane arrows, corrected signal orientation, left-lane transit and roundabout paths. Phone → Explore → Island map shows the merges. GPS follows controlled sections and retains straight-line distance. Ordinary city streets remain open.

Production build and 68 tests passed. Chrome completed 52 main drives and 44 service and crossing drives. All 16 side-entry attempts stopped. Seven trips across six transport modes arrived. Resident touch controls, map markers and rotation passed. See RoadUpgrade/README.md and RoadUpgrade/Access/index.html for local evidence. Accelerated driving and Chrome touch emulation only. Physical phones and production traffic untested.

Local only. Public deployment unchanged. Next command `6.1 start` for backup, rollback and migration rehearsal.

### 25 December 2026 IST · Road and junction improvements done · 01db0aa

Moved the Market Row roundabout 16 m south to clear shopfronts. A curved west approach and a later bend from Central preserve plot clearance. Road edges and physical rails taper into roundabouts. Added destination gantries, striped splits, median lamps, stop bars ahead of crossings, yellow boxes and clockwise arrows. Moved bus shelters off approaches, cleared boulevard palms and lamps, and extended the GPS arrow to curves and junctions. Distance still measures straight to the destination.

Production build and all 70 tests passed. Local Chrome passed 52 main drives, 44 service and underpass drives, 16 barrier checks and six continuous turns. Retested the revised Central to Market boulevard both ways plus the turns in Chrome touch emulation. An initial touch press checks acceleration. Automated steering uses accelerated physics. See RoadUpgrade/Access/index.html and RoadUpgrade/Turns/index.html. Physical phones untested. Local only. Next command `6.1 start`.

### 25 December 2026 IST · Phase 6.1 done · eb3af09

Verified Phase 5.5 and road checks. The existing electrosparkzz Supabase PostgreSQL row and private es-media bucket passed policy checks. A temporary PostgreSQL copy matched and rolled back. Captured revision 34 outside Git under ~/.config/sparkzz-zity/backups. Isolated save, restart and reconciliation matched five accounts, 24,784 coins and nine vehicles. No claimed homes, businesses or photos in the source. Tested owned homes, media permissions and recovery on fixtures.

Hosted Supabase Auth rehearsal used disposable identities and isolated game data. Chrome resident sign-in, reload, sign-out and separate visitor isolation passed. Removed test identities and verified live revision 34 and unchanged Auth user count. Production build and 72 tests passed. See Phase61 logs and web/world/RECOVERY.md for evidence, backup and rollback.

No deployment or live identity conversion. TOWN_AUTH=supabase remains disabled until cutover. Verified legacy password required for each conversion. Keep one compatible writer, arrange separate off-machine archive and seal custody, coordinate legacy key rotation and plan managed Auth recovery. Next command `6.2 start`. Instagram remains deferred by owner request.

### 25 December 2026 IST · Phase 6.2 done for agreed scope · 491f15c

Phase 6.1 recovery rechecked. Added the server-authorized Safety review desk, report status, private decisions, 24-hour restrictions, session revocation and reinstatement. Retained the single-writer live relay with revision notifications, capacity handling and a private solo location path. Instagram HOME remains deferred by owner request.

Production build and 76 tests passed. Separate Chrome profiles verified live review on a touch layout and resident isolation. The local 64-session test delivered all 82,656 expected position updates. The 65th connection retried after a slot opened. Final 95th percentile movement batch was 117 ms. This is a loopback result, not a production load guarantee. Evidence in Phase62 and web/world/RECOVERY.md.

Enabled the operator's systemd user timer for 03:15 IST with missed-run catch-up and 14 verified automatic copies. Rehearsed the scheduled encrypted archive at revision 34. Machine and network availability required. No off-machine copy or production app deployment. No live admin ID was assumed. Configure verified TOWN_ADMIN_IDS on the server before enabling review at launch. Next command `6.3 start`.

### 25 December 2026 IST · Phase 6.3 done · 33d25b7

Live at https://town.electrosparkzz.in/ on GitHub Pages and Render. Supabase Auth enabled for new accounts and at the next successful password sign-in for existing residents. Verified admin allowlist for ES-000002 only. Instagram permanently dropped, superseding earlier plans. Visitor and Resident remain the two entry choices.

Production build and 75 tests passed. Public Chrome verified HTTPS, PWA icons, 6.3 worker, offline fallback, guest isolation, resident forms, visitor entry and touch controls including roads, rides, boarding, driving and rotation. Separate Chrome sessions verified hosted Auth, reload, sign-out, coins and home retention using isolated game data. Temporary identity removed. No real resident login attempted.

Both encrypted rehearsals restored revision 34 with five accounts, 24,784 coins and nine vehicles. See Phase63/README.md for release checks, costs, recovery and remaining operational follow-ups. Render free compute confirmed. Shared Supabase billing tier unverified. No paid changes. Next command none. All numbered phases complete.

### 25 December 2026 IST · 7.1 done locally · a0023c9

Verified Phase 6.3 release and backend health before work. Updated light and sky colours, single-map day and night shadows, glow for selected window and trim colours, terrain, asphalt and paving detail. Corrected crossing widths, paint lighting and local and remote walking avatar clearance. Production remains 33d25b7.

Build and 75 tests passed. Chrome checked Zity Central at 15:30 and 21:00 on Pretty and at 18:00 and 12:00 in rain on Fast with touch emulation. Two isolated residents verified crossing clearance in both directions. See Phase71/index.html for a slider comparison and Phase71 logs for checks. Visitor outfits vary. Physical phone performance and district-by-district screenshots were outside this pass. Next proposed command `7.2 start`.

### 25 December 2026 IST · 7.2 done locally · 114db57

Verified 7.1 commit and build evidence. Updated wind-driven surf, sunset reflections, animated foam, pool ripples, waterfall spray and mist. Rain follows the camera at height, wet asphalt reflects the environment, and fog fades the ocean into the sky. Lightning respects reduced motion. Thunder uses delayed Web Audio synthesis.

Production build and 75 tests passed. Five separate Chrome sessions checked Sunset Beach, Crystal Falls, rain at 88 m, a Zity Central thunderstorm and coastal fog. The final run passed shader, animation, WebGL and reduced-motion checks after correcting a reserved GLSL identifier. Separate audio test verified a delayed source. Comparison viewer in Phase72/index.html and evidence in Phase72. Fast mode used touch emulation. Physical device performance and speaker output remain unverified. Reflections approximate the sky and water features. Public deployment stays at 6.3. Next proposed command `7.3 start`.

### 25 December 2026 IST · 7.3 done locally · fe1d306

Verified 7.2 build and Chrome evidence. Added paired overhead and roadside signals with a one-second all-red interval, improved crossing and stop markings, streetlights using the four-light pool, deck markers, illuminated underpasses and a signed, ribbed Misty Hills tunnel. Covered road checks distinguish upper decks from sheltered lanes.

Production build and 78 tests passed. Chrome keyboard and emulated touch starts passed, followed by eight accelerated physics drives across Central, Misty Hills, East Flyover and the Airport underpass in both directions. Ten driving views checked for lighting, lens count and WebGL health. Compare Phase73/index.html and see Phase73/final.log and after/drives.json. No physical phone test or public deployment. Next proposed command `7.4 start`.

### 25 December 2026 22:47 IST · 7.4 Active

Verified 7.3 driving evidence and reran 78 tests and build. Working on styles and gestures.

### 25 December 2026 22:49 IST · 7.4 Done

Build, 78 tests and Chrome desktop and touch resident saves passed with looks 30721 and 22529. Added accents, blinking, smiles and animated gait. Evidence in Phase7/styles3.

### 25 December 2026 22:49 IST · 7.5 Active

Testing vehicle improvements against 7.4.

### 25 December 2026 22:52 IST · 7.5 Done

78 tests and build passed. Chrome checked mirror pixels, view cycling and dismount on desktop and touch. Steering indicator moved after screenshot review. Recheck with final build.

### 25 December 2026 22:52 IST · 7.6 Active

Improving active island map, GPS and mobile presentation. Final browser checks and release pending.

### 25 December 2026 22:54 IST · 7.6 Done

2cea8c4 built. 78 tests, eight drives, visitor portrait and rotation checks and two Chrome camera and GPS checks passed. Physical device untested. Deploying Phase 7.
## 25 December 2026 IST · Phase 7 complete and live · 2cea8c4

GitHub Pages run 51821680117 and Render dep-dcnadmh42hec73bvnrgg deployed the same commit at https://town.electrosparkzz.in/. Backend ready. No database migration. Release includes 7.1–7.3 lighting, weather, water and roads plus 7.4 styles and expressions, 7.5 seat camera and steering, 7.6 GPS and minimap.

Local build and 78 tests passed. Two disposable residents saved new styles. Visitor and resident mobile checks passed, along with eight accelerated drives. See Phase7/build76, test76, styles3, mobile, resident-mobile, drives and cockpit76.

Public Chrome checked the 7.6 PWA, HTTPS, offline fallback, visitor entry, resident forms, vehicle boarding, GPS, live rear camera, view changes and dismount. See Phase7/pages.log, public-camera.log and live-seat images. Touch was emulated. No production resident credentials were used. No next numbered step.
## 26 December 2026 IST · Performance hotfix 7.6.1 live · c4e8b74

GitHub Pages run 51896542409 deployed the browser update at https://town.electrosparkzz.in/. Render remains at 2cea8c4. No database changes. Palm Heights now builds scenery only for its 10 local plots instead of 740 island-wide. Nearby geometry filtering, automatic resolution, shadow pacing and kinematic stepping reduce work on slow frames.

Chrome reproduced an 85-second timeout on Palm Heights before the fix. All 36 desktop and emulated touch walks and 8 drives passed after the fix. The empty town sign test verified 21 signs. Public visitor verified 19 signs and walked from Palm Heights. HTTPS, sign-in forms, visitor, PWA and offline checks passed. Build and 81 automated tests passed. See Performance/districts.log, drive-final.log, pages.log, tests.log and sign-test.log.

Short Zity Central moving sample on Radeon 610M, comparing moving-before.log with final-profile.log. Desktop triangles 403206 to 134260, p95 frame time 33 to 21 ms, mean FPS 59.9 to 55.8. Emulated touch p95 23 to 20 ms, mean FPS 59.1 to 56.1. Auto lowered desktop resolution. No physical device or crowded-server benchmark. No phase 8 commitment.

## 26 December 2026 IST · Fast graphics 7.6.2 live · 5716ae7

GitHub Pages 51897367410. Chrome on the public site switched Auto to Fast, verified the saved preference and a 1220 × 750 buffer in a 1220 × 750 window. Palm Heights walk, visitor, resident forms and offline fallback passed. No backend changes.

Fast now adjusts resolution under sustained load, targeting 44 FPS before downshifting and ignoring startup. Low-tier Auto also starts sharper with a higher pixel limit. Build and 82 tests passed. In short local Radeon 610M runs at Zity Central, Fast at 1280 × 720 went from 808 × 454 to 1280 × 720 at 60.1 FPS. Emulated phone at 844 × 390 went from 532 × 246 to 1055 × 487 at 59.9 FPS. No physical phone test. See Sharp/index.html and Sharp/pages.log.

## 26 December 2026 10:08 IST · Phase 8

7.6.2 verified, 82 tests passed. 64 concurrent local connections, 120 ms p95 batches. Android hardware unavailable. Work on 8.1–8.10 requested.

## 27 December 2026 IST · Phase 8 local integration · ff90ec1

Branch `town/phase8-combined` merges the local Phase 8 checkpoint cf5aaa6 with GitHub main e469543. Retained the Phase 8 service worker cache version, local entry and route checks, and both sets of current instructions. No push, deployment or production data changes.

Build and all 96 tests passed. Chrome verified desktop and touch cart, fireworks schedule, timed postcards and album. The first browser run started before the build finished and timed out. Both post-build runs passed. Community and island checks passed with synthetic microphone input, simulated thermal events, nearby and approved distant visits and the three coastal islands. Two disposable profiles passed delivery, feed, housing, garage, business, titles and safety checks. Logs in Phase8/combined. Physical Android and full Phase 8 acceptance remain open. Next command `Complete Phase 8`.

## 27 December 2026 IST · Kerala additions · 900308d

On town/phase8-combined, open Phone → Town → Kerala. Added Thanal Chaya, simulated coin payments, Kuttu and Veyil’s local rescue, bicycle delivery, a Kochi-inspired elevated Central–Market metro, selectable weather source, standing water and vehicle drag, apartment details, café tables, airport upgrades, carnival lanterns, traditional outfits, hair and beard controls, and Ember Peak with a mapped spiral road. The hero quest is session-local. Existing outfits retain their IDs. Deploy server support for 20-bit character codes before a public client update.

Production build and 100 tests passed. Chrome verified cancellation and one 12-coin purchase, rescue, shared clothing in a second profile, the 8-coin elevated ride, monsoon water, locations and apartment entry. The combined run passed before final road and rider adjustments. After interruptions to long browser sessions the final checks ran in sections. Touch emulation verified rider arrival and collection. Two accelerated steering and physics drives completed the 46 m climb and descent with less than 0.28 m maximum drift. One weather request fell back to seasonal conditions. Live Kochi and Kasaragod retrieval succeeded on subsequent checks. See Phase8/kerala/index.html and logs.

Packed normals and colours, baked tunnel light falloff, grouped signals for frustum culling and generated single-sided window panels. Short desktop llvmpipe samples at 870 × 489 went from 138421 to 129781 triangles, 130 to 144 calls, 15 to 14.4 FPS and 82 to 87 ms p95. Emulated touch after 21.1 FPS. No confirmed FPS gain, physical Android test, push or deployment. Phase 8 remains active. Next command `Complete Phase 8`.

### 27 December 2026 IST · Wildlife · 3d79946

Phone → Town → Wildlife takes visitors and residents to five stops with 35 animals across 15 species including Kuttu. Local reactions include feeding, petting, watching and day/night activity. Treats are free and reactions stay on the current client. No server or save changes.

Build and 103 tests passed. Chrome desktop checked all five stops, movement, feeding, watching and habitat unloading. Night touch emulation covered the pasture, forest and garden, including resting cows and owl flight. The pasture went from 51 to 10 habitat draw calls in the daylight sample after batching animated parts. No FPS claim or physical Android verification. See Phase8/wildlife/index.html and logs. Local only, no push or deployment. Phase 8 remains active. Next command `Complete Phase 8`.

### 27 December 2026 IST · Phase 8 release and Phase 9 checks

Phase 8 released on Render and Pages at 6b7c134. GitHub Pages run 52055127547 succeeded. The domain, health endpoint and physics module passed. Run 52055399504 published metadata at 372d6ee and all six public files matched the local files. The 64-client loopback check recovered a freed slot and recorded 128 ms p95 when run alone. Two-profile apps, community, cart, camera, fireworks and album checks passed. Chrome used a synthetic microphone. Physical Android remains unverified.

Phase 9 adds Zity Life, two more rides, eight vehicles and eight paid shifts. The first backend-only revision lacked matching browser types and failed to build on Render. The combined revision 3f47f62 passed and went live on Render. 108 tests, two-profile family acceptance, silent video decoding, adoption, practice trading, lodging, zoo and stage visits, eight driving checks and accelerated tours for both new rides passed locally. Evidence is in Phase9.

### 27 December 2026 IST · Phase 9 live · 25f2b6e

GitHub Pages run 52058020461 published the combined town to https://town.electrosparkzz.in/. Render is live at 3f47f62 with identical server code and catalog. Its automatic deploy branch remains phase-4. Check the deployed revision separately on future main releases. The public health endpoint and physics binary passed. Book, Glazy, HERAI, Triply, robots.txt and sitemap.xml matched the local files byte for byte.

Phone → Town → Zity Life opens Explore, Pets, Family, Home, Trade, Fleet and Stage. Both desktop and touch-emulated Chrome visitors opened Zity Life, visited the zoo and Neon Live, and opened Fleet on the public domain. The orchard tree was moved clear of the elephant enclosure. The release build and all 108 tests passed. On the disposable server, four home upgrades, home entry, diving and resurfacing passed. Separate profiles confirmed family invitations. The ticket and fleet checks used accelerated ride time and simulated driving controls respectively. See Phase9/index.html and logs.

Companion rendering, safari stamps and wildlife reactions are local. Adoption, care, family, renovations and trading use the resident account. Trading is a separate simulation. Video clips are silent local downloads. Emergency jobs are playable shifts. Traffic is ambient, and the plane uses assisted takeoff and landing. Physical Android testing remains open. Next command `Verify on Android` with a device available.

### 27 December 2026 IST · Roaming wildlife 9.1 · d7d6165

The production build and 111 tests passed. Desktop Chrome checked the five guide stops and found deer, cows, a cat and a hen in a distant field. Nighttime touch emulation found deer, owls, parrots and a cow there. See Phase9/roaming for logs and screenshots. Movement, reactions and the nearby guide run locally. The five safari stops retain core sightings. Physical Android performance remains unverified. Next command `Verify on Android`.

### 27 December 2026 IST · Phase 10 complete locally · c37751e

Five lines connect 17 stations using scheduled shuttles, walkable platforms and automatic transfers. The production build and all 116 tests passed. Separate desktop and touch-emulated Chrome profiles shared the Central to Palm Heights departure in seats 1 and 2. A separate run saw an unbooked train open its doors, transferred at Palm Heights and reached Green Valley for 8 coins total. The elevated Kochi cab check earned 35 coins after dispatch and braking. See Phase10/index.html and the test logs.

Phone → Town → Metro. The server handles fares, seat reservations and driver timing. Train speed is automatic. Platforms load on demand and connected stops use automatic transfers. Spoken announcements depend on browser voices and were not audio-tested. Physical Android checks remain open. Next command `Verify on Android`.

Local build only. The public site remains at 2de4679. Release the matching server before the web client. The Render branch is phase-4 and needs a separate deployment check.

### 27 December 2026 IST · Station boarding and transit design · 79fbb05

Local 10.1 build. Phone → Town → Metro saves the origin and itinerary. Enter the station near the marked gate, then board on the booked platform during the door window. The fare is charged on boarding. Tap the named exit or press E during the ride to stop early. Transfers and final platform arrival are automatic. The server checks recent reported position and walking mode. New station gates, viaduct lighting and columns, carriage details and Coastal Express design.

Production build and 119 tests passed. Desktop Chrome verified rejected street boarding, early exit at Palm Heights, transfer to Green Valley and driver payout. Two separate profiles including touch emulation shared the departure. Relay tests covered wrong origin, wrong line and vehicle mode. See Phase10/stations/index.html for screenshots. Preview at http://127.0.0.1:8811/ uses disposable in-memory data.

Public site unchanged at 2de4679. Release server and web together with the server first. Physical Android checks remain open. Next command `Verify on Android`.

### 27 December 2026 IST · Metro repairs 10.2 · dbfe614

Local preview at http://127.0.0.1:8811/ uses disposable in-memory data. Public 10.1 remains at 01df1c0. Release the matching server first because the route and platform data changed.

Six lines connect 21 stations including the offshore promenades. The 18 elevated and five underground shuttles use the same positions for platforms, trains and track. Piers follow road clearance checks. Updated lift doors, signs, lights, sleepers, buffers and station camera. Free visitor trips run locally without a shared seat reservation. Signed-in riders still pay 8 coins for a reserved journey. Approach the booked gate and enter the listed platform. Tap Board next train or press E to queue. Choose the named exit or press E while moving to leave at the next stop. Destination exit is automatic.

Production build and 120 tests passed, including all 420 directed routes, terrain sampling and road clearance for pier bases. Chrome verified keyboard entry at all 21 station menus and nearby elevated train models using camera and position controls. Desktop guest rode Central to Market Row with E. Nighttime touch emulation booked Green Valley, exited early at Palm Heights and returned to the street. Two isolated signed-in profiles paid once each, boarded together in different seats and arrived together. See Phase10/graphics/index.html and the logs in that folder. Physical Android checks remain open. Next command `Verify on Android`.

### 28 December 2026 IST · Metro 10.2 release

Metro repairs and [the proposed roadmap](ROADMAP.md) are in 4a3fdcd. The roadmap covers phases 11–22 and mission rewards. Only the existing game changes ship in this release. The production build and 120 tests passed. Render deployment dep-dcorj9vlk1mc73ft7fr0 went live and passed API health before the Pages push. See the Deploy workflow for the client publication result and the local STATUS.md for domain checks. Next command `Verify on Android`.

### 28 December 2026 IST · Direct station boarding

Walk to a gate and tap Ride metro or press E. Select a destination for automatic boarding, with a choice of escalator or lift. Access uses a short skippable 3D concourse scene and supports reduced motion. Exit or travel opens at the destination. The phone remains available for advance reservations and driver shifts. Platform gates follow train door timing. The fare and server checks are unchanged.

Local evidence includes a production build and 33 targeted tests including both directions of every link. Chromium opened the direct menu at all 21 stations. Guest trips covered Market Row and early exit at Palm Heights. Two isolated residents used different access modes, boarded together, paid 8 coins each and reached Palm Heights in distinct seats. Physical Android checks remain pending.

### 28 December 2026 IST · Phase 11

The 21 station menus retain the six metro lines and add 62 scheduled regional directions. Local and electric buses follow the road graph. Reef express and sleeper services have two connected coaches. Added passenger flights, ferries, terminal counters, announcements and a Turbo City maintenance yard. The station manager and conductor shifts reward card credits. The metro driver shift retains the existing server payout.

The production build and 40 targeted tests passed. Local Chromium trips reached Market Row, Neon Downtown, Thunder Fort, Zity Airport, Secret Island and Orbit Pier. Touch and desktop runs checked card use and the crew desk. Two isolated residents boarded the same metro departure with distinct seats, paid once and arrived together. Regional credits are per device, regional service times follow the town clock and regional seats are not reserved on the server. Disruptions follow a repeating timetable, and the yard crossing arms animate without controlling road traffic. Physical Android and heat testing remain open. Next command is Verify on Android.

### 28 December 2026 IST · Phase 12

Open Vehicles → Road Club (V on desktop) to buy a club EV, paint it, start a theft investigation drill or sell it. While driving, use the fuel or EV button, belt toggle and emergency brake directly. Central (168, −15) and Market Road (−345, −15) provide fuel, charging, repairs and two-level EV parking. The learner exam combines a crossing question with a clean 150 m drive. Speed cameras enforce 40 km/h at the two depots.

The client simulates weather grip, collision damage, punctures, overheating, rollover recovery, airbags, local traffic, crossing signals, incident queues and timed police, ambulance and tow arrivals. Incident responders are visual simulations. Road Club points, fines, cover, licence, EV and wear are browser-local per account or guest. Existing resident garage transactions and multiplayer protocol are unchanged. Clearing browser storage resets club progress.

Production build and 44 selected Node tests passed. Use CHROME=/path/to/chromium node tools/check-roadclub.mjs for disposable desktop and portrait touch checks and node tools/check-road-ev.mjs with the same environment for EV ownership. Physical Android heat, sustained FPS and simultaneous real-player collisions remain unverified. The external workspace log and handoff files are absent from this checkout.
Chromium passed boarding, insurance, exam start, camera fine, refuelling, puncture, compensation and repair in separate desktop and touch profiles. A third profile passed EV purchase, paint, parking on L2, retrieval, theft drill recovery and resale. Next command is Verify on Android.

### 28 December 2026 IST · Phase 13

Use Wildlife on foot for habitat travel, nearby activities, Pets, Farm and Rescue. The roster now covers 36 animal types. Additional visitors rotate, with seasonal needs, resting, flocking, local migrations within territory, pursuit, hiding, family defence and vehicle avoidance. The crossing near (226, 8) has an elephant and breakable fence. Monkeys can take animal feed. A predator encounter can slow the player briefly. A trained companion dog guards its owner and their home.

Start at Central garden for a rabbit rescue. Dispatch rangers, visit the Orchard pasture vet, treat after arrival and release at Emerald Forest. The pasture also offers goat farming, breeding and horse riding. Horses use the existing cycle movement system and an optional ride marker for nearby clients. Older clients can show a bicycle. Care, rescue and farm progress use a separate per-profile browser save. Wildlife events and care are local simulations, with no resident wallet or server changes.

The production build and 54 targeted tests passed. All 36 skinned animal meshes were checked for finite geometry. Disposable desktop and portrait touch Chromium profiles completed adoption, feeding, grooming, training, rescue through release, breeding and horse boarding. Two isolated residents verified the nearby horse marker through the town relay. Re-run tools/check-rangers.mjs with and without --touch and tools/check-horse.mjs with CHROME set to Chromium. The external workspace status and progress scripts are absent from this checkout. Physical Android temperature, sustained performance and long-session field observation are still outstanding. Next command is Verify on Android.

### 28 December 2026 IST · Street, wildlife and station polish · f2bc1c2

Synced GitHub main through Phase 13 (0bcdce4). The development branch adds on-screen Wave, Laugh, Cry, Dance and Punch, desktop keys 1–5, multiplayer recoil, contextual controls, a safer Central plaza, live station indicators and exit-first boarding. Animals and birds have revised gait, ground foraging, flock and herd alarms and staggered migration. Punching has no health or economy effects. Personal Space prevents recoil.

Production build and 135 tests passed. Chrome checked Central to Market Row, a touch-emulated early exit at Palm Heights, street exits and two isolated residents exchanging gestures and punches. See Polish/index.html and logs in Polish. These are selected visual checks. The public site remains on Phase 13. Physical device, performance and extended wildlife checks remain open. Next command `Verify on Android`.

### 28 December 2026 IST · Station placement and passenger movement · f8029ee · Done

The 21 station entrances now use pedestrian sites, covered counters, separate lift and escalator signs and marked approaches. Platform markings show the door queues. All elevated lines have bearings under the terminal decks clear of traffic. Purchase, entry, lift or escalator, boarding and transfers are separate actions. Residents can stand, walk and claim one of ten bench positions, with four simultaneous passenger bookings per departure. The destination or transfer stop still clears the shuttle automatically. Walk to the centre exit to return to street level. The passage uses a separate animated hall. Walking players now stop against nearby avatars and can tap to spar.

Production build and 138 tests passed. Desktop Chrome travelled from Central to Market Row. Touch emulation booked Green Valley and exited early at Palm Heights. Both returned to street level. Two resident profiles checked walking separation, gestures, punches, direct tap and recoil. The combined walk test hit a runner timeout. A separate two-profile check starting at opposite platform doors verified manual boarding, seats A2 and B4, one fare each and shared arrival at Palm Heights. Local review gallery in Transit/index.html. Physical Android and exhaustive street-level inspection of all approaches remain open. The public release is unchanged. Next command `Verify on Android`.

### Done · 28 December 2026 IST · Simpler metro trips · 80fa83b

Choose a stop, walk through the gate and select the lift or escalator once. The animated passage ends at a marked door. Boarding still requires an explicit action. On arrival, choosing a street exit guides the walk to the landing. The station name and line colours face the street. Regional departures remain on the back and other services are available from the kiosk.

Production build and 139 tests passed. Chrome checked the full trip from Central to Market Row on desktop and early exit at Palm Heights with touch emulation. Two profiles used both access routes and boarded with separate seats and correct fares. That run ended before arrival, so a repeat from the doors verified shared arrival. See Transit/simple/index.html and logs. The public release is unchanged. Animated station halls and automatic alighting at the end of each shuttle leg remain. Next command `Verify on Android`.

### Done · 28 December 2026 IST · Metro stations, platform views and service timing · 62cdcb1

Replaced all 21 street entrances with curved station buildings, ticket readers, tactile paths and route signs. Elevated the tracks and added passing loops for paired trains on 23 links. Trains accelerate and brake over 32 seconds between stops and spend 14 seconds at the platform. Allow up to 37 seconds for boarding to reopen. The next station, time remaining, progress and transfers appear above the window view. Use V or the camera button to cycle through outside, inside and window views.

Production build and 141 tests passed. Chrome checked Central to Market Row, portrait touch early exit at Palm Heights, the three views and street exits. Two separate profiles used the lift and escalator, boarded manually, paid eight coins each, chose A2 and B4 and arrived together. See Transit/paired/index.html and logs. Station access still uses animated cutaways. Public release unchanged. Deploy client and server together for the new timetable. Next command `Verify on Android`.

### Done · 28 December 2026 IST · Phase 14 · a08f8ad

Metro backend 7704dce passed health and the matching site shipped in Pages run 52298254713. Phase 14 adds Health & rescue from the heart or J, survival meters, injuries, recovery, Central Hospital, ambulance and helicopter pickups, shared SOS, four local rescue drills and crash animation. Corrected camera clipping at the station sign and the hospital approach.

Production build and all 145 tests passed. Desktop Chrome verified all four drills, emergency pickup, treatment, a garage crash and first aid. Portrait Chrome touch emulation checked firefighting, helicopter winch, treatment, rollover and first aid. Two disposable profiles verified nearby assistance, gestures, recoil and touch contact at the station. See Phase14/index.html and logs. Health and drills are session-local, casual mode is saved locally and pickups use timed transfers. Vehicle rolls are visual. Physical Android remains unverified. Next command `Verify on Android`.

### Done · 28 December 2026 IST · Phase 15 · Daily Adventures & Special Events · 27b1b0f

The Daily button or K opens a shared IST route. The seven weekly templates vary with a simulated forecast and special dates. The calendar, guest practice, optional birthday clue, festival scenery and checkpoint interactions run in the browser. Residents earn coins through server actions with replay protection, recent position and mode checks, mutual co-op and milestone rewards. One 2027 special payout covers 31 December and the 1 January catch-up. The existing arcade bonus is separate.

Production build and 152 tests passed. Two disposable Chrome profiles completed Operation Midnight together with separate 1,000-coin payouts. Verified the outfit, calendar, midnight fireworks and January rollover under a simulated server clock. Touch guest practice completed the hospital and deer route. See Phase15/index.html and logs. Test scripts position players at some markers, so full manual travel, every festival and physical Android remain unverified. Positions are client-reported and festival activities use scripted checkpoints. Refresh movable dates for 2028. The development branch needs a matching server and site release. The public site stays on Phase 14. Next command `Verify on Android`.

### 28 December 2026 IST · Daily Adventures public release

Render deployed 0350058 and GitHub Pages run 52306182049 published the matching client. The domain, server readiness, Rapier module and physics download passed. Mobile Chrome emulation opened Daily Adventures as a guest and displayed Forest first aid, 150 coins and the IST reset timer without page errors.

### Done · 28 December 2026 IST · Crossing reactions

Crossing pedestrians brace for approaching vehicles, stagger or tumble with speed and direction, recover and walk back into their route. Chase view rises with the impact while retaining clearance checks. Reactions are local to the driver and scripted. The reference was limited to preview frames.

Production build and 154 tests passed. Chrome desktop and touch emulation both triggered a car impact on the elevated Hills–Forest road, observed the fall and verified upright recovery with no page errors. Reproduce with `node tools/check-crossing.mjs` and `node tools/check-crossing.mjs --touch`. The test positions a guest car near a crossing using debug controls. Physical Android remains unverified.

### 28 December 2026 IST · Chrome graphics corrections

Cleared planters from six entrances, moved the platform sign beyond the central window, excluded the Summit tunnel from rain impacts, corrected mobile map and driving control overlap and limited fast-mode wildlife groups. Production build and 155 tests passed. Chrome 157 checked all 21 entrances, the Central–Palm Heights guest trip, six narrow widths and three camera modes at 667, 740, 812 and 844 px. Farm, forest and sea recorded 10, 10 and 13 habitat draws respectively. See ChromeFix/index.html for 13 comparison pairs. Tests used guest sessions, debug positions, forced rain and emulated touch. An intermediate run received HTTP 503 from the weather provider. Live weather and physical Android are unverified. Local only, public site remains ea8afee. Next command `Verify on Android`.

### 28 December 2026 IST · Phase 16 · Living NPC population

220 residents, 110 households and 22 locations. Town → Locals and street interactions connect to the same directory. Schedules follow IST. The production build and all 160 tests passed, including travel in both directions, household links, friendship progress, festival timing and crowd limits. Chrome desktop and touch checked conversation history and patrol response. Two temporary accounts saw matching lunchtime residents and separate memories. Crossing collision and recovery passed. See Phase16/index.html and logs.

Memory stays on each device. Streets, emergency reactions and crowd positions are client simulations. School, home life and parts of commuting are simulated by schedule. Route coverage used automated tests. Physical Android, a live predator encounter and every vehicle route have not been manually checked. Local build only. Public release remains 15.2 at ac8b8c5. Next command `Verify on Android`.

### 28 December 2026 IST · Phase 20 · Graphics and performance

Phase 16 is live at 6af01bb. [Pages run 52334255679](https://github.com/afkar-3374/es/actions/runs/52334255679) passed. Public HTML, health, JS and WASM returned 200. Chrome opened Town → Locals. Both GitHub branches match the release. No server change.

Before release, Phase 20 was tested locally. The production build and 165 tests passed. Chrome desktop and touch checked Phone → Camera, first person, orbit, drone and clean JPG downloads. Desktop checked the forest, cascade, shore, walking traces and driving. Car boarding passed on an open road after the station entrance gave no prompt. The chase view confirmed the revised rear lights and plate. Touch boarded at Central, selected a seat, switched views, alighted early at Palm Heights and exited to the street. Run node tools/check-graphics.mjs after building, plus --touch for mobile. Review Phase20/index.html and logs in the ES Town workspace.

The graphics follow the existing stylized art direction. Water and glass use shader and environment approximations. Directional effects are synthesized. With ?debug=1 inspect esScene.userData.placement for nearby ground anchor warnings on trees, metro gates, cafés, residents and traffic. Placement scans do not inspect every mesh. No physical Android device connected. Next command is Verify on Android.

### 28 December 2026 IST · Phase 20 released

[Pages run 52338011115](https://github.com/afkar-3374/es/actions/runs/52338011115) published a00e679 to town.electrosparkzz.in. Public HTML, health, Rapier and WASM returned 200. Service worker 20.0 confirmed. Live Chrome opened Camera, entered Drone and returned to the HUD. See Phase20/live20.jpg. Physical Android verification remains pending.

## 28 December 2026 IST · Newbiee waterfront preview

[Pages run 52347730159](https://github.com/afkar-3374/es/actions/runs/52347730159) published main a4b2583. The root still serves the original index-CCnTb9dF.js and passes tools/check-live.mjs. The workflow pins newbiee 687b469 and builds /newbiee/ independently. Render dep-dcp9ofqjnfac73cj8tu0 runs 687b469. Share the account session, keep the preview state under a separate key in the durable snapshot, and use separate relays for messages, movement and voice. Changing the preview branch alone does not change Pages. For future preview releases test, deploy matching server code, then update the pinned checkout in main.

The new default arrival is Aurora Quay. Visit the promenade, use Camera for Sky tour, or ride the Aurora line to Electro Island. The tropical skyline is concentrated around the new lagoon. Other districts retain their layouts. The initial 94c8e11 preview included the City app with buildings, trips, emergencies, races, elections, savings and trade. The subsequent Newbiee brief replaces that interface with task-based earning and social play. Archived features remain in the branch. Do not reintroduce non-task payouts to Newbiee. New wallets start at zero. Existing balances are preserved.

Use Tasks for Welcome crew (35), Tea delivery (50), Light the promenade (65) and Lighthouse relay (120). The server checks order, timing, proximity, mode and required gestures. Nearby chat and voice are limited to 14 m. Find uses a one-time lookup for online players on foot in public. Players can disable it under Tasks. A single other player is joined directly. With multiple players choose from the list. Quick actions include two new reactions and existing sparring.

Build and 170 tests passed. Before the interface change, desktop Chrome checked a hospital shift, lift, Snowcap Ridge, Cloud City, Suspension Crossing and Festival Green. Touch emulation checked savings and disaster response. Two disposable Chrome profiles verified simultaneous streams, shared votes and independent balances. Store tests cover replay and restart, household permissions, private club results, disaster stages, timed work, savings, companies and insurance. Desktop and touch Chrome checked the Welcome crew markers and gestures, a single 35-coin payout, the unchanged original wallet and a direct Find jump to a second browser profile. Browser automation positioned the player at each marker. Near and distant text delivery, Find opt-out and replay checks passed. Public Chrome checked guest entry, the panorama and task panel. Evidence in Town22/index.html. Physical Android performance and full hands-on coverage of all venues and routes are pending.
