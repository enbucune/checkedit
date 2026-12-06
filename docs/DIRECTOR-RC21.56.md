# AI Motion Studio RC21.56 — Choreography Director

Built on RC21.55 Dragon Cave Cinematic. No changes to project schema v2 or rendering/character pipeline. New command layer is shared by browser and CLI. It reuses the existing IK, live pin, quaternion blend and bounded root correction solvers. Existing commands remain available.

## Test in browser
Deploy the repository with GitHub Pages reading `docs/`. Open Bảng JSON → Combo AI mẫu → Kiểm tra → Nạp vào cảnh. The sample replaces the scene only when loaded. It is a 16 s duel with the Ultra cave. Or import `samples/director-cave.project.json` directly to skip re-solving. The project uses standard Studio rigs; names/descriptions do not import custom meshes.

## New API
See `huong-dan-gpt.md` B3a and `director-catalog.json`. The GPT guide button copies the runtime catalog after the prose guide so the AI can access supported joint names and motions. `combo` uses 1–16 sequential unarmed beats and retries distances up to ±10 cm. It rejects edits that overlap existing future keys or live pins for participating characters and preserves camera tracks. It verifies each prior impact after the full sequence, and rolls back on failure. `pin` verifies full-weight sampled targets. `blend` uses scoped quaternion interpolation. `repair` is bounded root avoidance, not a general physics solver. `audit` reports sampled capsule/box collisions.

## Limitations
- No general balance solver, new facial rig, full-body motion retargeting redesign, arbitrary simultaneous combat, or cloth/hair simulation was added. Existing functions are retained.
- Combo spacing is conservative and produces discrete attacks, not fast uninterrupted cinematic combos. No guaranteed environmental clearance; inspect the final scene report. Pin error is sampled, not a continuous proof. Root avoidance may be unable to repair when feet/contact are locked.
- The example's command execution and core motion report passed with zero errors and four FOOT_SCUFF warnings. Keep these warnings visible. No browser rendering verification.
- This release keeps the original `previs/` unchanged. Deploy the `docs/` site as before. No CDN assets are newly required.

## Regression test result
`npm test`: 227/227 passed (including 7 director tests). Browser module-map and guide regression tests passed.
