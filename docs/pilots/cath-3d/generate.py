import sys, shutil, json
from gradio_client import Client, handle_file
img, out = sys.argv[1], sys.argv[2]
c = Client("trellis-community/TRELLIS", verbose=False)
print(c.view_api(return_format="str")[:3000] if False else "connected", flush=True)
c.predict(api_name="/start_session")
pre = c.predict(image=handle_file(img), api_name="/preprocess_image")
print("pre", pre, flush=True)
src = pre if isinstance(pre, str) else (pre.get('path') if isinstance(pre, dict) else pre[0])
r = c.predict(image=handle_file(src), multiimages=[], seed=int(sys.argv[3]), ss_guidance_strength=7.5, ss_sampling_steps=12,
              slat_guidance_strength=3, slat_sampling_steps=12, multiimage_algo="stochastic",
              mesh_simplify=0.9, texture_size=2048, api_name="/generate_and_extract_glb")
print("result", r, flush=True)
glb = [x for x in (r if isinstance(r,(list,tuple)) else [r]) if isinstance(x,str) and x.endswith('.glb')]
shutil.copy(glb[0], out); print("saved", out)
