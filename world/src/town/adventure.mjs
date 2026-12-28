// An IST date is an integer, independent of the player's timezone and DST.
export const DAY = 86400000,
  IST = 19800000,
  midnight = Date.parse('2027-01-01T00:00:00+05:30');
export const dayOf = (ms) => Math.floor((ms + IST) / DAY);
export const iso = (day) => new Date(day * DAY).toISOString().slice(0, 10);
const step = (label, place, x, z, type = 'walk') => ({ label, place, x, z, type });
const central = (label) => step(label, 'Zity Central', -16, 22);
const stage = (label) => step(label, 'Celebration stage', -26, 30);
const market = (label) => step(label, 'Market Row', -640, 4);
const forest = (label) => step(label, 'Emerald Forest', -320, -1208);
const palm = (label) => step(label, 'Palm Heights', -12, 649);
const harbour = (label) => step(label, 'Ocean Harbour', -1480, 853);
const hospital = (label) => step(label, 'Central Hospital', 147, -10);
const plaza = (label) => step(label, 'Central plaza', -6, 30);
const daily = [
  [
    'The lost signal',
    400,
    central('Read the station cipher'),
    market('Match the clock to the ticket'),
    palm('Trace the last signal'),
    plaza('Reveal the secret'),
  ],
  [
    'Forest first aid',
    150,
    hospital('Pack a rescue kit'),
    forest('Bandage the injured deer'),
    step('Lead it to the herd', 'Forest trail', -340, -1208),
  ],
  ['Rain route', 200, hospital('Seal the medicine box'), palm('Deliver medicine in the rain')],
  [
    'The empty seat',
    180,
    central('Pick up a lost ticket'),
    step('Find the passenger after riding to Market Row', 'Market Row', -640, 4, 'metro'),
    step('Return their ticket', 'Market square', -661, 4),
  ],
  [
    'Smoke on the horizon',
    250,
    hospital('Collect an extinguisher'),
    step('Put out the flames', 'Training grounds', 135, -10),
    hospital('Bring the survivor to the nurse'),
  ],
  [
    'Over the pass',
    200,
    step('Start the climb', 'Hill road', -940, -1240, 'drive'),
    step('Cross the finish line', 'Forest road', -320, -1220, 'drive'),
  ],
  [
    'The sunken cache',
    300,
    step('Read the dive chart', 'South lake', -610, 844),
    step('Unlock the underwater chest', 'South lake', -610, 829, 'dive'),
    step('Bring the treasure ashore', 'South lake', -610, 844),
  ],
];
const events = {
  '12-31': [
    'Operation Midnight',
    1000,
    central('Repair the station lights'),
    step('Collect the 20 token', 'West promenade', -38, 29),
    step('Collect the 27 token', 'East promenade', -7, 29),
    stage('Prepare the stage'),
    plaza('Arm the midnight fireworks'),
  ],
  '01-01': [
    'New Year',
    300,
    central('Restore the celebration lights'),
    stage('Collect the 2027 token'),
    plaza('Launch the encore fireworks'),
  ],
  '12-25': [
    'Christmas',
    450,
    market('Wrap surprise gifts'),
    palm('Deliver the first gift'),
    forest('Surprise the rangers'),
  ],
  '02-14': [
    'Valentine’s Day',
    350,
    market('Find the first friend'),
    palm('Bring their friend a note'),
    central('Reunite the friends'),
  ],
  '06-05': [
    'Environment Day',
    350,
    forest('Plant a native tree'),
    step('Free the trapped deer', 'Forest trail', -340, -1208),
  ],
  '08-15': [
    'Independence Day',
    400,
    central('Collect the tricolour'),
    plaza('Lead the parade'),
    stage('Raise the flag'),
  ],
  '10-31': [
    'Halloween',
    400,
    step('Find the haunted mansion key', 'Fort', -1480, -808),
    step('Explore the haunted hall', 'Fort', -1496, -808),
    market('Break the curse'),
  ],
  '2027-03-10': [
    'Eid',
    450,
    market('Pack festive meals'),
    palm('Share a meal with a family'),
    central('Serve the night shift'),
  ],
  '2027-09-12': [
    'Onam',
    500,
    market('Gather flower petals'),
    plaza('Lay the flower carpet'),
    step('Join the boat race', 'South lake', -610, 814, 'boat'),
    step('Finish the boat race', 'South lake', -565, 804, 'boat'),
  ],
  '2027-10-28': [
    'Diwali',
    450,
    market('Light the market lamps'),
    palm('Illuminate the neighbourhood'),
    central('Switch on the skyline'),
  ],
};
export function plan(day) {
  const date = iso(day),
    week = Math.floor(day / 7),
    weekday = (day + 4) % 7;
  const event = events[date] || events[date.slice(5)];
  const [title, coins, ...steps] = event || daily[weekday];
  // A single forecast for the whole town, even if two clients render different weather.
  const forecast = weekday === 2 ? 'Heavy rain' : ['Clear', 'Showers', 'Mist'][Math.floor(day / 7) % 3];
  if (!event) {
    if (weekday === 2 && week % 2) steps[1] = market('Deliver medicine in the rain');
    if (weekday === 0 && week % 2) steps.splice(1, 1, harbour('Decode the ship log'));
    if (forecast === 'Showers' && weekday !== 6) steps.unshift(plaza('Collect waterproof supplies'));
    if (forecast === 'Mist' && weekday !== 5) steps.unshift(stage('Pick up a fog lantern'));
  }
  return {
    day,
    date,
    title,
    coins,
    steps,
    forecast,
    festival: !!event,
    newYear: date === '2026-12-31' || date === '2027-01-01',
  };
}
export function upcoming(day) {
  const result = [];
  for (let d = day; d < day + 366; d++) {
    const date = iso(d),
      event = events[date] || events[date.slice(5)];
    if (event) result.push({ day: d, title: event[0] });
  }
  return result;
}
export function inRange(step, p, mode, kind) {
  if (!p || Math.hypot(p.x - step.x, p.z - step.z) > 8) return false;
  if (step.type === 'dive') return mode === 3 && p.y < -0.9;
  if (step.type === 'boat') return mode === 2 && ['boat', 'jetski', 'yacht'].includes(kind);
  if (step.type === 'drive')
    return mode === 2 && ['bike', 'auto', 'bus', 'car', 'cycle', 'jeep', 'truck'].includes(kind);
  return mode === 0;
}
