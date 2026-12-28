"""Build a local target selection preview without dependencies or remote assets."""
from pathlib import Path
from base64 import b64encode
root=Path(__file__).resolve().parents[1]
html=(root/'web/duet.html').read_text(encoding='utf8')
for code in ('D01',):
    img=(root/f'art/cards/{code}.png').read_bytes()
    assert img.startswith(b'\x89PNG') and html.count('@@'+code+'@@')==1
    html=html.replace('@@'+code+'@@','data:image/png;base64,'+b64encode(img).decode('ascii'))
(root/'晚音与留白-窗边回信.html').write_text(html,encoding='utf8')
