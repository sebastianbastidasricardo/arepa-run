# Arepa Run

A small night delivery game for the browser. Pick up hot arepas, cross the city on a scooter and deliver them before the clock runs out. Passing close to cars refills your boost, so the risky line is also the fast one.

**[Play it in your browser](https://sebastianbastidasricardo.github.io/arepa-run/)**

Built for the Ultimate AI Game Hackathon by PROYECT X.

## Play

| Action | Keyboard | Phone |
|---|---|---|
| Ride and steer | WASD or arrows | Hold a finger where you want to go |
| Boost | Space | Boost button |
| Pause / sound | P / M | |

- Every delivery adds time and raises the combo, up to x8.
- A crash costs 4 seconds and resets the combo.
- Each delivery adds traffic and shortens the time bonus, so every run ends.
- Parks are shortcuts, but grass is slow.

## Run it locally

You need Node 20 or newer. There is nothing to install.

```
npm start        # then open http://localhost:5180
npm test         # rules, city and traffic tests
npm run balance  # a bot plays 20 seeds and prints the results
```

Add `?seed=20` to the address to play the same city again.

## How AI was used

| Tool | Model | What it did |
|---|---|---|
| Claude Code | Claude Opus 5.6 | Proposed the game idea, wrote the code, customer lines, music pattern, tests and this README, and checked the game in a browser |

Sebastian Bastidas Ricardo chose to enter, set the scope (a small game that meets the rules) and directed the work.

AI was used to build the game. The game does not call an AI model while you play: the traffic follows written rules, and the city comes from a seeded generator. That keeps it free and fast.

The balance bot is part of the AI workflow. It gave measured run lengths, so the difficulty was not a guess.

## How it is built

Plain JavaScript modules and Canvas 2D, with no engine, library, image or audio file.

| File | Job |
|---|---|
| `src/config.js` | All balance numbers |
| `src/game.js` | The rules. No canvas, sound or page access, so tests and the bot can run it |
| `src/city.js`, `src/traffic.js`, `src/player.js` | City and collisions, cars, scooter handling |
| `src/render.js`, `src/audio.js`, `src/input.js` | Drawing, synthesised sound, keyboard and touch |
| `src/main.js` | Connects everything and runs the rules at a fixed 60 steps per second |

## Rights

The code, art, text and sound were made for this game. No asset comes from another game. Nothing was reused from earlier projects. MIT license.
