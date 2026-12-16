"""Turn a .glb into one JSON glTF with its buffer inline (the page host serves .json, not .glb)."""
import base64, json, struct, sys
f = open(sys.argv[1], 'rb'); f.read(12); n, _ = struct.unpack('<I4s', f.read(8)); j = json.loads(f.read(n)); m, _ = struct.unpack('<I4s', f.read(8)); b = f.read(m)
j['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(b[:j['buffers'][0]['byteLength']]).decode()
open(sys.argv[2], 'w').write(json.dumps(j, separators=(',', ':')))
