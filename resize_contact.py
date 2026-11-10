from pathlib import Path
from PIL import Image

root = Path(r"C:\Users\Istomin\Documents\Kimi\Workspaces\FPV\method2_visual")
source = root / "contact-sheet.png"
target = root / "contact-sheet-small.jpg"
with Image.open(source) as image:
    image = image.convert("RGB")
    image.thumbnail((1800, 18000))
    image.save(target, "JPEG", quality=75, optimize=True)
print(target)
print(target.stat().st_size)
