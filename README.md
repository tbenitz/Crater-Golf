# Crater Golf

**Destroy your own course**

A turn-based 3D golf game for Chrome. Start on an elevated mountain tee, open a crater with a drive, then choose a recovery wedge or reshape the next landing. The tee, approach, hazards, obstacles and putting surface come from the course seed. Every player shares the same damaged hole.

## Play

Open the published site in a WebGL 2 browser. There is no build step, account or game server. For GitHub Pages, the publishing source is the root of `main`. The game uses relative paths. Serve the project over HTTP or HTTPS so Chrome can load ES modules, GLB files and textures.

The first hole is a seeded mountain par 4. **New round** opens 11 modes, 12 course themes, weather, players and rules. Select a portrait to change a human golfer. A seed ending in `-4` requests a scenic par 4 on full-size courses. Try `Snow-4` in Rocky Mountain Golf with sunny weather. Enter the same seed, theme and mode to replay a routing. For later holes, use the individual seed shown on the scorecard.

1. Drag horizontally to aim. The guide shows an estimated path before the terrain changes. The round marker indicates first contact. For a putt, the path follows the roll.
2. Choose a club and ball. Change power with the slider or arrow keys. Use Shot shape to adjust loft, sidespin and backspin.
3. Click Swing or press Space. Press again as the marker crosses the center. Missing the timing window adds direction and power error. Advanced timing gives you a narrower window and leaves more of the approach planning to you.
4. Watch the impact, or skip ahead. Between strokes, inspect the course, review a replay or continue from the new lie. On a putting green, moving dots show the downhill direction. A fast putt can catch the lip and bounce away.

| Input | Action |
| --- | --- |
| Drag or left / right arrows | Aim |
| Wheel or up / down arrows | Change power |
| Click or Space | Start and time a swing |
| Q / E | Previous or next club |
| B / R | Ball selection / shot shape |
| C / M | Cycle views / toggle overview |
| G | Toggle putting grid |
| WASD / Shift | Walk or drive / sprint |
| F | Explore, then enter or leave a cart |
| Space during exploration | Return to ball |
| Tab / V / Escape | Scorecard / replays / menu |

In drone and replay views, drag to orbit and scroll to zoom. Remap keys in **Menu → Controls & tips**. A standard gamepad has basic stick, shoulder and face-button controls. The mouse and keyboard provide full access to the menus.

## Competition

- **Classic** uses stroke play and a shared pool of special charges for each golfer. Standard balls are unlimited. **Traditional** disables abilities.
- **Battle** allows open greens and direct interference by default. **Demolition** deducts two strokes per marked target destroyed. **Trick Shot** deducts one stroke per shot that banks, skips on water or uses a ramp.
- **Championship** runs 9 or 18 holes with one inventory for the round. **Endless** changes the theme as play continues. **King of the Green** shifts the surface and ranks by distance after three swings or a hole-out.
- **Miniature** uses a scaled putter, rails and mechanical obstacles. **Simultaneous Racing** pits one human against live AI on one hole. The first adjusted finish wins, with a configurable time penalty over par. AI uses a travel delay between strokes.
- **Creative Sandbox** supplies unlimited balls and an editor. Aim first, then use **Menu → Course editor** to place objects at the predicted landing, alter gravity or change weather.

Turn-based rounds accept up to four local humans and eight AI. Match play awards a point for winning a hole outright. Teams alternate A and B in roster order and compete by mean adjusted score. In competition, water and out-of-bounds add a penalty stroke. Recovery assistance can provide a drop. A pickup cap of par plus eight keeps severely damaged holes moving. The center of the cup stays intact.

Choose limited, unlimited, points, earned, milestone or disabled specials. Earned charges reward a shot that halves the distance left. Milestones and cosmetic color sets unlock after 1, 3 and 6 career holes. The core golfers, clubs, modes and themes are available from the first round.

## Local data and replays

Records, key bindings, selected preferences and saved layouts use IndexedDB for the current site in the current Chrome profile. Clearing site data clears these records. Save the current layout from the menu, or enable saving damage after every hole. **Saved courses** restores the damage and scenery in Sandbox. Up to 72 layouts and 40 recent round results are retained. These saves preserve the course layout. A new round starts at the tee.

Outside Racing, the most recent 12 shots of the current hole are available in Replays. The timeline uses sampled flight coordinates and course snapshots. The comparison button cycles through the original and changed terrain and automatic switching. Screenshot and WebM exports capture the 3D view. WebM requires browser recording support and is silent.

## Rendering and physics

The game bundles Three.js r170 for WebGL 2. Medium balances resolution, foliage, lighting, reflections and player shadows. Low reduces pixel count and disables shadow maps. High and above add an edge filter, bloom and optional flight blur. Ultra and Cinematic add depth-based focus during flight and replays. Adjust the preset in Settings without changing the 100 Hz ball integrator.

Flight uses quadratic drag, relative wind and spin forces. Contact uses terrain slope, restitution, surface-dependent roll and approximate object volumes. The course consists of 64 m chunks over a one-metre heightfield. Terrain stamps update affected chunks. Both preview and live shots sample the physical surface. Distant foliage uses layered scan images. Lighting, atmospheric effects, reflections, breakage and collision shapes are approximations suitable for browser hardware. Faces and animations are procedural. There is no network play, full fluid simulation or motion capture.

## Assets and verification

- [Terrain, HDR lighting and texture credits](assets/terrain-credits.md)
- [Scanned woodland, rocks and prop credits](assets/scenery-credits.md)
- [Three.js license](vendor/THREE-LICENSE.txt)
- [Barlow Condensed license](assets/barlow-condensed-OFL.txt) and [DM Sans license](assets/dm-sans-OFL.txt)

The mountain background uses a generated landscape panorama. Character rigs, club geometry, course props, effects and synthesized sound are produced by the included source. All runtime resources are local to this project.

For maintainers, the optional regression tests in `tests/course.mjs` and `tests/play.mjs` run directly with a current Node runtime. They check course generation, edits, timed surfaces, club and golfer poses, shot physics, cup capture, collision response and AI play. No test runtime is required to play.
