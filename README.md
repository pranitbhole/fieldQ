# fieldQ

Review Rocket League replays in your browser with 3D playback, tactical maps, boost tracking and coaching flags.

## Run locally

Install Node.js 22 or newer. From the repository root run `npm start` and open [fieldQ](http://127.0.0.1:4173). No package installation or build is required. Set the PORT environment variable to change the port. Stop with Ctrl+C.

The sample opens automatically. Choose **Upload replay** to load a local file. Browser storage is specific to the browser and origin. Opening index.html directly can prevent the WebAssembly worker from loading.

## Hosting and testing

Static site in dist/. Serve that directory over HTTPS. No API keys or remote replay storage. Browser imports use @rlrml/subtr-actor 3.2.0 in a worker. Standard Soccar dimensions only. Cars are simplified and enlarged for visibility. Director and player cameras are estimates. Timestamps use elapsed replay time, including breaks.

Run npm test with Node 22+. To include real replay parsing set REFERENCE_MATCH to a local copy of the [reference fixture](https://raw.githubusercontent.com/rlrml/subtr-actor/master/assets/replay-format-2025-06-10-v868-32-net10-replicated-boost.replay). The sample contains reduced, pseudonymized telemetry from that fixture. Vendor notices in dist/licenses.txt.

Review flags use the complete tick stream, including input states where available. The same issue is suppressed for seven seconds per player. The 17 rules in dist/flags.mjs use positional proxies for intent, possession and coverage. Nearest-car attribution is approximate. Reimport older local matches for full telemetry. All rules are accessible without a subscription.

Match analytics use time-weighted telemetry, with gaps capped at 250 ms. Territory measures the ball’s position, not possession. The map reads arena bounds and pad coordinates from the parser. The stadium adapts to parsed geometry. Flag rules assume standard Soccar. Reimport old replays for pad pickups, shot origins and map metadata.

Arena rendering uses parsed extents, straight corner cuts and goal openings. Ramps, curved joints, goal depth, special mode surfaces and venue artwork are approximations. The lighting picker uses map-name hints in Auto mode. Only compatible Soccar layouts run the coaching rules. Countdown labels use replay time to the next availability event. A tilde marks an estimated four- or ten-second timer when no return was recorded. Legacy library entries require reimport for recorded return events and full arena details.

Replay Studio uses a single interruptible camera rig. Overlays includes Cinematic cameras and Skip goal downtime. Cinematic motion defaults off with reduced motion. During normal playback the viewer holds the goal for 1.15 replay seconds, then cuts just before kickoff movement when it finds a center reset. Manual scrubbing, frame stepping and review loops preserve original timestamps. The 3D renderer applies cosmetic floor clearance to the car and ball. Analytics always use the original telemetry.

The viewer uses a bounded, centered display filter for position and orientation. It stops at large velocity changes and missing samples. Analytics, events and stored telemetry retain the original timestamps and positions. Follow cameras limit yaw near the ball. Surface maps for the armored ball and studio reflections are generated locally.
