"""Record the source revisions and background frames used by the lobby."""
import hashlib
import json
from pathlib import Path
import plistlib
import re
from urllib.request import Request, urlopen

animation_files = ("sam", "plist", "png")
folders = {
    "main_home_bg": ("plist", "png"),
    "h_menu_mainstage": animation_files,
    "h_menu_obj_01": animation_files,
    "h_menu_gacha": animation_files,
}
versions = {}
frames = []
for folder, extensions in folders.items():
    for ext in extensions:
        path = f"{folder}/{folder}.{ext}"
        request = Request("https://rangers.lerico.net/res/" + path, headers={"User-Agent": "Mozilla/5.0"})
        with urlopen(request, timeout=30) as response:
            data = response.read()
        if ext == "png" and not data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError(f"Invalid PNG: {path}")
        if ext == "sam" and not data.startswith(b"MAS."):
            raise ValueError(f"Invalid SAM: {path}")
        versions[path] = hashlib.sha256(data).hexdigest()[:16]
        if ext == "plist":
            sprites = plistlib.loads(data)["frames"]
            if folder == "main_home_bg":
                for name, frame in sorted(sprites.items()):
                    match = re.fullmatch(r"intro_myhome_(bg\d+|vignetting)\.png", name)
                    if match:
                        x, y, w, h = map(int, re.findall(r"-?\d+", frame["textureRect"]))
                        if frame.get("textureRotated"):
                            raise ValueError(f"Rotated lobby background: {name}")
                        frames.append(dict(label=match[1], x=x, y=y, w=w, h=h))
if not any(frame["label"] == "bg02" for frame in frames):
    raise ValueError("Default lobby frame missing")
target = Path(__file__).resolve().parents[1] / "src/app/lobby/scene-assets.json"
target.write_text(json.dumps(dict(versions=versions, frames=frames), indent=2) + "\n", encoding="utf-8")
