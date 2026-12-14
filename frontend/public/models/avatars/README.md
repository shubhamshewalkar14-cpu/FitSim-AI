# Avatars Directory (`public/models/avatars/`)

Place rigged humanoid avatar GLB files here:
- `male_athlete.glb`
- `female_athlete.glb`

Requirements:
- Contains at least one `SkinnedMesh` bound to a humanoid `Skeleton`
- `+Y` up, `1 unit = 1 meter`, standing at `(0, 0, 0)` facing `+Z`
- Compatible bone hierarchy: Mixamo (`mixamorig:*`), Blender Rigify Deform (`DEF-*`), MakeHuman MPFB2 (`pelvis`, `spine01`, ...), or standard glTF Humanoid (`Hips`, `Spine`, ...)
- Physically based materials (`MeshStandardMaterial`)
- Optional named muscle meshes (`chest`, `quadriceps`, `glutes`, etc.) for automatic highlight targeting

See `docs/3D_ASSET_GUIDE.md` for step-by-step Blender, MakeHuman, and Mixamo instructions.
