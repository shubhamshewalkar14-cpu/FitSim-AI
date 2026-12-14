# Animations Directory (`public/models/animations/`)

Place standalone exercise animation `.glb` files here (for example: `barbell_squat.glb`, `push_up.glb`, `bicep_curl.glb`, `shoulder_press.glb`, `lunges.glb`, `bench_press.glb`, etc.).

Each `.glb` should contain one looping `AnimationClip` (30 FPS, quaternion tracks) matching `animationNames` in `public/models/manifest.json`. The FitSim `skeletonRetargeting` module automatically maps Mixamo, Blender Rigify, MakeHuman, and glTF Humanoid bone names onto the active male/female avatar skeleton.
