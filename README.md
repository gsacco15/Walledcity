# The Girl Who Keeps the Pigeons

A first-person story game set in Kowloon Walled City, 14 January 1987. You are a postman with one letter left and no address on it. It runs in the browser with Three.js: desktop, touch, gamepad or a WebXR headset.

## Play

```
python3 -m http.server 8000
```

Open <http://localhost:8000>. A web server is needed because the game loads its own files. VR needs `localhost` or HTTPS.

| | Walk | Look | Use | Torch | Show the way | Hurry |
|---|---|---|---|---|---|---|
| Keyboard | WASD | mouse | E or click | F | H | Shift |
| Touch | left thumb | right thumb | tap | button | button | |
| Gamepad | left stick | right stick | A | Y | X | press left stick |
| VR | left stick | head, right stick turns | trigger | grip | right stick up | |

`Esc` opens the menu: look speed, volume, subtitles, head movement. The game remembers how far you got.

## How it is built

- `src/city.js` models the block with the primitives in `src/kit.js`; `src/protos.js` holds repeated parts.
- `tools/bake.cpp` is a small path tracer. It bakes lightmaps, a light volume and per-cell visibility into `assets/bake`. `src/shaders.js` and `src/engine.js` render with them.
- `src/fx.js` (steam, dust, drips, tubes that struggle to start), `src/life.js` (fish, bead curtains, sparks, meters, insects), `src/tv.js` (televisions, radios, a playable arcade machine), `src/people.js` (the cast and the neighbours), `src/creatures.js` (pigeons, the jet).
- `src/story.js` is the script and waypoints, `src/game.js` the player and story logic, `src/audio.js` the spatial sound.

`node tools/build_site.mjs <out dir>` copies the game with its assets gathered into a few JSON packs, for hosts that limit file types or counts.

After changing geometry or lights in `city.js`, bake again. `tools/bake.mjs` lists its arguments; it needs `sharp`.

People are full 3D bodies. `src/people.js` poses them every frame in code (no motion capture): it solves knees, elbows, hands and feet from targets, so they can sit, work, talk, turn, walk and climb stairs. Mouths follow the loudness of the voice recordings. Neighbours wander the street, the alleys and the stairs along `WAYS` in `src/story.js`.

`python3 tools/people.py <data dir> tools/portraits [ids...]` rebuilds `assets/people` from the MakeHuman data in the npm package `ara3d-data`. `tools/cast.py` says who wears what.

## Credits

- Props, surfaces and sky: [Poly Haven](https://polyhaven.com) (CC0)
- [three.js](https://threejs.org) (MIT)
- Bodies, clothes, hair and skins: [MakeHuman](http://www.makehumancommunity.org) data (CC0)
- Voices, music, sound effects, portraits and laundry photographs: generated with ElevenLabs
- Inspired by Sherman Waffle's Kowloon Walled City breakdown on gamesartist.co.uk. No assets from it are used.

The characters and the story are fictional.
