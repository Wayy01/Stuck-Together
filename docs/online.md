# Online co-op

One player creates a room and shares the invite link or six-character code. The other opens the link in a regular phone or desktop browser and joins. Both players should keep the game open. A link points to a live room and stops working when the host leaves. Use a public HTTPS deployment for friends outside your network. A localhost link points to the device that opens it.

The host simulates both players and the rope. The guest sends button changes and renders interpolated snapshots. Each browser loads the same level geometry. The room admits one guest. During a short interruption the host pauses, and the game tries to reconnect the original guest for up to 45 seconds. Resume once both screens have caught up. A page reload or a phone evicting its browser tab can end the session. Create a fresh room if that happens.

## Networking

Local co-op makes no matchmaking requests. Online rooms use [PeerJS Cloud](https://peerjs.com/) for signaling and WebRTC data channels for play. Players need a working connection to `wss://0.peerjs.com` and a WebRTC-capable browser. Direct connections can expose network addresses to the other player. Share invites privately. The first player with a valid invite can join.

Direct connections can work across Wi-Fi and cellular networks using STUN alone. Carrier-grade NAT, restrictive firewalls or VPNs can prevent this. A TURN service provides a relay when a direct route fails. The serverless function in [api/ice.ts](../api/ice.ts) enables Cloudflare TURN on Vercel. It requires no additional packages and uses the [Vercel Node.js runtime](https://vercel.com/docs/functions/runtimes/node-js).

## Enable a relay on Vercel

1. Create a dedicated [Cloudflare Realtime TURN key](https://developers.cloudflare.com/realtime/turn/generate-credentials/). Relay traffic [can incur charges](https://developers.cloudflare.com/realtime/turn/).
2. In the Vercel project's environment variables, set `TURN_KEY_ID` to the key ID and `TURN_KEY_API_TOKEN` to the TURN key secret. Keep both server-only. Avoid putting them in the repository or prefixing either with `VITE_`.
3. Protect the credential endpoint as described below. Redeploy the project root, including the `api` folder. Keep `/api/ice` available to the function if you add rewrite rules.
4. On each device, create or join a room. The browser’s network inspector should show a successful `POST /api/ice` with status 200. A 204 means the server credentials are unset. A 502 indicates an upstream error or timeout. Treat the response body as sensitive.
5. Test a real round between a phone on cellular and a computer on Wi-Fi. To check the selected route, view the active WebRTC candidate pair in the browser’s WebRTC diagnostics. A relay candidate indicates TURN. A direct candidate can be normal even when TURN is configured.

Production builds request temporary ICE credentials only for online play. If the endpoint is missing, unconfigured or unavailable, the client tries public STUN servers at Google and Cloudflare. The Vite development server uses STUN directly. An alternative static host can set `VITE_TURN_URL`, `VITE_TURN_USERNAME` and `VITE_TURN_CREDENTIAL` at build time to override the endpoint. All three values become public in the browser bundle. Only use that option with limited credentials intended for public distribution.

## Protect the credential endpoint

The function accepts same-origin POSTs, requests two-hour credentials, prevents response caching and limits each IP to eight requests per minute per warm function instance. These safeguards slow accidental bursts. A script can forge browser headers, and separate function instances have independent counters. Anyone who can reach this anonymous endpoint may use issued credentials for other traffic until expiry.

- For a private two-person deployment, restrict access to the game and endpoint to the two players using deployment protection or equivalent access controls.
- On a public deployment, add [Vercel Firewall rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) for `POST /api/ice` across instances. Require authenticated sessions before issuing credentials if the game is open to strangers.
- Monitor relay usage and billing, configure alerts, and rotate the dedicated TURN key if abuse is suspected. Avoid logging credentials or full response bodies.
