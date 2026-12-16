"""Fill the page template with its images. Writes cath-in-3d.html (the page as published) beside this file."""
import base64, json, os
W = os.path.dirname(os.path.abspath(__file__)) + '/'
t = open(W + 'page.tpl.html').read(); im = json.load(open(W + 'imgs.json'))
poster = 'data:image/webp;base64,' + base64.b64encode(open(W + 'poster.webp', 'rb').read()).decode()
t = t.replace('__TODAY__', im['today']).replace('__DRAWING__', im['drawing']).replace('__PASS1__', im['pass1']).replace('__POSTER__', poster)
open(W + 'cath-in-3d.html', 'w').write(t); print(len(t), 'bytes')
