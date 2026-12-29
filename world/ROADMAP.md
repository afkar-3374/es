# Sparkzz Zity · Phases 11–22

Proposed on 28 December 2026. These are plans, including extensions to existing features. See [the development tracker](PHASES.md) for completed work and verification. Reward amounts are proposals in game coins.

The goal is a persistent multiplayer town where residents earn a living, explore, travel, encounter wildlife, respond to emergencies and run businesses.

**Suggested order**
11 Transport → 12 Accidents → 13 Animals → 14 Health → 15 Missions → 16 Citizens → 20 Graphics → 17 Buildings → 18 Weather → 19 Expansion → 21 Multiplayer → 22 Economy.

## 11 · Complete metro and public transport

Implemented in the 28 December station update. See [the tracker](PHASES.md) for test coverage and [the guide](README.md#phase-11--station-services) for the simulation limits. Phase 12 is the next proposed feature phase.

- Connect every region with elevated, underground, mountain and underwater routes. Add express services that skip selected stations.
- Build working entrances, lifts, escalators, ticket counters, recharge machines, smart cards, automatic platform gates and synchronized doors.
- Display live departures, arrivals, platforms and destinations. Announce stops and service changes.
- Support physical boarding and exits, standing passengers, occupied seats, NPC passenger flow and walkable connections between coaches.
- Add depots, parking tracks, maintenance yards, delays, breakdowns, replacement services and automatic crossing barriers.
- Build long-distance railway stations and sleeper trains, bus terminals with scheduled local and electric buses, airport terminals, passenger flights and ferries.
- Offer driver, conductor and station manager jobs.

## 12 · Vehicles, accidents and traffic

- Simulate collisions with other vehicles, animals, buildings, trees and barriers. Model speed-dependent impacts, rollovers, emergency braking, drifting, rain skids and reduced visibility.
- Show damaged headlights, windows and doors, smoke, overheating, breakdowns, punctures and wheel damage. Add seatbelts and airbags.
- Add fuel and battery consumption, petrol stations, charging, garages, repairs, insurance and compensation.
- Dispatch police investigators, ambulances and tow trucks. Block lanes at crash sites and let traffic queue or reroute.
- Give drivers obstacle avoidance, overtaking, signals and pedestrian crossings. Add speed cameras, fines, driving schools, examinations and licences.
- Support ownership, customization, resale, theft investigations and underground or multistorey parking.

## 13 · Wild and domestic animals

| Group | Proposed species |
|---|---|
| Wild mammals | Tigers, lions, leopards, cheetahs, elephants, bears, wolves, foxes, deer, wild boars, monkeys and rabbits |
| Other wildlife | Crocodiles, snakes, monitor lizards, eagles, owls, vultures, sharks, dolphins, turtles and fish |
| Domestic animals | Dogs, cats, cows, buffaloes, horses, goats, sheep, pigs, chickens, ducks, parrots, pigeons, pet rabbits and aquarium fish |

- Let hunger, thirst, sleep, fatigue, seasons, weather and day or night influence travel and behaviour. Vary sightings across districts and visits.
- Give predators prey selection and pursuit. Wild animals can attack players, livestock or other animals. Dogs defend homes and owners. Herds protect young.
- Model territory, migration, feeding and drinking, escape from approaching traffic, swimming, hiding and climbing.
- Include animals entering towns, elephants crossing roads and damaging fences, monkeys stealing food, bird flocks and nests.
- Add breeding and offspring, pet adoption, training, feeding, grooming, horse riding and livestock farming.
- Set up wildlife warnings, rescue teams, injured animal treatment, veterinary hospitals, sanctuaries and protected forests.

## 14 · Health, survival and emergencies

- Track health, stamina, hunger, thirst, sleep, oxygen, drowning, heat and cold exposure. Include crash and fall injuries, animal attacks and bites.
- Add first aid, temporary movement limits, doctors, nurses, paramedics, emergency rooms, hospitals, treatment, recovery and respawning. Offer a casual mode with reduced penalties.
- Add emergency calls, ambulance transport, rescue helicopters and multiplayer rescues. Respond to missing people, floods and landslides.
- Simulate fire and smoke, building evacuations, extinguishers and fire engines.

## 15 · Daily Adventures & Special Events

Each midnight IST starts one shared adventure. The weekly route rotation includes a forest rescue, medicine delivery, a metro search, firefighting, mountain driving, a dive and a town mystery. Special dates replace the regular route. Players can finish alone or pair up with a friend.

| Milestone | Reward |
|---|---|
| 3, 7 and 15 days in a row | 100, 300 and 750 extra coins |
| 30 days in a row | Trailblazer Jeep |
| 100 completed adventures | Legendary Adventurer title |
| Operation Midnight or its 1 January 2027 encore | 1,000 coins once, celebration badge, outfit and gold paint |

See the [player guide](README.md#phase-15--daily-adventures--special-events) for controls, festival dates and how co-op works. Earlier mission ideas remain available in Git history.

## 16 · Living NPC population

- Give citizens names, occupations, homes, families, personalities, friendships, memories, conversations and reputations.
- Simulate school, work, metro and bus commutes, driving, shopping, restaurants, pedestrian crossings, tourists, street vendors and performers.
- Change crowds by time of day, weekends, nightlife and festivals. Citizens react to crashes, flee dangerous animals, call emergency services and gather around events.

## 17 · Buildings and property

The stable local build has 23 two-storey service venues with stairs, lifts and paid shifts. Homes support five new installations, co-funded upgrades, optional rental payments and daily utilities. See [verification](PHASES.md).

- Open interiors with working lifts and stairs in homes, apartments, villas, malls, hospitals, pharmacies, schools, universities, police stations, courts and fire stations.
- Add restaurants, cinemas, hotels, resorts, banks, ATMs, supermarkets, dealerships, petrol stations, farms, factories, warehouses and ports.
- Offer furniture, decoration, rentals, businesses, construction, upgrades, shared homes, security, electricity and water bills, rooftop gardens and pools.

## 18 · Weather and disasters

The stable local build rotates eight simulated incidents every 20 minutes. Each has a local response area and two shared repair steps. The forecast describes game conditions. Incidents do not permanently destroy property. See [verification](PHASES.md).

- Simulate sunrise and sunset, moving clouds and shadows, heavy rain, storms, lightning, thunder, puddles, wet reflections, fog, wind in trees, ocean waves and tides.
- Include flooded roads, landslides, cyclones, forest fires, earthquakes, outages, fallen trees, road damage, seasonal vegetation and mountain snow.
- Publish forecasts and emergency alerts. Change citizen and animal behaviour with weather and offer recovery and reconstruction work.

## 19 · World expansion

The stable local build has 18 field destinations and Aurora Quay, with a metro and ferry link to Electro Island. These are stylised sites within the existing world. The field locations are not additional full-sized districts. See [verification](PHASES.md).

- Build a futuristic downtown, Kerala villages, rainforests, hill stations, tea plantations, farmland, desert, snowy mountains, volcanic island, mangroves, reefs and fishing villages.
- Add industrial cities, an international airport, container ports, military-style training areas, theme parks, water parks and safari parks.
- Explore abandoned towns, underground and floating cities, hidden research facilities, suspension bridges, mountain tunnels, caves and underground lakes.

## 20 · Graphics and performance

- Improve physically based materials, vehicles, train interiors, human anatomy, animation, animal foot placement and suspension.
- Add dynamic shadows, reflective glass, water reflection and refraction, animated rivers and waterfalls, responsive grass, wind in trees, footprints, tyre marks, dust, smoke and splashes.
- Improve headlights, streetlights, neon, indicators, brake lights, road markings and junctions. Localize ambient sounds and make vehicle and animal audio directional.
- Add first-person and cinematic cameras, photo and drone modes. Optimize Android performance with automatic quality, streaming and distance-based detail. Detect floating and overlapping objects automatically.

## 21 · Multiplayer and social life

- Expand voice chat, friends, private groups, messaging, clubs, public and private sessions, shared rides and property ownership.
- Support shared businesses, companies, trading, marketplaces, cooperative emergency services, missions, team challenges, races, sports leagues and live leaderboards.
- Hold concerts, festivals, elections, community events and city projects. Track player reputation.

## 22 · Economy and progression

- Add savings, investments, property loans, vehicle financing, insurance, employment contracts, promotions, taxes and maintenance.
- Model supply, demand, dynamic prices, manufacturing, logistics, imports and exports. Allow players to run shops, hire staff, expand businesses and earn rent.
- Offer luxury purchases, rare vehicles, collectibles, skill and experience levels, retirement and prestige.
