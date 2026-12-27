import catalog from '../src/town/catalog.json' with { type: 'json' };

// A shift ID and step always reproduce the same work order, including after reload.
const tasks = {
  'Police officer': [
    ['find', 'Mark blocked lanes.', '⛔', '🟢'],
    ['sequence', 'Direct the detour.', 'East', 'West', 'North', 'South'],
    ['dial', 'Register incident code.', 'Number'],
  ],
  'Doctor': [
    ['find', 'Collect clinic kits.', '🩺', '📁'],
    ['sequence', 'Route patient files.', 'A', 'B', 'C', 'D'],
    ['dial', 'Count beds.', 'Number'],
  ],
  'Firefighter': [
    ['find', 'Locate fire alarms.', '🔥', '🌲'],
    ['sequence', 'Connect hose sections.', 'Red', 'Blue', 'Gold', 'Green'],
    ['dial', 'Set crew number.', 'Number'],
  ],
  'Bus driver': [
    ['find', 'Pick up tickets.', '🎫', '🪙'],
    ['sequence', 'Follow route signs.', 'Bay', 'Market', 'Park', 'Hills'],
    ['dial', 'Count transfers.', 'Number'],
  ],
  'Truck driver': [
    ['find', 'Scan freight.', '📦', '🧳'],
    ['sequence', 'Load by bay.', 'A', 'B', 'C', 'D'],
    ['dial', 'Check cargo count.', 'Number'],
  ],
  'Restaurant owner': [
    ['find', 'Select fresh vegetables.', '🥕', '🪨'],
    ['sequence', 'Prepare orders.', 'Rice', 'Curry', 'Chaya', 'Fruit'],
    ['dial', 'Set tables.', 'Number'],
  ],
  'Real estate agent': [
    ['find', 'Identify listings.', '🏡', '🌳'],
    ['sequence', 'Plan open houses.', 'Villa', 'Flat', 'Farm', 'Loft'],
    ['dial', 'Issue keys.', 'Number'],
  ],
  'Veterinarian': [
    ['find', 'Collect pet carriers.', '🐈', '🌳'],
    ['sequence', 'Assign care bays.', 'A', 'B', 'C', 'D'],
    ['dial', 'Check supplies.', 'Number'],
  ],
  'Taxi driver': [
    ['find', 'Check the cab before dispatch. Tap the warning lights.', '⚠️', '🟢'],
    ['dial', 'Set the airport route number.', 'Route'],
    ['sequence', 'Park the empty cab at the stand marked by these signs.', '←', '↑', '→', '↓'],
  ],
  Courier: [
    ['find', 'Collect the parcels marked express.', '📦', '✉️'],
    ['sequence', 'Enter the locker code from the shipping label.', '1', '2', '3', '4', '5', '6'],
    ['dial', 'Set the delivery locker number.', 'Locker'],
  ],
  'Café owner': [
    ['find', 'Pick fresh tea leaves for the café.', '🍃', '🍂'],
    ['sequence', 'Follow the order slip from left to right.', 'Tea', 'Milk', 'Sugar', 'Ginger'],
    ['dial', 'Set the cup count for the serving tray.', 'Cups'],
  ],
  Mechanic: [
    ['find', 'Remove the nails from the tread.', '🔩', '⚫'],
    ['sequence', 'Tighten the bolts in the marked order.', 'A', 'B', 'C', 'D'],
    ['dial', 'Choose the pump preset on the work card.', 'Preset'],
  ],
  Farmer: [
    ['find', 'Clear the rocks from the field.', '🪨', '🟫'],
    ['sequence', 'Plant the rows in the requested order.', 'Mango', 'Corn', 'Chilli', 'Beans'],
    ['find', 'Water the dry patches.', '🟫', '🌱'],
  ],
  Fisher: [
    ['find', 'Find the schools of fish.', '🐟', '🌊'],
    ['timing', 'Hook a fish when the float reaches the green zone.', 'Hook fish'],
    ['dial', 'Set the ice pack count before sealing the crate.', 'Packs'],
  ],
  Photographer: [
    ['find', 'Find the best light on the shore.', '☀️', '☁️'],
    ['dial', 'Match the exposure on the brief.', 'Exposure'],
    ['photo', 'Frame the town. Adjust zoom to the brief and take the shot.', 'Zoom'],
  ],
  'Event organiser': [
    ['sequence', 'Match the lighting cues from left to right.', '🔴', '🟢', '🔵', '🟡'],
    ['find', 'Open the locked gates.', '🔒', '🔓'],
    ['timing', 'Launch the show as the countdown marker crosses green.', 'Start show'],
  ],
  Guide: [
    ['find', 'Locate the trail markers.', '🚩', '🌲'],
    ['sequence', 'Trace the route on the trail card.', '←', '↑', '→', '↓'],
    ['photo', 'Photograph the waterfall for the trail guide. Match the zoom.', 'Zoom'],
  ],
  Builder: [
    ['find', 'Mark the foundation corners shown on the plan.', '📍', '⬜'],
    ['sequence', 'Lay the wall in the requested colour order.', '🟥', '🟧', '🟨', '🟦'],
    ['timing', 'Lower the roof when the crane is over the green zone.', 'Fit roof'],
  ],
  'Interior designer': [
    ['sequence', 'Assemble the colour palette for Palm Heights.', '🟩', '🟪', '🟨', '🟦'],
    ['find', 'Replace the broken lights.', '⚫', '💡'],
    ['dial', 'Set the brightness to match the design brief.', 'Light'],
  ],
};
export function orderFor({ role, id, step }) {
  const [kind, hint, ...labels] = tasks[role][step];
  let seed = step + 1;
  for (const char of id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  const next = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed * n) / 4294967296);
  };
  let target;
  if (kind === 'find') {
    const cells = Array.from({ length: 12 }, (_, i) => i);
    target = Array.from({ length: 4 }, () => cells.splice(next(cells.length), 1)[0]).sort((a, b) => a - b);
  } else if (kind === 'sequence') target = Array.from({ length: 4 }, () => next(labels.length));
  else target = [2 + next(7)];
  return { site: catalog.worksites[role][step], kind, hint, labels, target };
}
export function matches(order, answer) {
  if (!Array.isArray(answer) || answer.length !== order.target.length) return false;
  if (order.kind === 'timing') return Number.isFinite(answer[0]) && Math.abs(answer[0] - order.target[0]) <= 1.25;
  return order.target.every((v, i) => answer[i] === v);
}
export function career(p) {
  const shifts = p.career?.shifts ?? 0;
  const level = Math.min(5, 1 + Math.floor(shifts / 3));
  return {
    shifts,
    level,
    rank: ['Trainee', 'Associate', 'Specialist', 'Expert', 'Master'][level - 1],
    pay: 10 + 2 * level,
    earned: p.career?.earned ?? 0,
    roles: p.career?.roles ?? {},
  };
}
