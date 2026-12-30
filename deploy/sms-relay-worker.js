// Cloudflare Worker: relay for SMS India Hub when the VPS cannot reach the gateway directly.
// Deploy: Cloudflare Dashboard -> Workers & Pages -> Create -> Hello World -> Edit code -> paste -> Deploy.
// Then set SMS_INDIA_HUB_RELAY_URL=https://<worker>.<subdomain>.workers.dev in Backend/.env and restart.
// Locked to the VPS IPs and to the two gateway paths the backend uses, so it is not an open proxy.
const ALLOWED_IPS = ['187.127.206.155', '2a02:4780:5e:a1b0::1'];
const ALLOWED_PATHS = ['/api/mt/SendSMS', '/vendorsms/pushsms.aspx'];
const GATEWAY = 'https://cloud.smsindiahub.in';

export default {
  async fetch(request) {
    const clientIp = request.headers.get('cf-connecting-ip') || '';
    if (!ALLOWED_IPS.includes(clientIp)) return new Response('Forbidden', { status: 403 });

    const incoming = new URL(request.url);
    if (!ALLOWED_PATHS.includes(incoming.pathname)) return new Response('Not Found', { status: 404 });

    // The taxi service posts a form body; the gateway takes everything as query parameters.
    const params = new URLSearchParams(incoming.search);
    if (request.method === 'POST') {
      const body = new URLSearchParams(await request.text());
      for (const [key, value] of body) params.set(key, value);
    }

    return fetch(`${GATEWAY}${incoming.pathname}?${params}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },
};
