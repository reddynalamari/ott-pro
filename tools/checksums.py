"""Write a SHA-256 integrity list for release contents."""
import hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with (root/'SHA256SUMS.txt').open('w',encoding='utf-8',newline='\n') as out:
    for p in sorted(root.rglob('*')):
        if p.is_file() and p.name!='SHA256SUMS.txt' and '__pycache__' not in p.parts and '.git' not in p.parts:
            out.write(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.relative_to(root).as_posix()+'\n')

