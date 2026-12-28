"""Build standalone single-file OTT-Pro.exe (embeds WebView2Loader.dll and web/)."""
import hashlib
import os
import shutil
import struct
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WIN = ROOT / 'windows'


def run(*args):
    subprocess.run([str(v) for v in args], cwd=WIN, check=True)


def write_bundle(dest: Path):
    """Pack WebView2Loader.dll and all web/* assets into a single RCDATA blob."""
    entries = []
    loader = ROOT / 'WebView2Loader.dll'
    if not loader.is_file():
        raise SystemExit('Missing WebView2Loader.dll next to tools/.')
    entries.append(('WebView2Loader.dll', loader.read_bytes()))
    web_dir = ROOT / 'web'
    for p in sorted(web_dir.rglob('*')):
        if p.is_file():
            rel = 'web/' + p.relative_to(web_dir).as_posix()
            entries.append((rel, p.read_bytes()))

    payload = bytearray()
    payload += struct.pack('<I', len(entries))
    for rel, data in entries:
        rb = rel.encode('utf-8')
        payload += struct.pack('<IQ', len(rb), len(data))
        payload += rb
        payload += data
    digest = hashlib.sha256(payload).hexdigest()[:16].encode('ascii')
    # Header: magic "OTTP" + 16-char hex version tag + payload
    dest.write_bytes(b'OTTP' + digest + payload)
    print(f'Bundled {len(entries)} files ({len(payload) / (1024 * 1024):.2f} MB) into standalone EXE')


def build(folder: Path):
    import sys
    subprocess.run([sys.executable, str(ROOT / 'tools' / 'config.py')], check=True)
    bundle = folder / 'bundle.bin'
    write_bundle(bundle)
    rc_file = folder / 'bundle.rc'
    rc_content = (WIN / 'ottpro.rc').read_text(encoding='utf-8')
    rc_content = rc_content.replace('"ott.ico"', '"' + (WIN / 'ott.ico').as_posix() + '"')
    rc_content += '\n201 RCDATA "' + bundle.as_posix() + '"\n'
    rc_file.write_text(rc_content, encoding='utf-8')

    obj = folder / 'resource.res'
    output = ROOT / 'OTT-Pro.exe'
    if os.name == 'nt' and shutil.which('cl'):
        run('rc', '/nologo', '/fo' + str(obj), str(rc_file))
        run(
            'cl', '/nologo', '/EHsc', '/std:c++17', '/MT', '/O2', '/DUNICODE', '/D_UNICODE',
            '/D_WIN32_WINNT=0x0A00', '/Isdk', '/Fo' + str(folder / 'main.obj'), '/Fe' + str(output),
            'main.cpp', obj, '/link', '/SUBSYSTEM:WINDOWS', '/DYNAMICBASE', '/NXCOMPAT', '/HIGHENTROPYVA',
            'ole32.lib', 'uuid.lib', 'shell32.lib', 'dwmapi.lib', 'gdi32.lib', 'user32.lib',
        )
    else:
        prefix = 'x86_64-w64-mingw32-'
        compiler = shutil.which(prefix + 'g++') or shutil.which(prefix + 'g++-posix')
        if not compiler:
            raise SystemExit("Use an x64 Visual Studio developer prompt or install MinGW-w64.")
        preprocessor = shutil.which(prefix + 'gcc') or shutil.which(prefix + 'gcc-posix')
        if os.name != 'nt':
            (folder / 'EventToken.h').write_text('#include <eventtoken.h>\n')
        run(
            prefix + 'windres', '--preprocessor=' + preprocessor, '--preprocessor-arg=-E',
            '--preprocessor-arg=-xc', str(rc_file), '-O', 'coff', '-o', obj,
        )
        run(
            compiler, '-D_WIN32_WINNT=0x0A00', '-DUNICODE', '-D_UNICODE', '-municode', '-std=c++17',
            '-mwindows', '-s', '-Os', '-static', '-Wl,--nxcompat,--dynamicbase,--high-entropy-va',
            '-I' + str(folder), '-Isdk', 'main.cpp', obj, '-o', output,
            '-lole32', '-luuid', '-lshell32', '-ldwmapi', '-lgdi32', '-luser32',
        )
    print('Built', output)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        build(Path(tmp))

