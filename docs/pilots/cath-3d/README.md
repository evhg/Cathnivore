# 3D Cath pilot (owner chat, 2026-12-16)

A test of one question: can we get a rigged, animated 3D Cath for the browser from our own 2D art, with free
tools only? Answer: yes, end to end. She does not yet look better than the code-built Cath in NIGHT SHIFT, so
nothing here is wired into a game or the site.

Result: `out/cath-rig.glb` (0.8 MB, 13,272 triangles, 17 bones, clips `Idle` 4 s and `Wave` 3 s). `out/cath-wave.webp`
shows the wave as played by Three.js.

## The chain

| Step | Script | In | Out |
| --- | --- | --- | --- |
| 1. Arms-out drawing | `make-drawing.sh` (`apose.patch`, `rasterise.cjs`, `square.py`) | `shared/cath/` | `out/apose-crop.png`, `out/apose-sq.png` |
| 2. Shape | `generate.py` | `apose-sq.png` | `out/trellis-raw.glb` |
| 3. Our art back on, clean-up | `retex.py` | raw GLB + `apose-crop.png` | a `.blend` and a texture |
| 4. Skeleton, weights, animation, export | `rig.py` | the `.blend` | `cath-rig.glb` |
| 5. Look | `look.py`, `render.py`, `viewer/` | | stills, a Three.js page |

```
python3 -m venv venv && venv/bin/pip install pillow numpy gradio_client bpy     # bpy is Blender 5.0 as a module
PYTHON=venv/bin/python docs/pilots/cath-3d/make-drawing.sh
venv/bin/python -I docs/pilots/cath-3d/generate.py out/apose-sq.png out/trellis-raw.glb 23    # last value: seed
venv/bin/python -I docs/pilots/cath-3d/retex.py out/trellis-raw.glb out/apose-crop.png work/cath
venv/bin/python -I docs/pilots/cath-3d/rig.py work/cath.blend work/cath-rig
```

## What each step does, and why

1. **Drawing.** `apose.patch` adds an `apose` arm pose to a temporary copy of `shared/cath/cath.ts` (the repo's
   file is not changed): arms out and clear of the coat, a torso without the built-in upper arms, a straight hem,
   no rim light, a neutral stance. Arms that touch the body come out fused; a hem notch that shows the gap between
   the legs comes out as a hole; a rim light comes out as a cream stripe. The patch is against `cath.ts` at
   `82d4a7948` and will need redoing when that drawing code moves.
2. **Shape.** The `trellis-community/TRELLIS` Space on Hugging Face (`/generate_and_extract_glb`, 12 + 12 steps,
   `mesh_simplify` 0.9, 2048 px texture). It runs on free ZeroGPU quota: each call asks for 120 s, the anonymous
   quota is zero, so the session needs a Hugging Face token saved as a network secret for
   `trellis-community-trellis.hf.space` (the token is never in this repo). Seed 23 gave the kept mesh; seed 7 on an
   earlier drawing had holes in the coat.
3. **Re-texture** (`retex.py`). The generator's own colours lose her face (dots for eyes) and paint the unseen side
   near-black. So: scale to 1.7 m, stretch a leg the generator left short of the hem, fit the drawing to the front
   silhouette (whole figure, then the head on its own), and bake a new texture: the drawing on every texel that
   faces the front and is visible from it, our palette (hair brown, cloth charcoal) elsewhere, skin under the chin,
   and every UV island padded outward.
4. **Rig** (`rig.py`). Joints are measured on the mesh (arm lines by PCA, legs are separate parts). Weights are
   painted by rule: height bands for hips, spine, chest, neck and head, a distance-along-the-arm split for upper
   arm, forearm and hand, height bands per leg. Bone heat was not tried: generated meshes usually break it. Two
   actions are keyed every 2 frames at 30 fps and exported as NLA tracks.
5. **Viewer.** `viewer/page.tpl.html` + `viewer/build.py` make the page that was published as an Artifact for the
   owner (model loaded as JSON glTF, see `viewer/glb-to-json.py`). `viewer/test.html` + `viewer/shoot.cjs` are the
   frame-capture harness (serve the folder with `three/` copied from `node_modules/three` and the model as `cath.glb`).

## Verdict

Works: recognisably Cath from the front and three-quarter view (the face is our drawing on a real head); real 3D
all round (arms, legs, long back hair, belted coat); skeleton and clips play in Three.js; free and repeatable.

Does not yet: reads as a vinyl doll (short arms and thin legs are the 2D proportions); the face is painted on (no
blink, no mouth, flat profile); a dark tuft at the hairline where the generator modelled the leaf clip; a hard
shadow under the chin; mitten hands; the shoulder pinches when the arm lifts; coat and hair do not move.

What a third pass needs: a drawing made for 3D (front, side and back views, longer limbs) and a multi-view
generator (`tencent/Hunyuan3D-2mv` was running); a clean-up of hands and hairline; separate eyes and mouth so the
face can move; bones for the coat and the hair.

Also tried: `tencent/Hunyuan3D-2` (shape works, its texture step was broken on the day), first pass with clasped
hands (a statue: arms fused, flat back). No paid service was used.
