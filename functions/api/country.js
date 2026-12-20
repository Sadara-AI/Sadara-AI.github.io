// Cloudflare Pages Function: GET /api/country
// Returns the visitor's country as Cloudflare sees it ({"country":"SA"}), so the pricing page can open on
// that country's prices. Only the two-letter code leaves the server, and nothing is stored.
// On localhost (no Pages Functions) the request fails and the page guesses from the time zone instead.

export function onRequestGet({ request }) {
  const c = String((request.cf && request.cf.country) || '').toUpperCase();
  return new Response(JSON.stringify({ country: /^[A-Z]{2}$/.test(c) ? c : '' }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}
