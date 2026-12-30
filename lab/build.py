"""Build an offline file without network access or npm."""
from pathlib import Path

root = Path(__file__).resolve().parent
out = root.parent / 'dist' / 'Reasoning-Lab.html'
out.parent.mkdir(exist_ok=True)
html = (root/'index.html').read_text()
for marker, filename in [('STYLE','style.css'), ('SAMPLES','samples.json'), ('APP','app.js')]:
    html = html.replace(f'/*{marker}*/', (root/filename).read_text().replace('</script', r'<\/script'))
out.write_text(html)
print(out)
