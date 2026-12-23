"""把出勤檔包成打開就有資料的單一網頁：python build.py 出勤檔  → data/出勤驗算_含資料.html（含個資，git 已忽略）"""
import base64, json, pathlib, re, sys

root = pathlib.Path(__file__).parent
src = pathlib.Path(sys.argv[1])
html = (root / 'index.html').read_text('utf-8')


def inline(m):
    code = (root / m[1]).read_text('utf-8')
    return '<script>' + re.sub(r'</(script)', r'<\\/\1', code, flags=re.I) + '</script>'


html = re.sub(r'<script src="([^"?]+)(?:\?[^"]*)?"></script>', inline, html)
data = json.dumps({'name': src.name, 'b64': base64.b64encode(src.read_bytes()).decode()}, ensure_ascii=False)
html = html.replace('<!--PRELOAD-->', f'<script>window.PRELOAD={data}</script>')
out = root / 'data' / '出勤驗算_含資料.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, 'utf-8')
print(out)
