# Stuck Together

A two-player browser game about a blue boy, a pink girl, and one elastic rope. Swing over gaps, lift each other up cliffs and escape the lava. Both creatures need to reach the checkered flag.

## Campaign

There are 60 levels across 15 regions, with 180 stars to collect. Open **Level Select → All Regions** to see your star totals or jump to any chapter. Choose **Online** in Level Select to host a particular stage. The first twelve levels keep their original save slots.

- **13–28** take you from Cherry Vale to Crystal Deep. Swing below ledges for stars and catch diagonal lifts on the way up.
- **29–44** add spring chains and transfers between moving platforms. Keep steering through each bounce and watch for the moment the two platforms meet.
- **45–60** introduce wide launch gaps. Stand near the edge, charge a throw, and aim across. Pull your partner up from the far side. The last climb through Solar Crown combines all of these with rising lava.

## Play online

Open the deployed game on a computer or phone. Pick **Play Online → Create Room**, then **Copy Invite Link** or **Share Link**. Send that link to your partner and keep the room open. Your partner opens it and taps **Join Game**. The host plays blue and the guest plays pink. The six-character code works as a backup if you both have the game open.

Any combination of two computers or phones can play together. The host runs the physics, so the device with the steadier connection makes a good host. Both players can pause, retry, and advance the campaign. Online play uses PeerJS signaling and WebRTC. See [network setup](docs/online.md) for restrictive networks and mobile carriers.

## Play on one device

Choose **Play Local** to continue the last game. **Level Select** lets you start at any level, locally or online. Local mode needs no matchmaking service. Scores, your current level and settings are stored in the browser. Checkpoints and stars collected during an unfinished level last until that run ends.

| Player | Move | Jump | Pull |
| --- | --- | --- | --- |
| Blue boy | A / D | W | S |
| Pink girl | ← / → | ↑ | ↓ |
| Gamepad | Left stick or D-pad | A | X or right trigger |
| Touch | Left and right arrows | ↑ | Inward arrows |

- **Online** players can use either set of keys or a controller. Touch controls put movement under your left thumb and actions under your right.
- **Local** co-op supports a shared keyboard, two gamepads, player one on keyboard with player two on a controller, or two sets of touch controls. If your keyboard drops simultaneous presses, try a gamepad for one player.
- **Pause** with Escape or Start. **R** restarts at the last flag. Settings includes a touch control override and reduced motion.
- **Jump** higher by holding Jump. Steer side to side to swing. Pull in midair to shorten the rope.
- **Rescue** a partner below you by holding Pull while grounded. Let go once they are on the ledge.
- **Launch** from the same ledge. One player holds Pull until the meter reads **Release!** and lets go. The other holds the direction they want to fly. Once they land, they can pull the first player up.

## Run locally

Use Node.js 22.12+ and npm. Run these commands in this folder.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For phone testing on the same Wi-Fi, open Vite’s network address on the phone. A localhost invite opens the recipient’s own computer. Use the network address on both devices for LAN testing, or deploy for internet access.

```sh
npm test
npm run build
npm run preview
```

The tests run the actual 120 Hz simulation through every level with both synchronized and staggered inputs. They cover all 180 stars, runs from every checkpoint, rope constraints, launch and rescue behavior, moving platforms, hazards, room synchronization, and reconnects. The optional relay test mocks its upstream service. The Vite preview server serves the built client only.

## Deploy on Vercel

Use this folder as the Vercel project root. Import the repository in Vercel or, from an authenticated terminal inside it, run `npx vercel --prod`. The checked-in configuration selects Vite, builds with `npm run build`, and serves `dist`. Deploy the source folder to include the optional function in `api/ice.ts`.

For reliable connections across mobile data and restrictive Wi-Fi, configure a TURN relay using [the deployment guide](docs/online.md). Without credentials, direct WebRTC connections remain available. Share a link from the **production** site that both players can open. Use a fresh room for each game session.

## Project guide

- [Physics](src/physics.ts) uses a fixed timestep, damped tension spring, hard extension cap, swept one-way collisions, jump buffering and coyote time.
- [Campaign](src/levels.ts) contains Sky Meadows, Sunset Peaks and Ember Ridge. The [route tests](tests/levels.test.ts) play each course using just the four controls.
- [Canvas renderer](src/renderer.ts), [character animation](src/characters.ts) and [terrain](src/terrain.ts) share the same coordinate system as the simulation.
- [Online play](src/online.ts) sends input changes to the host and interpolates snapshots on the guest. Local play loads without the PeerJS client.
- [Art notes](docs/art.md) describe the illustrations and original music. Fonts are locally bundled Fredoka and Nunito from Fontsource.
