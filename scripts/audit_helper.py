import sys, os, glob, re, subprocess
from PIL import Image, ImageDraw

mode = sys.argv[1]
if mode == 'checkjs':
    for html_path in sys.argv[2:]:
        txt = open(html_path, 'r', encoding='utf-8').read()
        scripts = re.findall(r'<script[^>]*type=["\']module["\'][^>]*>(.*?)</script>', txt, re.S)
        assert scripts, f'No module script in {html_path}'
        tmp = html_path + '.check.mjs'
        open(tmp, 'w', encoding='utf-8').write(scripts[-1])
        try:
            r = subprocess.run(['node', '--check', tmp], capture_output=True, text=True)
            if r.returncode != 0:
                print(f'FAIL {os.path.basename(html_path)}:\n{r.stderr}')
                sys.exit(1)
            print(f'SYNTAX_OK {os.path.basename(html_path)}')
        finally:
            if os.path.exists(tmp):
                os.remove(tmp)
elif mode == 'stitch':
    folder, out_path, cols = sys.argv[2], sys.argv[3], int(sys.argv[4])
    pattern = sys.argv[5] if len(sys.argv) > 5 else 'shot_*.jpg'
    files = sorted(glob.glob(os.path.join(folder, pattern)))
    if not files:
        files = sorted([f for f in glob.glob(os.path.join(folder, '[0-9][0-9]_*.jpg'))])
    if not files:
        files = sorted([f for f in glob.glob(os.path.join(folder, '[0-9][0-9]_*.png'))])
    if not files:
        print(f'WARN: no files matching {pattern} in {folder}; available:', os.listdir(folder)[:10])
        sys.exit(0)
    tw, th, bar = 360, 640, 26
    rows = (len(files) + cols - 1) // cols
    canvas = Image.new('RGB', (cols * tw, rows * (th + bar)), (15, 23, 42))
    dr = ImageDraw.Draw(canvas)
    for i, fp in enumerate(files):
        r, c = divmod(i, cols)
        im = Image.open(fp).convert('RGB').resize((tw, th), Image.Resampling.LANCZOS)
        x0, y0 = c * tw, r * (th + bar)
        dr.text((x0 + 8, y0 + 6), os.path.splitext(os.path.basename(fp))[0], fill=(226, 232, 240))
        canvas.paste(im, (x0, y0 + bar))
    canvas.save(out_path, optimize=True)
    print(f'STITCHED {len(files)} tiles -> {out_path} ({os.path.getsize(out_path)//1024} KB)')
