"""
Small image packs for /machine-upgrade-book (load fast, no Worker).

The page needs only a few frames from two big game atlases:
  hd/laboratory/upgrade_main_ui (1481x996, ~1.4 MB) and hd/common/common_ui (~580 KB + 128 KB plist).
This copies just those frames into compact WebP sheets with matching plists in public/mu-pack/.
Source = our own public/gameres copy. Rerun after a game update: python scripts/build-mu-pack.py
"""
import io, plistlib, re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'public' / 'gameres' / 'hd'
OUT = ROOT / 'public' / 'mu-pack'

PACKS = {
    'upgrade_main_ui': ('laboratory/upgrade_main_ui', [
        'upgrade_main_bg.png', 'upgrade_unit_info.png', 'upgrade_main_rock.png',
        'upgrade_unit_pattern_up.png', 'upgrade_unit_pattern_mid.png', 'upgrade_unit_pattern_bottom.png',
        'upgrade_main_unit_shelf.png', 'upgrade_main_unit_shelf_center.png',
        'upgrade_light_master.png', 'upgrade_light_super.png', 'upgrade_light_ultra.png', 'upgrade_light_legend.png',
        *[f'upgrade_item_{i:02d}.png' for i in range(1, 14)],
    ], 88),
    'common_ui_mu': ('common/common_ui', [
        'com_btn_yellow03.png',
        *[f'level_badge_{k}.png' for k in ('master', 'super', 'ultra', 'legend', 'superlegend')],
    ], 95),
}

nums = lambda s: [int(x) for x in re.findall(r'-?\d+', s)]
PAD = 2

for name, (src, frames, q) in PACKS.items():
    meta = plistlib.load(open(SRC / f'{src}.plist', 'rb'))
    sheet = Image.open(SRC / f'{src}.png').convert('RGBA')
    items = []
    for f in frames:
        fr = meta['frames'][f]
        x, y, w, h = nums(fr['textureRect'])
        rot = fr.get('textureRotated', False)
        sw, sh = (h, w) if rot else (w, h)          # size actually occupied on the sheet
        items.append((f, fr, sheet.crop((x, y, x + sw, y + sh))))
    # simple shelf packing, tallest first, max width 1024
    items.sort(key=lambda t: -t[2].height)
    MAXW, cx, cy, row, W = 1024, PAD, PAD, 0, 0
    pos = {}
    for f, fr, im in items:
        if cx + im.width + PAD > MAXW:
            cx, cy, row = PAD, cy + row + PAD, 0
        pos[f] = (cx, cy)
        cx += im.width + PAD; row = max(row, im.height); W = max(W, cx)
    H = cy + row + PAD
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    new_frames = {}
    for f, fr, im in items:
        px, py = pos[f]
        out.paste(im, (px, py))
        _, _, w, h = nums(fr['textureRect'])
        nf = dict(fr); nf['textureRect'] = f'{{{{{px},{py}}},{{{w},{h}}}}}'
        new_frames[f] = nf
    md = dict(meta['metadata'])
    md['size'] = f'{{{W},{H}}}'
    md['realTextureFileName'] = md['textureFileName'] = f'{name}.webp'
    plistlib.dump({'frames': new_frames, 'metadata': md}, open(OUT / f'{name}.plist', 'wb'))
    out.save(OUT / f'{name}.webp', 'WEBP', quality=q, alpha_quality=100, method=6)
    print(name, (W, H), (OUT / f'{name}.webp').stat().st_size // 1024, 'KB webp,', (OUT / f'{name}.plist').stat().st_size // 1024, 'KB plist')
