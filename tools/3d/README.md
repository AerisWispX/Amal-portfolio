# Rebuilding the 3D assets

These scripts produced `assets/3d/*.js`. You don't need them to run the site, only to change the models.

Setup (in any folder): `npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp`

1. `bash grab.sh https://quaternius.itch.io/universal-animation-library <outdir>` downloads a free Quaternius pack. Do the same for `universal-animation-library-2`.
2. `node merge.mjs UAL1_Standard.glb UAL2_Standard.glb hero_raw.glb` keeps the clips listed in `KEEP1` / `KEEP2` and merges them onto one skeleton.
3. `node slim.mjs hero_raw.glb hero.glb meshopt` drops tracks that never move and compresses the file (about 5 MB down to 0.55 MB).
4. `node fslim.mjs Mannequin_F.glb female.glb` compresses the female mannequin.
5. `node prop.mjs model_1k.gltf out.glb <texture px> <keep ratio>` prepares a Poly Haven model: WebP textures, fewer triangles, meshopt compression.
6. `python glb2js.py out.glb <name> ../../assets/3d/<name>.js` wraps the file as base64 so it loads from `file://`.
