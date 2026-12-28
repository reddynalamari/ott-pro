"""Check offline artwork, platform packaging, safe build contents, and asset parity."""
from collections import Counter
from pathlib import Path
from struct import unpack_from
import zipfile
import json
import re

root=Path(__file__).resolve().parents[1]
web=root/'web'
text=(web/'catalog.js').read_text(encoding='utf8')
data=json.loads(text.split('const STARTER = ')[1].strip()[:-1])
assert len(data)==len({m['id'] for m in data})
for item in data:
    key=item['id']
    assert re.fullmatch(r'([mt][0-9]+|sample)',key)
    for suffix in ['.jpg','-wide.jpg']+(['-logo.png'] if item['logo'] else []):
        p=web/'art'/(key+suffix)
        assert p.exists(),p
        assert p.read_bytes().startswith(b'\x89PNG' if suffix.endswith('png') else b'\xff\xd8'),p
print('Catalogue',len(data),'including the short',dict(Counter(m['lang'] for m in data)))
assets={'assets/'+p.relative_to(web).as_posix():p.read_bytes() for p in web.rglob('*') if p.is_file()}
for name in ['OTT-Pro-Android.apk','OTT-Pro-TV.apk']:
    with zipfile.ZipFile(root/name) as apk:
        assert not apk.testzip()
        assert 'classes.dex' in apk.namelist()
        assert set(a for a in apk.namelist() if a.startswith('assets/'))==set(assets)
        for key,value in assets.items():
            assert apk.read(key)==value,key
        assert apk.getinfo('assets/art/afterglow.mp4').compress_type==zipfile.ZIP_STORED
        assert not any(n.startswith('lib/') for n in apk.namelist())
        print(name,'contains all',len(assets),'assets with matching bytes.')
for name in ['OTT-Pro.exe','WebView2Loader.dll']:
    b=(root/name).read_bytes()
    off=unpack_from('<I',b,60)[0]
    assert b[off:off+4]==b'PE\0\0'
    assert unpack_from('<H',b,off+4)[0]==0x8664
    if name.endswith('.exe'):
        assert unpack_from('<H',b,off+24+68)[0]==2
        flags=unpack_from('<H',b,off+24+70)[0]
        assert flags & 0x160==0x160
    print(name,'is a Windows x64 binary.')
assert not [p for p in root.rglob('*') if p.suffix in {'.p12','.key','.pass','.jks','.keystore','.env'}]
print('Package checks passed.')
