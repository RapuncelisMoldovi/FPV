from collections import Counter
from pathlib import Path
import re

path = Path(r"C:\Users\Istomin\Documents\Kimi\Workspaces\FPV\content-map.md")
text = path.read_text(encoding="utf-8")
lesson_rows = re.findall(r"^\| ([A-F]\d{2}\.\d{2}) \|(.+)$", text, flags=re.MULTILINE)
ids = [item[0] for item in lesson_rows]
duplicates = [key for key, count in Counter(ids).items() if count > 1]
releases = Counter()
for lesson_id, row in lesson_rows:
    match = re.search(r"\| (MVP|R2|R3|BACKLOG) /", row)
    if not match:
        raise ValueError(f"Missing release/status: {lesson_id}")
    releases[match.group(1)] += 1

for document, maximum in (("V", 42), ("S", 96)):
    for match in re.finditer(rf"\b{document}, ([0-9, –]+)", text):
        for number in re.findall(r"\d+", match.group(1)):
            if not 1 <= int(number) <= maximum:
                raise ValueError(f"Invalid page {document}, {number}")

if duplicates:
    raise ValueError(f"Duplicate lesson IDs: {duplicates}")

print(f"Lessons: {len(ids)}")
print("Releases:", dict(releases))
print(f"Defect rules: {len(re.findall(r'^\| [A-Z][A-Z-]+ \|', text, flags=re.MULTILINE))}")
print(f"File size: {path.stat().st_size} bytes")
print("Validation: OK")
