# AI Motion Studio 1.0 RC14 — Motion Curves / Anime.js integration

RC14 builds on RC13. No changes to character assets, body proportions, skeleton, IK/FK, contact tracks, or independent studio ownership. Project schema remains 2; RC14 adds eight string values for easing. Older releases do not understand those new values.

## Use immediately

Run `python3 -m http.server 8000` in this folder and open http://localhost:8000/ (or index-webgpu.html). As in RC13, Three.js needs its existing CDN access. The new local fallback easing functions do not need Anime.js or any additional CDN.

In Animation Studio, choose the incoming ease at a key, use Graph Editor, or open the segment curve panel to set easing on the motion scope. In Camera Studio, the same curve panel changes only camera keys. Character Studio has no timeline editing. The camera used to inspect animation remains independent. Sine, Quad, Quart, Expo, Bounce and two Spring presets are available. Spring and Bounce can overshoot/reverse motion; use with care on anatomical limits or planted feet. This is easing, not a new rigid-body solver. For Anime presets the graph plots the curve without misleading Bézier handles. Legacy Bézier editing remains available. For new camera curves distance and lens remain positive and elevation is bounded.

## Activate actual Anime.js 5.0.0

Requires Node 22 and access to npm. Inside this folder:

```sh
npm install
npm run anime:setup
npm test
```

The generator imports Anime.js from npm (exact pin 5.0.0), samples the eight curves via `animate`/`seek` on a numeric target with autoplay disabled, and writes `anime-curves.generated.js` atomically. It normalizes spring to the existing segment interval; no extra timers, duration changes or Three.js adapter ownership. The browser, workers, CLI, exports and graph share the resulting lookup module. Restart/reload the app, and publish that generated file along with the rest of the folder if using GitHub Pages. No node_modules needs to be published. The segment panel reports the current source. The distribution includes the fallback stub, not the npm library. The fallback Spring/Bounce curves are locally implemented approximations; installing Anime.js may slightly change intermediate samples for projects that already use these new presets. For reproducibility, distribute the same generated file with the project deployment and do not switch curve providers mid-project. To restore fallback, restore the stub from this ZIP. Existing legacy curves are unchanged regardless of provider.

Why not replace the engine with Anime.js timelines? Studio already has deterministic sampling, independent camera/character editing, contact and IK constraints, worker export and frame-level seek. Using Anime.js to supply normalized curves avoids competing clocks or transforms. This release does not integrate the Anime.js visual editor or Three.js adapter.

## Verification

`npm test` / `node --test tests/*.test.mjs`: 36/36 passed with local fallback (see TEST-RESULTS-RC14.txt). Includes legacy tests, new exact key endpoints, no timing change, distinct camera/motion tracks, schema/HTML wiring and camera bounds. The real Anime.js installation/generator was not executed: registry DNS unavailable. The script passes Node syntax checks, but actual Anime.js API runtime and browser/WebGL/WebGPU UI are unverified. No FPS improvement is claimed.

References: https://github.com/juliangarnier/anime/releases/tag/v5.0.0 ; https://animejs.com/documentation/easings/ ; https://animejs.com/documentation/easings/spring/ . Anime.js is MIT; its package contains its license when installed.
