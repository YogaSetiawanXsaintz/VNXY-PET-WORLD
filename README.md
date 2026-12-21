# VNXY PET WORLD 🐾

A browser-based 3D cyber pet playground by VNXYTech. Bring your own GLB/GLTF character and interact with it in a neon habitat.

## MVP features
- Responsive 3D scene with orbit camera, lighting and cyber habitat.
- Import a local `.glb` or `.gltf` character (80 MB limit).
- Imported model is saved in browser IndexedDB on the current device.
- Starter demo pet when no custom model is loaded.
- Feed, play, sleep and pet interactions with simple care stats.
- Uses existing glTF animations when available; falls back to a gentle display motion.

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Notes
- Model files stay in this browser's local storage; they are not uploaded to a server.
- GLTF files that reference external texture files may need to be packaged as GLB or supplied with their assets.
- This is the first MVP foundation. Progress/stat persistence, richer pet animation and world expansion are planned next.
- Stack: React, Vite, TypeScript, Three.js, React Three Fiber, Drei.
