"""Build OTT-Pro.exe from an x64 Visual Studio developer prompt or MinGW-w64."""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WIN = ROOT / 'windows'
def run(*args):
    subprocess.run([str(v) for v in args], cwd=WIN, check=True)

def build(folder):
    import sys
    subprocess.run([sys.executable, str(ROOT / 'tools' / 'config.py')], check=True)
    obj=folder/'resource.res'
    output=ROOT/'OTT-Pro.exe'
    if os.name=='nt' and shutil.which('cl'):
        run('rc','/nologo','/fo'+str(obj),'ottpro.rc')
        run('cl','/nologo','/EHsc','/std:c++17','/MT','/O2','/DUNICODE','/D_UNICODE',
            '/D_WIN32_WINNT=0x0A00','/Isdk','/Fo'+str(folder/'main.obj'),'/Fe'+str(output),
            'main.cpp',obj,'/link','/SUBSYSTEM:WINDOWS','/DYNAMICBASE','/NXCOMPAT','/HIGHENTROPYVA',
            'ole32.lib','uuid.lib','shell32.lib','dwmapi.lib','gdi32.lib','user32.lib')
    else:
        prefix='x86_64-w64-mingw32-'
        compiler=shutil.which(prefix+'g++') or shutil.which(prefix+'g++-posix')
        if not compiler: raise SystemExit("Use an x64 Visual Studio developer prompt or install MinGW-w64.")
        preprocessor=shutil.which(prefix+'gcc') or shutil.which(prefix+'gcc-posix')
        # Microsoft's include uses Windows casing. MinGW on Linux uses lowercase.
        if os.name!='nt':
            (folder/'EventToken.h').write_text('#include <eventtoken.h>\n')
        run(prefix+'windres','--preprocessor='+preprocessor,'--preprocessor-arg=-E','--preprocessor-arg=-xc',
            'ottpro.rc','-O','coff','-o',obj)
        run(compiler,'-D_WIN32_WINNT=0x0A00','-DUNICODE','-D_UNICODE','-municode','-std=c++17',
            '-mwindows','-s','-Os','-static','-Wl,--nxcompat,--dynamicbase,--high-entropy-va',
            '-I'+str(folder),'-Isdk','main.cpp',obj,'-o',output,
            '-lole32','-luuid','-lshell32','-ldwmapi','-lgdi32','-luser32')
    print('Built',output)

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        build(Path(tmp))

