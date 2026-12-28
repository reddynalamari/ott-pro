"""Small dependency-free Android build using Java 17+ and official Android SDK 35."""
import os, shutil, zipfile, subprocess as sp, tempfile, secrets, base64, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from config import load_dotenv
DOTENV=load_dotenv(ROOT/'.env')
SDK=Path(os.getenv("ANDROID_HOME",os.getenv("ANDROID_SDK_ROOT",str(Path.home()/"Android"/"Sdk"))))
TOOLS=Path(os.getenv("BUILD_TOOLS",SDK/"build-tools"/"35.0.0")).resolve()
JAR=Path(os.getenv("ANDROID_JAR",SDK/"platforms"/"android-35"/"android.jar")).resolve()
KEY=Path(os.getenv("OTTPRO_KEYSTORE",Path.home()/".ottpro-build"/"personal.p12")).resolve()
passfile=KEY.with_suffix(".pass")
suffix=".exe" if os.name=="nt" else ""
def run(*a):
    sp.run(list(map(str,a)),check=True)
def env_or_dotenv(name):
    return os.environ.get(name) or DOTENV.get(name,'')
def sign(path,out):
    tmp_ks=None
    ks=KEY
    ks_pass=os.environ.get('OTTPRO_PASS') or env_or_dotenv('KEYSTORE_PASSWORD')
    alias=os.environ.get('OTTPRO_ALIAS') or env_or_dotenv('KEY_ALIAS')
    key_pass=os.environ.get('OTTPRO_KEY_PASS') or env_or_dotenv('KEY_PASSWORD')
    if not os.environ.get('OTTPRO_KEYSTORE') and env_or_dotenv('KEYSTORE_BASE64'):
        fd=tempfile.NamedTemporaryFile(suffix='.jks',delete=False)
        fd.write(base64.b64decode(env_or_dotenv('KEYSTORE_BASE64')))
        fd.close()
        tmp_ks=Path(fd.name)
        ks=tmp_ks
    try:
        if not ks_pass:
            if not passfile.exists():
                if ks.exists():raise RuntimeError("Set OTTPRO_PASS or KEYSTORE_PASSWORD for the existing signing keystore.")
                ks.parent.mkdir(parents=True,exist_ok=True)
                with open(passfile,'x') as f:
                    passfile.chmod(0o600)
                    f.write(secrets.token_urlsafe(32))
            ks_pass=passfile.read_text().strip()
        os.environ['OTTPRO_PASS']=ks_pass
        if not ks.exists():
            ks.parent.mkdir(parents=True,exist_ok=True)
            run('keytool','-genkeypair','-keystore',ks,'-alias','ottpro','-keyalg','RSA','-keysize','3072',
                '-validity','10000','-dname','CN=OTT Pro Personal Build','-storetype','PKCS12','-storepass:env','OTTPRO_PASS')
        signer=['java','-jar',TOOLS/'lib'/'apksigner.jar','sign','--ks',ks,'--ks-pass','env:OTTPRO_PASS']
        if alias:
            signer+=['--ks-key-alias',alias]
        if key_pass:
            os.environ['OTTPRO_KEY_PASS']=key_pass
            signer+=['--key-pass','env:OTTPRO_KEY_PASS']
        run(*signer,'--v4-signing-enabled','false','--out',out,path)
        run('java','-jar',TOOLS/'lib'/'apksigner.jar','verify','--verbose',out)
    finally:
        if tmp_ks and tmp_ks.exists():
            tmp_ks.unlink(missing_ok=True)
def build(tmp):
    import sys
    sp.run([sys.executable, str(ROOT / 'tools' / 'config.py')], check=True)
    if not JAR.exists():raise SystemExit('Install SDK Platform 35 and set ANDROID_HOME.')
    aapt=TOOLS/('aapt2'+suffix)
    java=['java','-m','jdk.compiler/com.sun.tools.javac.Main','-encoding','UTF-8','-source','8','-target','8','-classpath',JAR]
    classes=tmp/'classes';classes.mkdir()
    run(*java,'-d',classes,ROOT/'android'/'MainActivity.java')
    run('java','-cp',TOOLS/'lib'/'d8.jar','com.android.tools.r8.D8','--release','--min-api','28','--lib',JAR,
        '--output',tmp,*classes.rglob('*.class'))
    run(aapt,'compile','--dir',ROOT/'android'/'res','-o',tmp/'res.zip')
    for tv in [False,True]:
        name='OTT-Pro-TV' if tv else 'OTT-Pro-Android'
        manifest=(ROOT/'android'/'AndroidManifest.xml').read_text()
        for k,v in dict(PACKAGE='app.ottpro.tv' if tv else 'app.ottpro.mobile',TV=str(tv).lower(),
                        LAUNCHER='LEANBACK_LAUNCHER' if tv else 'LAUNCHER',ORIENTATION='landscape' if tv else 'unspecified').items():
            manifest=manifest.replace('@'+k+'@',v)
        if os.environ.get('VERSION_NAME'):
            manifest=manifest.replace('android:versionName="1.3.0"','android:versionName="'+os.environ['VERSION_NAME']+'"')
        if os.environ.get('VERSION_CODE'):
            manifest=manifest.replace('android:versionCode="4"','android:versionCode="'+os.environ['VERSION_CODE']+'"')
        (tmp/'AndroidManifest.xml').write_text(manifest)
        apk=tmp/'raw.apk'
        run(aapt,'link','-o',apk,'-I',JAR,'--manifest',tmp/'AndroidManifest.xml','-A',ROOT/'web','-0','mp4',tmp/'res.zip')
        with zipfile.ZipFile(apk,'a') as f:f.write(tmp/'classes.dex','classes.dex')
        run(TOOLS/('zipalign'+suffix),'-f','4',apk,tmp/'aligned.apk')
        sign(tmp/'aligned.apk',ROOT/(name+'.apk'))
        print('Built',name)
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as t:build(Path(t))

