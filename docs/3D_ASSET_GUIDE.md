# 3D Asset Creation, Rigging, Retargeting & GLB Pipeline Guide

FitSim AI implements a production-ready skeletal animation engine (`GlbProductionAvatar` + `SimulationAssetLoader` + `skeletonRetargeting` + `animationValidator`) driven by `THREE.SkinnedMesh`, `THREE.Skeleton`, and `THREE.AnimationMixer`.

When external `.glb` avatar/animation files are not present under `frontend/public/models/`, FitSim AI automatically falls back to the clearly labeled **Fallback Procedural Mannequin** (`ProceduralDemoAvatar`).

---

## 1. Reusable Asset Directory Structure

```text
frontend/public/models/
├── manifest.json                  # Central registry: paths, bone compatibility, sockets, muscles, licenses
├── avatars/
│   ├── male_athlete.glb           # Rigged male SkinnedMesh GLB
│   └── female_athlete.glb         # Rigged female SkinnedMesh GLB
├── animations/
│   ├── barbell_squat.glb          # Standalone exercise animation GLBs
│   ├── push_up.glb
│   ├── bicep_curl.glb
│   ├── shoulder_press.glb
│   └── lunges.glb                 # ...plus any of the 19 exercises
└── equipment/
    ├── olympic_barbell.glb        # Optional PBR equipment props
    ├── dumbbell.glb
    └── flat_bench.glb
```

---

## 2. Step-by-Step: Importing Realistic Avatars from MakeHuman / MPFB2 (CC0)

1. Install **MakeHuman** (or the **MPFB2** Blender add-on) — generates anatomically proportioned male and female human meshes under **CC0** licensing.
2. Create an athletic male body and athletic female body (with fitted gym apparel/mesh).
3. Under **Rigging**, select **Game Engine** or **Mixamo / Default** armature (ensure `1 unit = 1 meter`, standing on `Z = 0`, facing `+Y` in Blender).
4. **Optional Muscle Mesh Highlights**: Separate or assign distinct material slots/mesh names matching `muscleMeshMappings` in `public/models/manifest.json` (`chest`, `back`, `shoulders`, `biceps`, `triceps`, `forearms`, `abdominals`, `quadriceps`, `hamstrings`, `glutes`, `calves`). `MuscleHighlightLayer` blends `#B5F23D` / `#4ADE80` emissive highlights non-destructively onto PBR materials.
5. Verify materials use **Principled BSDF** (exports to glTF `MeshStandardMaterial` PBR with roughness/normal maps).
6. Export from Blender via **File → Export → glTF 2.0 (.glb)**:
   - Format: **glTF Binary (.glb)**
   - Include: **Selected Objects** (Armature + Skinned Meshes)
   - Transform: **+Y Up** checked
   - Mesh: **Apply Modifiers** checked (keep vertex skin weights intact)
   - Compression: Optional **Draco** compression (`DRACOLoader` is enabled in `SimulationAssetLoader.tsx`).
7. Save as:
   - `frontend/public/models/avatars/male_athlete.glb`
   - `frontend/public/models/avatars/female_athlete.glb`

---

## 3. Step-by-Step: Importing & Exporting Exercise Animations from Mixamo or Blender

### Option A: Mixamo Workflow
1. Upload your rigged character (`.fbx` or `.obj`) to Mixamo (or choose a Mixamo character you are licensed to use in your project).
2. Search for exercise motions (e.g., *Air Squat*, *Push Up*, *Bicep Curl*, *Overhead Press*, *Lunges*).
3. Trim to a clean single repetition cycle and download as **FBX Binary (.fbx)** **Without Skin** (or With Skin if exporting a combined avatar+clip `.glb`) at **30 FPS**.
4. Import the `.fbx` into Blender, verify `Root`/`Hips` stays centered on `X = 0, Z = 0` without sideways drift, and check foot contact at `Z = 0`.
5. Export via **File → Export → glTF 2.0 (.glb)** with **Animations → Export Animations** enabled.
6. Save into `frontend/public/models/animations/<exercise_snake_case>.glb` (e.g. `barbell_squat.glb`).

### Option B: Custom Blender Keyframe Animation (Rigify)
1. Use a clean humanoid armature (Rigify `DEF-*` deform bones or Mixamo hierarchy).
2. Set timeline to **30 FPS** and keyframe **Quaternion (`WXYZ`)** rotations cleanly across `0%–100%` matching the `movementPhases` in `public/models/manifest.json`.
3. Name the Blender Action to match `animationNames` in `public/models/manifest.json` (e.g. `BarbellSquat_Cycle`).
4. Bake NLA strips and export `.glb` (`+Y Up`).

---

## 4. Automatic Retargeting & Runtime Validation

`SimulationAssetLoader.tsx` automatically:
1. Checks `public/models/manifest.json`.
2. Loads the selected `male` or `female` avatar `.glb` using `GLTFLoader` + `DRACOLoader` and `SkeletonUtils.clone`.
3. Loads the exercise `.glb` from `public/models/animations/` (or uses an embedded clip inside the avatar `.glb`).
4. Runs `retargetAnimationClip()` (`src/engine/skeletonRetargeting.ts`), which maps **Mixamo (`mixamorig:*`)**, **Blender Rigify (`DEF-*`)**, **MakeHuman (`pelvis`, `upperarm_L`, `calf_R`)**, and **glTF Humanoid** bone names onto the target avatar skeleton while scaling root `Hips` height proportions.
5. Runs `validateAvatarAndAnimation()` (`src/engine/animationValidator.ts`), verifying:
   - Presence of `THREE.SkinnedMesh` and `THREE.Skeleton` (`>= 10` bones)
   - Core humanoid bones mapped
   - Bounding height sanity (`0.8m – 2.4m`)
   - Non-zero clip duration and `>= 35%` bone track binding ratio
6. Attaches equipment props (`olympic_barbell`, `dumbbell`) directly to avatar bone sockets (`Spine2`, `LeftHand`, `RightHand`) defined in `equipmentAttachments`.

---

## 5. Testing or Replacing Avatars Without Copying Files

In `/simulation/:id` (**3D Workout Simulation Studio**), use the **Local Rigged GLB Asset Tester** card below the viewport to upload any local `.glb` avatar and/or `.glb` exercise animation directly in the browser. The validation banner immediately reports `SkinnedMesh` count, bone count, retargeted tracks, and any missing bone/clip warnings.

To permanently add or replace avatars:
1. Drop your `.glb` file into `frontend/public/models/avatars/` (e.g. `custom_athlete.glb`).
2. Update `avatars.male.modelPath` or `avatars.female.modelPath` (and `licensing`) in `frontend/public/models/manifest.json`.
3. Reload `/simulation/:id` and toggle `Male` / `Female` in the viewport bar.
