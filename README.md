# VNXY PET WORLD 🐾

A browser-based 3D cyber pet playground by VNXYTech. Bring your own GLB/GLTF character and explore neon habitats.

**Current release: v0.5.0**

## Features
- Responsive 3D scene with orbit camera, lighting and cyber habitat.
- Import `.glb` or `.gltf` characters (80 MB limit).
- Imported pets are saved locally in browser IndexedDB; the collection is available on the same device/browser.
- Switch between saved companions without re-uploading.
- Free-roam mode: pets wander around the habitat; models with walk/run clips use their included glTF animation when available.
- Three habitat areas: Neon Sanctuary, Crystal Garden and Nebula Ridge.
- Neon, Aurora and Sunset visual themes.
- Feed, play, sleep, pet and jump interactions with care stats.
- Choose a companion personality label: Curious, Playful or Calm.
- Click the floating habitat crystal to collect energy shards.
- Companion Bond XP and a five-interaction daily quest.
- Automatic model scaling, centering and floor alignment.
- Pet follows mouse or touch movement across the habitat floor.
- Hunger, energy and happiness gradually change over time; offline time is accounted for when returning.
- Clickable orange food orb and purple play toy inside the 3D habitat.
- Game progress (care stats, bond XP, quest progress, shards, personality, theme and area) is saved locally in IndexedDB.

## Run locally
`npm install`
`npm run dev`

## Production build
`npm run build`

## Notes
- Pet files stay in this browser's local storage; they are not uploaded to a server or synced across devices.
- Free-roam uses a smooth movement path. Character-specific walk/run animation plays only when the imported model contains a compatible animation clip; otherwise the model moves without a leg-cycle animation.
- GLTF files that reference external texture files may need to be packaged as GLB or supplied with their assets.
- Stack: React, Vite, TypeScript, Three.js, React Three Fiber and Drei.
