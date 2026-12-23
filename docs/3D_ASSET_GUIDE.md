# FitSim skeletal asset pipeline

The [runtime manifest](../frontend/public/models/manifest.json) selects the male or female character and the exact exercise clip. Both GLBs contain 19 skeletal actions, textures, clothing, a barbell and two dumbbells. The bench is a [separate fixed prop](../frontend/src/components/simulation/EquipmentModel.tsx). [Machine equipment](../frontend/src/components/simulation/Machine.tsx) follows the same targets as the [additional motion bake](../frontend/scripts/extended-motions.mjs). No additional download is needed for these demonstrations. A missing, incompatible or differently named action produces written guidance, not a stand-in animation.

## Reproduce the bundled GLBs

The [asset notices](../frontend/public/ASSET_NOTICES.md) distinguish the character data from the generator code, gym props and FitSim-authored actions. Keep the notices with redistributed builds.

The [Ara 3D Gen](https://github.com/olatunde85/3d-gen) exporter uses [MakeHuman-derived CC0 character assets and permits commercial and noncommercial use of exported characters](https://github.com/olatunde85/3d-gen/blob/dffcad4e301f887a38b9631360f476deb87a7da3/scripts/ASSETS_LICENSE.txt). The exercise exports do not use the unrelated CMU motions named there. The exporter is an offline authoring tool, not an application dependency. Preserve the asset provenance in the manifest.

From the repository root, with the frontend's locked dependencies installed, run the following in PowerShell. The export uses the two tracked clothing and physique presets. The second command **overwrites both bundled GLBs**. Keep any hand-edited versions separately before regenerating. The raw exports in the temporary test-results directory are not deliverables; Playwright may clear them.

```powershell
npm.cmd exec --yes --ignore-scripts --package=ara3d@0.29.1 -- ara3d export --params frontend/scripts/male.json --params frontend/scripts/female.json --animations barbell_squat,push_up,plank,dumbbell_curl --detail medium --out frontend/test-results/training
node frontend/scripts/prepare-athletes.mjs frontend/test-results/training
npm.cmd --prefix frontend run test:rigs
node frontend/scripts/export-catalog.mjs --check
npm.cmd --prefix frontend run audit:models
```

The input files are `Athletic_man.glb` and `Athletic_woman.glb`. [Preparation](../frontend/scripts/prepare-athletes.mjs) removes unused facial morphs and repacks binary views. [Baking](../frontend/scripts/bake-workouts.mjs) samples the target skeleton, applies the grip and support constraints, builds the custom bench press plus fourteen additional exercise-specific clips, makes quaternion signs continuous and stores constant channels at their endpoints. A nonzero audit for missing professional reviews is expected until there is real evidence.

## Author an additional action in Blender

1. **Work on a copy.** File → Import → glTF 2.0; import one bundled GLB into a clean scene. Use metric units, scale 1, frame rate 30 fps. Keep its armature, skin weights, rest transforms, joint names and prop joints. In Blender the floor is Z=0; the glTF exporter converts to Y up. Do not apply the current pose as the rest pose.
2. In the Dope Sheet → Action Editor, create a new armature action. For example use `HammerCurl_Cycle` for hammer curl. Confirm the case against the [exercise catalogue](../frontend/src/data/exercises.ts). Set animated pose bones to Quaternion (WXYZ). Keep the pelvis/root centered unless translation is intrinsic to the movement.
3. In a separate control rig or non-exporting collection, create world-locked contact empties and elbow/knee poles. For each grounded foot or hand, constrain the lower leg or forearm using IK, chain length 2, stretch off, with its corresponding pole. Match foot rotations to the floor. Constrain each dumbbell to its grip, or drive both wrists from two grip targets on one rigid bar. Keep support furniture stationary. Check the mesh surface as well as the joint centers. The included weight joints use exporter-specific scales; preserve their keyed scale and hide unused weights.
4. For a four-second cycle key frames 1, 19, 55, 71, 107 and 121 (start, onset, turnaround, end of pause, return and loop seam). Copy the exact start pose to the last frame. Use clamped curves, inspect every transition and check for quaternion flips. For a hold, key the *same* posture on frames 1 and 901; do not add an artificial repetition. Author phase instructions and normalized boundaries matching the action.
5. On a duplicate export armature, select all deform, root and required prop bones. Pose → Animation → Bake Action: frame step 1, Visual Keying on, Clear Constraints on for the duplicate only, Bake Data = Pose. Verify the baked action with the control collection disabled. Inspect front, side, rear and oblique views, including ground penetration, grip, equipment clearance and loop seam. Repeat on the other athlete; alias retargeting alone cannot reconcile arbitrary rest axes or limb lengths.
6. File → Export → glTF 2.0, GLB, selected objects, +Y Up, skinning, animation sampling every frame. Use Actions for a combined file or export only the active action for a standalone clip. Reimport into a clean scene and check action names. Test in **Import your own 3D assets** in the studio. Use self-contained GLBs; a browser blob URL cannot resolve a folder of sidecar textures.
7. For a standalone action, place e.g. `hammer_curl.glb` in [animations](../frontend/public/models/animations/) and add an exercise entry with path `/models/animations/hammer_curl.glb`, exact animation names, compatible skeleton, camera framing, phase times, socket attachments and verified license. For per-rig actions embed them in both [avatars](../frontend/public/models/avatars/), set `embedded: true` and leave the external path empty. Update the catalogue, optional legacy index, equipment visibility rules, and motion-specific tests together. Do not mark an action available before testing it.
8. Run the rig, unit and browser tests and obtain a qualified review. Attach actual review evidence per the [validation workflow](VALIDATION_WORKFLOW.md). Map muscle highlights only to explicitly segmented skinned regions or named material slots; never to the entire body or garment.

The runtime requires a skinned hierarchy with core joints, plausible scale (0.8–2.4 m), finite ordered keyframes, nonzero duration and at least 80% track matching. It supports exact names and common Mixamo, Rigify and MakeHuman aliases with limited hip translation scaling. These are compatibility tests, not evidence of correct technique.
