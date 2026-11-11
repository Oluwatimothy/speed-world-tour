# SPEED: World Tour Run

A mobile-first 3D lane runner celebrating IShowSpeed's world tour. Sprint through **Tokyo, Rio, Lagos and London**, backflip over barriers, slide under banners, dodge taxis, danfos and double-deckers, and outrun the crowd of fans chasing you with their phones out. A live-stream overlay (viewer count, reactive chat, gifted subs) rides on top of the run.

Fan-made tribute. Not affiliated with or endorsed by IShowSpeed.

## Controls

| Action | Mobile | Desktop |
| --- | --- | --- |
| Switch lane | swipe left / right | ← → or A D |
| Backflip (jump) | swipe up | ↑, W or Space |
| Slide / dive | swipe down | ↓ or S |
| SEWEY mode | tap the ⚽ button when full | E or Shift |
| Pause | ❚❚ button | Esc or P |

## How it plays

- **Footballs** score points, build the combo multiplier (x1 to x5) and fill the SEWEY meter.
- **SEWEY mode** (25 balls): gold aura, a spin celebration, a speed boost, a ball magnet, and you smash through anything for 6 seconds.
- **Barriers and banners** make you stumble, and the fans surge in. Stumble again while they're close and they catch you (selfie time). Running head-first into a vehicle ends the run.
- **Cities** change every 820 m, each with its own sky, traffic, props, banner and chat. After London the tour loops faster.
- The first run includes a three-step slow-motion tutorial.

Everything (models, textures, music, SFX) is generated in code. There are no external art or audio assets.

## Project layout

```
src/core/          the game (TypeScript + three.js), shared by both hosts
src/main.ts        standalone web host (Vite → Vercel)
sandbox/src/game.ts  Sandbox Studio host: SpeedRunNode (GameClass) drives the core inside the engine
scripts/sandbox-export.mjs  copies the game into a Sandbox Studio project
```

## Web build (Vercel)

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs dist/
```

Vercel auto-detects Vite: build command `npm run build`, output `dist`.

Test helpers: `?autopilot` lets a bot play (useful for capturing trailer footage). `?d=1650` starts at a given distance (for example, Lagos).

## Publishing on The Sandbox

1. Install Sandbox Studio (from sandbox.game) and sign in.
2. **Create New → Empty** template, name it `speed-world-tour`.
3. From this repo: `npm run sandbox:export -- "<path to that Studio project>"`. Or copy `sandbox/src/game.ts` over the project's `src/game.ts` and copy `src/core/` to `<project>/src/core/` by hand.
4. In the Studio project folder run `pnpm build`, then in Studio press **Build Project** (Ctrl/Cmd+B) and **Play** to check it.
5. **Ctrl/Cmd+S**, then use the cloud **Upload** button → *Create a New Game*.
6. Home → **Yours** → edit the game: name, description, tags, and thumbnail (`public/thumbnail.png`). Turn **Published** on and save. The play URL is the bounty game link.
