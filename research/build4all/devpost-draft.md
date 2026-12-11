# Devpost text — Sonocode
**Tagline:** Learn to code by listening — a free, offline, audio-first coding game for blind and low-vision kids (and everyone with eyes closed).

## Inspiration
Block coding like Scratch is mostly unusable for blind learners, and the main alternative (Code Jumper) needs physical hardware. 2.2 billion people live with some vision impairment (WHO). Kids who can't see should not be locked out of the first CS lesson.

## What it does
Guide a rover to a glowing beacon by writing a program — and *hear* everything. Footsteps pan left/right as the rover moves; the beacon pings like a metal detector (closer = higher, behind = muffled). 9 levels teach sequence, turns, loops, patterns, while, if, and debugging. Eyes-closed mode lets sighted classmates play blind, so one class can learn together.

## How we built it
Vanilla JavaScript ES modules, Web Audio API (all sounds synthesised, no files), Web Speech API, Three.js 3D island, a pure unit-tested interpreter, Service Worker for offline use. Keyboard-only controls, ARIA live regions, high contrast, reduced motion, English / বাংলা / Español / العربية (RTL).

## Challenges
Making audio carry spatial meaning without HRTF hardware; keeping speech and screen readers from talking over each other (Voice toggle); cancelling runs safely when levels change.

## Limitations / next
Not yet tested with blind children; translations are machine-assisted; 9 levels; voices depend on the device. Next: teacher dashboard, level editor, more languages.

## AI & third-party disclosure
Built with Claude (Anthropic) for code, translation and research. Three.js (MIT); fonts Atkinson Hyperlegible, Baloo 2, Noto Sans (SIL OFL).

Links: Live https://shahriarsharif406.github.io/Sonocode/ · Code https://github.com/shahriarsharif406/Sonocode
