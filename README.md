# Epochs of Dominion

A real-time strategy game with an isometric 3D view, in the spirit of Rise of Nations. Built with three.js. There is no build step and nothing to install.

## Play

```
python3 server.py          # this computer: http://localhost:8765
python3 server.py --lan    # friends on your network can join
```

The page loads three.js and its fonts from the internet.

## Put it on Cloudflare

`public/` is served as static files and `src/worker.js` passes messages between players, one Durable Object per match. `wrangler.jsonc` holds the settings. There is no build step.

1. Push this folder to a GitHub repository.
2. In the Cloudflare dashboard open Workers & Pages, create an application and import the repository. Choose a Worker, not Pages.
3. Keep the project name `epochs-of-dominion` (it must match `name` in `wrangler.jsonc`), leave the build command empty and keep the deploy command `npx wrangler deploy`.
4. Deploy. Every push to the main branch deploys again. A deploy disconnects running matches, so do not push while people play.

Anyone with the address can play and see open matches. Use Cloudflare Access to limit who gets in.

## What is in it

- Eight ages, fourteen nations, twenty-two kinds of unit, six wonders, nine research lines
- National borders, attrition, supply wagons, city capture, trade caravans, a market with moving prices
- Land, sea and air units. Armies cross water on transports once you own a dock
- Units change how they fight with the ages: cavalry becomes tanks that fire on the move, spearmen become riflemen
- Generals, unit ranks, patrols, stand ground and continuous training
- Strike, recon and kamikaze drones, unmanned jets, electronic warfare vehicles and radar stations, with real equipment names for several nations
- Five kinds of missile from short range to intercontinental, air defense that can shoot them down, and the Armageddon Clock for the nuclear one
- Skirmish against 1 to 7 computer players at four difficulty levels, on five map types
- Unlimited resources setting for all-out war: nothing runs out, everything is built twice as fast, no wonders
- An eight-mission campaign, saved in the browser
- Multiplayer for 2 to 8 players: versus, teams, or together against computers

## How it fits together

| File | Role |
| --- | --- |
| `public/js/data.js` | Units, buildings, ages, nations, missions. Balance changes go here. `EVO` holds what each age changes about a unit, `MISSILES` the missiles, `ALIAS` and `MISSILE_ALIAS` the real equipment names per nation |
| `public/js/sim.js` | The deterministic game rules. Changes only through `cmd()` and `step()` |
| `public/js/ai.js` | Computer players. They use the same commands as people |
| `public/js/mapgen.js` | Map generation from a seed |
| `public/js/net.js` | Lockstep multiplayer, with takeover when the host leaves |
| `public/js/models.js`, `public/js/render.js` | Models built in code, and drawing |
| `public/js/main.js`, `public/js/audio.js` | Interface, input, menus, synthesized sound |
| `src/worker.js` | The same message relay for Cloudflare |
| `server.py` | Static files and message relay, Python standard library only |

Rule for `sim.js`, `ai.js` and `mapgen.js`: no `Math.random`, `Math.sin`, dates or anything else that may differ between browsers, or multiplayer worlds will drift apart.

## Tests

`./tests/run.sh` runs everything in parallel with the JavaScript engine that ships with macOS (about 30 seconds). `tests/units.test.js` checks that every unit fights the way its age looks. `tests/modern.test.js` covers drones, radar, missiles and their Turkish texts. `tests/pace.js` prints how fast computer players develop, which helps when changing balance.
