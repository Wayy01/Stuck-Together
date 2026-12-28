// Optional Vercel Function. Only the temporary ICE credentials cross the
// server/browser boundary. See docs/online.md before enabling a paid relay.
let windowEnds = 0
const requests = new Map<string, number>()

// A small per-instance backstop. Use a firewall rule for deployment-wide limits.
function allow(client: string) {
  const now = Date.now()
  if (now >= windowEnds) {
    requests.clear()
    windowEnds = now + 60_000
  }
  const count = requests.get(client) ?? 0
  if (count >= 8 || (!count && requests.size >= 1024)) return false
  requests.set(client, count + 1)
  return true
}

export default {
  async fetch(request: Request): Promise<Response> {
    const headers = { 'Cache-Control': 'private, no-store' }
    const empty = (status: number) => new Response(null, { status, headers })
    if (request.method !== 'POST') return empty(405)
    if (
      request.headers.get('origin') !== new URL(request.url).origin ||
      request.headers.get('x-stuck-together') !== '1'
    )
      return empty(403)
    const { TURN_KEY_ID, TURN_KEY_API_TOKEN } = process.env
    if (!TURN_KEY_ID || !TURN_KEY_API_TOKEN) return empty(204)
    const client = request.headers.get('x-vercel-forwarded-for') ?? 'local'
    if (!allow(client)) return empty(429)
    try {
      const url =
        'https://rtc.live.cloudflare.com/v1/turn/keys/' +
        encodeURIComponent(TURN_KEY_ID) +
        '/credentials/generate-ice-servers'
      const result = await fetch(url, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + TURN_KEY_API_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 7200, customIdentifier: 'stuck-together' }),
        signal: AbortSignal.timeout(3500),
        redirect: 'error',
      })
      if (!result.ok) return empty(502)
      const { iceServers } = await result.json()
      if (!Array.isArray(iceServers)) return empty(502)
      return Response.json({ iceServers }, { headers })
    } catch {
      return empty(502)
    }
  },
}
