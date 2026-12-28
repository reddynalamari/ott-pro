"""Small dependency-free Android build using Java 17+ and official Android SDK 35."""
import os, shutil, zipfile, subprocess as sp, tempfile, secrets
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SDK=Path(os.getenv("ANDROID_HOME",os.getenv("ANDROID_SDK_ROOT",str(Path.home()/"Android"/"Sdk"))))
TOOLS=Path(os.getenv("BUILD_TOOLS",SDK/"build-tools"/"35.0.0")).resolve()
JAR=Path(os.getenv("ANDROID_JAR",SDK/"platforms"/"android-35"/"android.jar")).resolve()
KEY=Path(os.getenv("VELA_KEYSTORE",Path.home()/".vela-build"/"personal.p12")).resolve()
passfile=KEY.with_suffix(".pass")
suffix=".exe" if os.name=="nt" else ""
def run(*a):
    sp.run(list(map(str,a)),check=True)
def sign(path,out):
    if not os.environ.get('VELA_PASS'):
        if not passfile.exists():
            if KEY.exists():raise RuntimeError("Set VELA_PASS for the existing signing keystore.")
            KEY.parent.mkdir(parents=True,exist_ok=True)
            with open(passfile,'x') as f:
                passfile.chmod(0o600)
                f.write(secrets.token_urlsafe(32))
        os.environ['VELA_PASS']=passfile.read_text().strip()
    if not KEY.exists():
        KEY.parent.mkdir(parents=True,exist_ok=True)
        run('keytool','-genkeypair','-keystore',KEY,'-alias','vela','-keyalg','RSA','-keysize','3072',
            '-validity','10000','-dname','CN=OTT Pro Personal Build','-storetype','PKCS12','-storepass:env','VELA_PASS')
    signer=['java','-jar',TOOLS/'lib'/'apksigner.jar','sign','--ks',KEY,'--ks-pass','env:VELA_PASS']
    if os.environ.get('VELA_ALIAS'):
        signer+=['--ks-key-alias',os.environ['VELA_ALIAS']]
    if os.environ.get('VELA_KEY_PASS'):
        signer+=['--key-pass','env:VELA_KEY_PASS']
    run(*signer,'--v4-signing-enabled','false','--out',out,path)
    run('java','-jar',TOOLS/'lib'/'apksigner.jar','verify','--verbose',out)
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
        for k,v in dict(PACKAGE='app.vela.tv' if tv else 'app.vela.mobile',TV=str(tv).lower(),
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

