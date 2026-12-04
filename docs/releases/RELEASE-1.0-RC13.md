# v1.0 RC13 – Character Proportions

- Character Studio: 13 independent **symmetric** body proportion controls (50–150%), with local preview, reset, and save. The total body scale remains separate. Applies to the built-in mannequin rig, not imported GLB/FBX meshes.
- Save synchronizes linked character instances using the existing library ID; actor IDs, root/key tracks, duration and camera keys are not rewritten. Old projects without proportions default to 100%.
- A shared anatomy calculation drives mannequin offsets and shape dimensions, core FK, runtime IK, BVH/GLB and metric inspection. Neutral hips height follows the sum of thigh and shin lengths. Runtime foot reach uses actual limb lengths; planted-foot targets are recomputed from the resized pose at contact onset; explicit world-space pin targets remain unchanged. Unreachable targets are not guaranteed to be met, and existing animation authored without pins is not automatically retargeted to old world positions.
- RC12 studio separation retained. No pose or camera key editor added to Character Studio.
- Node regression: 31/31 passed; JS syntax checks passed. Browser GPU and live rendering not verified: CDN DNS lookup unavailable. Physics/ragdoll tuning and arbitrary imported mesh deformation are not included.

Start using the same HTTP server / GitHub Pages workflow as RC12; open index.html or index-webgpu.html. In Character Studio select a character, adjust percentages, then Save. Switch to Animation Studio to see the linked rig update.
