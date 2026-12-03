# AI Motion Studio 1.0 RC3 — Maximum / Long Timeline

Derived from RC2, retains JSON schema v2, original demos, and WebGL editor. RC3 is not a stable release or GPU certification.

## Start

Unzip and serve the `meochano2` directory over HTTPS or localhost (e.g. `python3 -m http.server 8000`). Open `index.html` for the normal Three r160 WebGL editor. Open `index-webgpu.html` for the separate experimental Three r180 entry. Use the normal entry if the experimental entry has compatibility problems. Both use the same project format. Save a JSON checkpoint before large edits. Browser dependencies still use CDNs, as in RC2.

## Long timeline and configurable memory budget

- Removed 600-second scene-duration cap from project resize, retime, motion insertion, key authoring and schema. Scene duration must be finite, positive, and representable as a safe integer frame count.
- Shared scoped bake for smart tools and Motion Polish; studio tools use the same writer. Constant and linear boundary segments remain sparse; nonlinear boundary segments are sampled to preserve original frame values. Preset-derived digits may require broader sampling. A two-hour sparse project with a one-second edit was tested; this is not a two-hour fully baked performance benchmark.
- Frame/sample, output-key, actor-frame and clip budgets are adjustable under Studio → Performance & Recovery. Defaults: 120,000 samples; 3,000,000 keys; 24,000 actor-frames; 120 clips. Maximum preset: 360,000 samples, 12,000,000 keys, 120,000 actor-frames, 600 clips. Values can be changed. These are workload guards, not guarantees of available memory. Apply the preset before running a task. Prefer Eco on low-RAM systems.
- Some algorithms inherently process the entire timeline (camera compilation, root warp, auto contacts, balance, full export). They use budgets rather than the former fixed 3,600/72,000 frame caps. Large exports are still assembled in memory, and browser/ZIP format limitations apply. Do not assume unlimited resources. Other feature-specific constraints (FPS, joint limits, collision tolerances, pin count, file size, clip length) remain where needed.
- Added exact playhead time entry (Enter), 20/60-minute timeline presets, pixel-binned lane marks, and undo memory trimming (96 MiB approximate serialized history budget, at least one undo retained). Export JSON and use IndexedDB checkpoints for large projects. LocalStorage autosave may still exceed browser quota.
- Removed 60-second import/capture limit from landmark processing, subject to sample budget; video analysis is still single-person MediaPipe and on the main thread. Multi-person landmark JSON remains separate.

## Rigid-body physics (experimental)

Studio → Active Ragdoll → Rigid-body · Rapier WASM. Retains old lightweight solver as separate button. Rapier compat 0.17.3 is loaded on demand via jsDelivr; needs network. Each body joint has rigid body + approximate capsule/sphere collider, adjacent spherical joints, gravity, friction, CCD, PD orientation torque drive, recovery, and kinematic obstacle/other-actor bodies. Configurable solver iterations (1–64) and step rate (30–480 Hz). Bake produces editable skeleton Euler tracks. Pose reconstruction clamps joint limits and projects ground; this is not guaranteed to reproduce the exact physics bodies. Prop colliders use initial box size; scaling, mesh collision, simultaneous dynamic actors, physical joint angle constraints in the actual solver and attached-object dynamics are not complete. Existing pins must be released first. No silent switch if WASM fails; use old ragdoll button. Rapier WASM itself was not available in the test environment.

## Full-scene WebGPU preview (experimental)

Separate `index-webgpu.html` uses Three r180 core and WebGPURenderer; enable Studio → Performance & Recovery → WebGPU 3D, turn on 3D mode, then play. GPU renderer attempts full scene mesh rendering including skinned meshes, texture-based materials and lights. Custom GLSL objects and WebGL-owned environment/render-target textures are temporarily excluded; lens, outlines, guides, editing, quad views and recording/export retain WebGL. A separate GPU camera avoids changing the editor camera projection. Initialization failure, device loss and runtime error return to WebGL. Native Rig WebGPU from RC2 also retained; its buffer ceiling is derived from actual device limits instead of a fixed vertex count. Hardware/browser/CDN path not validated here. Experimental entry may require further r180 migration fixes.

References: https://threejs.org/manual/en/webgpurenderer.html ; https://rapier.rs/docs/user_guides/javascript/joints/ ; https://rapier.rs/docs/user_guides/javascript/rigid_bodies/

## Test

`node --test tests/*.test.mjs` — 19 test files, all passed in Node 22. Test explicitly replaced former expectation of rejecting 601 seconds with accepting it, and rejects Infinity. Added long timeline, selected range, key budget, motor math and renderer disposal tests. Chromium static DOM test passed workspace search, collapse, presets and width control. CDN DNS blocked; actual Three scene, Rapier WASM, WebGPU hardware and Safari remain untested. See TEST-RESULTS-RC3.txt.
