// Cloudflare Pages Function: tells the page its visitor's address and rough position.
// Nothing is stored or passed on.
export function onRequestGet({ request }) {
  const cf = request.cf ?? {}
  return Response.json(
    {
      ip: request.headers.get('cf-connecting-ip'),
      lat: cf.latitude != null ? Number(cf.latitude) : null,
      lon: cf.longitude != null ? Number(cf.longitude) : null,
    },
    { headers: { 'cache-control': 'private, no-store' } },
  )
}
