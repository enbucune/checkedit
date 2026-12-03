# RC12 — Independent Studios

Built on RC11 (itself based on RC10). Both HTML entry points use the same engine and workspace code.

- Character Studio owns reusable character and environment/prop asset definitions. Existing scene characters are linked to library IDs without changing actor IDs, root transforms, motion tracks or camera keys. Explicit save updates linked characters. Fixed a load-wrapper bug that discarded the `syncLibrary:false` option and could overwrite an edited character with stale storage.
- Animation Studio exposes motion tools and motion keys only, including grouped timeline and segment controls. Its free viewport is not derived from shot keys and cannot switch to the film camera. Camera keys are not displayed in the motion lane, marker list or detailed timeline.
- Camera Studio exposes shot camera, lens, camera-specific key controls, camera-only timeline and camera tools. The subject picker only chooses the target for framing/follow. The former head-look animation tool is moved out of Camera Studio. The film camera cannot switch into the animation viewport. Manual camera key save via K or the camera button.
- One project clock and duration. Workspace switches keep the playhead. Change shared duration with existing keys kept; shorter durations that would remove data are rejected. Local key/segment edits remain scoped. Unsaved drafts must be saved or discarded before switching. Undo/redo only in the workspace that made the latest edit. Cross-workspace pending worker results are invalidated.
- Existing renderer, project schema, FK/IK, camera interpolation and export pipelines remain; no new face/clothing mesh editor, per-limb anatomy, or guarantee of contact-preserving retarget after body scale changes. Existing saved projects and assets still use browser-local library storage.

Verification: existing Node tests plus dedicated workspace-boundary tests. The CDN cannot be resolved in the execution environment, so actual browser 3D interactions and WebGPU were not verified. Test results are included. Open through an HTTP server with CDN access (e.g. `python -m http.server 8000`).
