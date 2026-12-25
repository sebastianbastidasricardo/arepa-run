# Arepa Run

![A courier on a red scooter escapes four police cars at night](cover.jpg)

A 3D delivery game for the browser. Pick up hot arepas, cross the city on a scooter and deliver more than Tito, a rival driven by a small neural network, before the clock runs out. The police want you off the road, and the longer you last, the more of them come. Passing close to cars refills your boost, so the risky line is also the fast one.

**[Play it in your browser](https://sebastianbastidasricardo.github.io/arepa-run/)**

Built for the Ultimate AI Game Hackathon by PROYECT X.

## Play

| Action | Keyboard | Phone |
|---|---|---|
| Ride and steer | WASD or arrows | Hold a finger where you want to go |
| Boost | Space | Boost button |
| See what the police are thinking | V | AI view button |
| Pause / sound | P / M | |

The clock waits until you move, and short hints teach the first delivery.

- Every delivery adds time and raises the combo, up to x8.
- A crash costs 2 seconds, resets the combo and damages the scooter. It smokes, then burns, then explodes.
- **Police:** stars grow with time and crashes, up to five stars and six patrols. Lead them into traffic to wreck them for points.
- **Helicopter:** it arrives at four stars. Stay in its light and it drops a flare where you are heading. The flare also wrecks patrols, so you can use it against them.
- **Missions:** one short goal at a time, like delivering twice without a crash. Each one pays 15 coins, 200 points and 4 seconds.
- **Power-ups:** super chili (smash through everything), black coffee (slow city), coin magnet, kitchen smoke (lose the police) and toolbox (repair).
- **Coins** add score and buy vehicles in the garage, where each one turns in 3D with its speed, strength and grip: a cargo trike, dune buggy, street racer and food truck. Each one trades something, like speed for strength. An extra life for the next run costs 80 coins, and a rare one lies on the street.
- **Landscapes:** the old town sits between a red canyon, a palm coast, cold highlands and a rain forest.
- **A gentle start:** the first three orders are close by, streets are quieter and the police take longer to notice you.
- Each delivery adds traffic and shortens the time bonus, so every run ends.
- Every third delivery you choose one of three upgrades.
- A run starts at sunset, crosses the night and reaches the morning.
- After four deliveries it starts to rain now and then, and the streets get slippery.
- Parks are shortcuts, but grass is slow.
- **City of the day** gives everyone the same city and orders on the same date, with the standard scooter and no bought life.

## Run it locally

You need Node 20 or newer. There is nothing to install.

```
npm start        # then open http://localhost:5180
npm test         # rules, city and traffic tests
npm run balance       # two bots play 40 cities and print the results
npm run train         # evolves the rival again (about 1 minute)
npm run train:police  # evolves the police again (about 3 minutes)
```

Add `?seed=20` to the address to play the same city again, or `?flat` for the light 2D version. Browsers without WebGL2 get that version by themselves.

## How AI was used

| Tool | Model | What it did |
|---|---|---|
| Claude Code | Claude Opus 5.6 | Proposed the game idea, wrote the code, the 3D engine and its shaders, the logo and cover scene, customer lines, music pattern, tests and this README, and checked the game in a browser |

Sebastian Bastidas Ricardo set the scope and directed the work.

### In the game: Tito

Tito's scooter is steered by a neural network with 10 inputs, 8 hidden units and 3 outputs (115 weights). It runs in your browser, with no server, API key or cost.

- **What it sees:** the direction to its next corner, its speed and boost, and where the most threatening car will be 0.15, 0.4 and 0.75 seconds from now.
- **What it decides:** how far to swerve, when to brake and when to boost. An ordinary route planner chooses the streets.
- **How it learned:** `tools/train.js` lets a crowd of versions ride the real game, keeps the best quarter and repeats. A finished pickup or delivery is worth 1 point, and a crash costs 0.6.

Result on 60 cities that were not used in training, per minute of riding:

| Rider | Pickups and deliveries | Crashes |
|---|---|---|
| Route planner alone | 9.47 | 4.78 |
| With the trained network | 9.33 | 2.70 |

It crashes 44% less and is about as fast. The first attempt only tied with the route planner, because it saw where cars were, not where they were going. Training is random, so a new run gives slightly different numbers.

In the game Tito starts relaxed and gets more acceleration with each of your deliveries and with your lead, up to 6% less than yours. He gets no upgrades. He was trained without police or power-ups, and the patrols only chase you.

### In the game: the police

Every patrol is driven by a second network with 13 inputs, 10 hidden units and 3 outputs (173 weights).

- **What it sees:** the direction and distance to you, how you move compared with it, its own speed, the nearest other patrol, and the same car predictions that Tito gets.
- **What it decides:** how far ahead of you to aim, how much to swerve, and when to brake. Street routes and top speed are still written rules.
- **How it learned:** each version chases a rider for a minute. A ram is worth 1 point, and a patrol lost in traffic costs 0.5. Half of the riders are careful and half are reckless.

Result on 120 cities that were not used in training, per minute, against a rider who cannot be wrecked:

| Police | Rams | Patrols lost in traffic |
|---|---|---|
| Written chase | 12.82 | 4.43 |
| Trained network | 14.14 | 2.00 |

It rams 10% more and loses 55% fewer patrols. The gain in training score was 2.53 points, with a standard error of 0.57. New weights are saved only when the gain is clear.

**AI view:** press V to see each patrol's decision drawn on the street, with where it is heading and whether it is cutting you off, swerving or braking. It reads the three outputs of the network. It opens by itself for a few seconds when the first patrol of a run arrives.

On the home screen, Tito's network rides your vehicle through the real game.

### In the workflow

Bots play 40 cities after each balance change, so the difficulty is measured and not guessed. This showed that the first food truck was far too strong.

It also exposed a mistake. The first bot had perfect reflexes, so the game was balanced for a robot. A second bot now rides more like a person: it only presses keys fully, changes them every 0.15 seconds, sees cars 0.3 seconds late and stops to look around at each new order. The start was then made gentler:

| Casual bot, scooter | Before | After |
|---|---|---|
| Deliveries | 3.5 | 5.7 |
| Beats Tito | 3% | 45% |
| Reaches the rain | 43% | 98% |
| Meets the helicopter | 20% | 45% |

It is still a simulation, not a test with real players.

## Interface

Every screen has one main button, and the 3D city is always visible behind it. The home screen is a live chase, the garage is a real street, and the camera glides from the menu into the run. The layout was checked at computer and phone sizes, and it respects the reduced motion setting.

| Home | Garage | Result |
|---|---|---|
| ![Home screen with the logo, a riding courier and a Play button](docs/home.jpg) | ![A street racer turning in the garage with its speed, strength and grip](docs/garage.jpg) | ![Result screen: you 7, Tito 5](docs/result.jpg) |

## How it is built

Plain JavaScript modules and WebGL2, with no engine or library. Models, textures and sounds are made by code.

Each frame has four steps: a shadow map from the sun or moon; the city with street lamps and up to 16 moving lights; fire, smoke and glows; then bloom and film-like colours. Everything solid is an instance of 11 small meshes, so the whole city takes about 20 draw calls. On a Radeon RX 580 a 1920 x 1080 frame took 11.6 ms. Slower computers automatically get fewer pixels.

| File | Job |
|---|---|
| `src/config.js` | All balance numbers |
| `src/game.js` | The rules. No canvas, sound or page access, so tests and the bot can run it |
| `src/city.js`, `src/traffic.js`, `src/player.js` | City and collisions, cars, scooter handling |
| `src/courier.js`, `src/upgrades.js` | Orders and crashes, shared by you and Tito; upgrades |
| `src/helicopter.js`, `src/missions.js` | Search light and flares; short goals and rewards |
| `src/police.js`, `src/loot.js`, `src/garage.js` | Patrols and stars; Coins and power-ups; vehicles and extra life |
| `src/brain.js`, `src/cop-brain.js`, `src/route.js` | Tito's network, the police network and the route planner |
| `src/coach.js`, `src/ending.js` | First-ride hints; words for the end of a run |
| `src/zones.js` | Landscapes |
| `src/three-d/gl.js`, `src/three-d/shaders.js` | WebGL2 layer and meshes; materials, light and bloom |
| `src/three-d/models.js`, `src/three-d/sky.js`, `src/three-d/effects.js` | City, plants and vehicles; time of day; fire, smoke and explosions |
| `src/three-d/render3d.js`, `src/overlay.js` | One frame of the game; map, arrow and labels on top |
| `src/render.js`, `src/effects.js`, `src/scenery.js` | The light 2D version |
| `tools/cover.html` | Stages the cover picture with the real engine |
| `src/audio.js`, `src/input.js` | Synthesised sound; keyboard and touch |
| `src/screens.js`, `src/hud.js`, `src/icons.js` | Menus and garage; what you see while riding; icons drawn for this game |
| `src/showroom.js`, `src/store.js` | The quiet street behind the garage; what the browser remembers |
| `src/main.js` | Connects everything and runs the rules at a fixed 60 steps per second |

## Rights

The code, art, text and sound were made for this game. No asset comes from another game. Nothing was reused from earlier projects. MIT license.
