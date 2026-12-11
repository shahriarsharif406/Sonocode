# Sonocode — learn to code by listening

A free, offline, **audio-first coding game** for blind and low-vision learners — and for anyone who wants to try coding with their eyes closed.
Built for the CS4ALL **BUILD 4 ALL** hackathon.

**Play:** https://shahriarsharif406.github.io/Sonocode/ · **Run `node --test tests/` for engine tests; serve `web/` with any static server — no build step, no accounts, no data leaves the device.**

## The problem
Block coding (Scratch, Code.org, Blockly) is mostly inaccessible to blind learners, and the main alternative (Microsoft/APH *Code Jumper*) needs physical hardware. Other barriers: English-only material and constant internet. Sources: `research/build4all/`.

## How it works
Guide a small rover to a glowing beacon by writing a program. Everything is heard:
- **Spatial sound** — footsteps pan across the field as the rover moves; the beacon *pings* (left/right = pan, closer = higher pitch, behind = muffled) like a metal detector.
- **9 levels, real CS concepts** — sequence → turns → obstacles → **loops** → patterns → **while** → **if** → **debugging** (fix a buggy program by listening).
- **Keyboard only** (F L R O W I E, Enter, Space…), screen-reader friendly (ARIA live regions) or built-in speech.
- **Eyes-closed mode** — sighted classmates play blind: same game, same class.
- **4 languages** (English, বাংলা, Español, العربية with RTL), **works offline** (PWA), high-contrast mode, reduced-motion support.
- Error localisation: when the rover bumps a wall it tells you *which instruction* failed.

## Tech
Vanilla JS (ES modules) · Web Audio API (all sounds synthesised, no audio files) · Web Speech API · Three.js (3D island, vendored) · Service Worker · Atkinson Hyperlegible + Baloo 2 fonts (self-hosted). Interpreter in `web/engine.js` is pure and unit-testable.

## AI & third-party disclosure
Built with the help of **Claude (Anthropic)** for code, translations and research. Libraries: Three.js (MIT). Fonts: Atkinson Hyperlegible, Baloo 2, Noto Sans Bengali/Arabic (SIL OFL). Translations (bn/es/ar) were machine-assisted and should be reviewed by native speakers.

## Limitations / next
Not yet tested with blind children; voices depend on the device's speech engine; 9 levels only; no level editor.

MIT License.
