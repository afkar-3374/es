/*
 * The shared world talks over Supabase Realtime (broadcast only: nothing is stored).
 * It borrows the Triply project's Realtime on its own channel (the Glazy project was deleted
 * on 2026-12-04). The anon key is meant to be public; Row Level Security stops it reading or
 * changing any of Triply's private data.
 */
export const REALTIME_URL = 'wss://yocxjloeetpouwppjhvy.supabase.co/realtime/v1';
export const REALTIME_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlvY3hqbG9lZXRwb3V3cHBqaHZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzOTM2MTMsImV4cCI6MjExMTk2OTYxM30.bqkarliPgQErGJoMLqM8b69fBqtMkoMsY1Y_ZARd5Yc';
// ?room=name (previews and tests) uses a separate channel so test visitors don't appear in town
const room = new URLSearchParams(location.search).get('room')?.replace(/[^a-z0-9-]/gi, '').slice(0, 24);
export const CHANNEL = room ? `es-world:test-${room}` : 'es-world:town';

/*
 * Google Map Tiles API key for the "Real world" view (Photorealistic 3D Tiles). A browser
 * key is public by design: it must be restricted in Google Cloud to this site's address
 * (HTTP referrers) and to the Map Tiles API only. Empty: the view isn't offered.
 */
export const GOOGLE_TILES_KEY = '';
