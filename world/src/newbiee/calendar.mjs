// UTC arithmetic keeps the same Kerala date on every client.
export function today(ms) {
  const day = Math.floor((ms + 19800000) / 86400000);
  const key = new Date(day * 86400000).toISOString().slice(5, 10);
  const festival = {
    '12-31': 'Midnight rehearsal',
    '01-01': 'New Year',
    '02-14': 'Friendship lights',
    '06-05': 'Green Bay',
    '08-15': 'Independence Day',
    '10-31': 'Moon masquerade',
    '12-25': 'Christmas',
  }[key];
  const jobs = ['garden', 'tea', 'post', 'lights', 'relay', 'festival', 'lantern', 'welcome'];
  return {
    day,
    festival,
    job: festival ? (key === '06-05' ? 'garden' : key === '12-25' ? 'post' : 'festival') : jobs[day % jobs.length],
    bonus: festival ? 300 : 75,
    reset: (day + 1) * 86400000 - 19800000,
  };
}
export const stock = { Jacket: 60, Sunset: 100, Scooter: 150, Roadster: 350, Studio: 500, Penthouse: 850 };
