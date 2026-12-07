"""Build a single self-contained offline HTML file (double-click to open, no server).

python3 scripts/build_standalone.py [out.html]

Runs `vite build`, then inlines the JS bundle, CSS, the gzipped meshopt-compressed GLB
(base64) and the manifest into one HTML file (<10 MB).
"""
import base64, gzip, json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'dist' / 'sonopelvis_v2.html'

subprocess.run(['npx', 'vite', 'build'], cwd=ROOT, check=True)
dist = ROOT / 'dist'
html = (dist / 'index.html').read_text()

def inline_js(m):
    src = m.group(1)
    js = (dist / src.lstrip('./')).read_text()
    js = re.sub(r'</(script)', r'<\\/\1', js, flags=re.IGNORECASE)
    return f'<script type="module">{js}</script>'

def inline_css(m):
    css = (dist / m.group(1).lstrip('./')).read_text()
    return f'<style>{css}</style>'

models = ROOT / 'public' / 'models'
manifest = json.loads((models / 'hip_v2_manifest.json').read_text())
glb_gz = gzip.compress((models / 'hip_v2.glb').read_bytes(), compresslevel=9)
glb_b64 = base64.b64encode(glb_gz).decode('ascii')
safe_man = json.dumps(manifest, separators=(',', ':')).replace('</script', '<\\/script')
data = f'<script>window.__SP_MANIFEST={safe_man};window.__SP_GLB_GZ_B64="{glb_b64}";</script>'
html = html.replace('</head>\n<body>', '</head>\n<body>\n' + data, 1)

html = re.sub(r'<script type="module" crossorigin src="([^"]+)"></script>', inline_js, html)
html = re.sub(r'<link rel="stylesheet" crossorigin href="([^"]+)">', inline_css, html)
assert 'src="./assets' not in html and 'href="./assets' not in html, 'asset not inlined'

dist_out = dist / 'sonopelvis_v2.html'
dist_out.write_text(html)
if out.resolve() != dist_out.resolve():
    out.write_text(html)
print(f'wrote {out} {out.stat().st_size / 1e6:.2f} MB (glb_gz {len(glb_gz) / 1e6:.2f} MB)')
