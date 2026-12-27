// The calendar follows the town clock even for travellers outside Kerala.
export function itinerary(now, places) {
  const day = Math.floor((now + 19800000) / 86400000);
  return { day, stops: [0,5,11].map(n => places[(day * 7 + n) % places.length]) };
}
export function visit(stops, seen, x, z) {
  const next = stops[seen.length];
  return next && Math.hypot(next.x-x, next.z-z) <= 14 ? [...seen,next.id] : seen;
}
