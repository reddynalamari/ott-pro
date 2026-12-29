package app.ottpro;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.AssetFileDescriptor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import java.util.regex.*;

// Packaged main document, optional cross-origin video frames. No native JS bridge or file chooser.
public final class MainActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net";
    private static final String START="https://"+HOST+"/index.html";
    private WebView web;
    private static long lastRecovery=-60000L;
    private View fullscreenVideo;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private boolean tv;
    private String firstPage;
    private static final Pattern EXTERNAL=Pattern.compile(
        "https://(www\\.themoviedb\\.org/(movie|tv)/[0-9]+/watch\\?locale=IN|www\\.youtube\\.com/watch\\?v=[a-zA-Z0-9_-]{11}|crichd\\.es/cricket/?)");
    @Override protected void onCreate(Bundle saved){
        super.onCreate(saved);
        tv=getPackageName().endsWith(".tv");
        firstPage=START+(tv?"?tv=1":"?mobile=1");
        getWindow().setStatusBarColor(Color.rgb(10,10,16));
        getWindow().setNavigationBarColor(Color.rgb(10,10,16));
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(10,10,16));
        setContentView(web);
        if(!tv && android.os.Build.VERSION.SDK_INT>=35){
            // On edge-to-edge devices, leave the status bar, cutouts and IME unobstructed.
            // Drop padding while a video is fullscreen so playback uses the whole display.
            View host=findViewById(android.R.id.content);
            host.setOnApplyWindowInsetsListener((view,insets)->{
                if(fullscreenVideo!=null){
                    view.setPadding(0,0,0,0);
                    return WindowInsets.CONSUMED;
                }
                android.graphics.Insets edges=insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left,edges.top,edges.right,edges.bottom);
                return WindowInsets.CONSUMED;
            });
            host.requestApplyInsets();
        }
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setGeolocationEnabled(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setSaveFormData(false);
        s.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        web.setDownloadListener((a,b,c,d,e)->{});
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onShowCustomView(View video,CustomViewCallback done){
                if(fullscreenVideo!=null || isFinishing()){done.onCustomViewHidden();return;}
                fullscreenVideo=video;
                fullscreenCallback=done;
                video.setBackgroundColor(Color.BLACK);
                ViewGroup content=findViewById(android.R.id.content);
                if(!tv){
                    content.setPadding(0,0,0,0);
                    setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                }
                content.addView(video,new ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
                web.setVisibility(View.INVISIBLE);
                video.requestFocus();
                immersive();
            }
            @Override public void onHideCustomView(){leaveFullscreen();}
            @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, android.os.Message m){return false;}
            @Override public boolean onJsAlert(WebView v,String u,String s,JsResult r){r.cancel();return true;}
            @Override public boolean onJsConfirm(WebView v,String u,String s,JsResult r){r.cancel();return true;}
            @Override public boolean onJsPrompt(WebView v,String u,String s,String d,JsPromptResult r){r.cancel();return true;}
            @Override public void onPermissionRequest(PermissionRequest request){ request.deny(); }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> result, FileChooserParams params){
                result.onReceiveValue(null);
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                if(view!=web)return true;
                // A dead renderer cannot be reused. Avoid calling any JavaScript on it.
                web=null;
                if(fullscreenVideo!=null && fullscreenVideo.getParent() instanceof ViewGroup)
                    ((ViewGroup)fullscreenVideo.getParent()).removeView(fullscreenVideo);
                fullscreenVideo=null;
                fullscreenCallback=null;
                if(view.getParent() instanceof ViewGroup)((ViewGroup)view.getParent()).removeView(view);
                view.destroy();
                if(isFinishing()||isDestroyed())return true;
                long now=android.os.SystemClock.elapsedRealtime();
                boolean repeat=now-lastRecovery<30000L;
                lastRecovery=now;
                if(!tv)setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                if(!repeat){recreate();return true;}
                android.widget.Button retry=new android.widget.Button(MainActivity.this);
                retry.setText("Playback stopped. Press OK to reopen OTT Pro");
                retry.setAllCaps(false);
                retry.setOnClickListener(v->recreate());
                setContentView(retry);
                retry.requestFocus();
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                String url=req.getUrl().toString();
                if(!req.isForMainFrame()){
                    if(url.equals("https://"+HOST+"/live.html"))return false;
                    Uri uri=req.getUrl();
                    String host=uri.getHost();
                    boolean player="vidarium.st".equals(host)||"embed.cinelite.st".equals(host)||"embed.vidrift.net".equals(host)||
                        "bingeapi.st".equals(host)||"mapple.fun".equals(host)||
                        "player.anthra.to".equals(host)||"web.nxsha.app".equals(host)||"4movie.in".equals(host)||
                        "streamer.st".equals(host)||"play.aurasportsplayer.cfd".equals(host)||
                        "streamfree.top".equals(host)||"strmfree.st".equals(host)||
                        (("www.youtube-nocookie.com".equals(host)||"www.youtube.com".equals(host)) &&
                         uri.getPath()!=null && uri.getPath().startsWith("/embed/"));
                    return !("https".equals(uri.getScheme()) && player && uri.getUserInfo()==null && (uri.getPort()==-1 || uri.getPort()==443));
                }
                if(req.hasGesture() && !req.isRedirect() && EXTERNAL.matcher(url).matches()){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,req.getUrl()).addCategory(Intent.CATEGORY_BROWSABLE));}
                    catch(Exception e){Toast.makeText(MainActivity.this,"No compatible browser or app installed",Toast.LENGTH_LONG).show();}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req){
                Uri u=req.getUrl();
                if(!"https".equals(u.getScheme()) || u.getUserInfo()!=null || u.getHost()==null) return deny();
                if(!HOST.equals(u.getHost())){
                    if(req.isForMainFrame()) return deny();
                    String remoteHost=u.getHost().toLowerCase(java.util.Locale.ROOT);
                    if(remoteHost.equals("gurlleviter.cyou")||remoteHost.endsWith(".gurlleviter.cyou"))return deny();
                    // The parent CSP limits frame origins. Subresources can still be remote HTTPS.
                    return null;
                }
                String path=u.getPath();
                if(path==null || !path.matches("/(art/)?[A-Za-z0-9_-]+\\.(html|css|js|svg|png|jpg|woff2|mp4|vtt)"))return deny();
                path=path.substring(1);
                try{
                    if(path.endsWith(".mp4"))return video(path,req.getRequestHeaders());
                    String mime="text/html";
                    if(path.endsWith(".css"))mime="text/css";
                    if(path.endsWith(".js"))mime="application/javascript";
                    if(path.endsWith(".svg"))mime="image/svg+xml";
                    if(path.endsWith(".jpg"))mime="image/jpeg";
                    if(path.endsWith(".png"))mime="image/png";
                    if(path.endsWith(".woff2"))mime="font/woff2";
                    if(path.endsWith(".vtt"))mime="text/vtt";
                    if(mime.equals("text/html")&&!req.isForMainFrame()&&!path.equals("live.html"))return deny();
                    return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,getAssets().open(path));
                }catch(Exception e){return deny();}
            }
        });
        web.setFocusableInTouchMode(true);
        web.requestFocus();
        if(tv) web.setOnSystemUiVisibilityChangeListener(v->{if((v&View.SYSTEM_UI_FLAG_FULLSCREEN)==0)immersive();});
        web.loadUrl(firstPage);
    }
    private WebResourceResponse deny(){
        return new WebResourceResponse("text/plain","UTF-8",404,"Missing",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    // MP4 assets are stored uncompressed. Chromium requests byte ranges on startup and seeks.
    private WebResourceResponse video(String path,Map<String,String> headers)throws IOException{
        AssetFileDescriptor asset=getAssets().openFd(path);
        long length=asset.getLength(), start=0,end=length-1;
        String range=null;
        for(String h:headers.keySet())if("range".equalsIgnoreCase(h))range=headers.get(h);
        Matcher m=Pattern.compile("bytes=([0-9]{1,12})-([0-9]{0,12})").matcher(range==null?"":range);
        boolean part=m.matches();
        if(part){
            start=Long.parseLong(m.group(1));
            if(!m.group(2).isEmpty())end=Math.min(end,Long.parseLong(m.group(2)));
            if(start>end){asset.close();return deny();}
        }
        InputStream input=asset.createInputStream();
        long left=start;
        while(left>0){
            long n=input.skip(left);
            if(n<=0){input.close();return deny();}
            left-=n;
        }
        final long size=end-start+1;
        Map<String,String> h=new HashMap<>();
        h.put("Accept-Ranges","bytes");h.put("Content-Length",Long.toString(size));
        if(part)h.put("Content-Range","bytes "+start+"-"+end+"/"+length);
        InputStream limited=new FilterInputStream(input){
            long remaining=size;
            public int read(byte[] b,int off,int len)throws IOException{
                if(remaining<=0)return -1;
                int count=super.read(b,off,(int)Math.min(len,remaining));
                if(count>0) remaining-=count;
                return count;
            }
            public int read()throws IOException{
                if(remaining<=0)return -1;
                int v=super.read();if(v>=0)remaining--;return v;
            }
        };
        return new WebResourceResponse("video/mp4",null,part?206:200,part?"Partial Content":"OK",h,limited);
    }
    private void leaveFullscreen(){
        if(fullscreenVideo==null)return;
        View video=fullscreenVideo;
        WebChromeClient.CustomViewCallback callback=fullscreenCallback;
        fullscreenVideo=null;
        fullscreenCallback=null;
        if(video.getParent() instanceof ViewGroup)((ViewGroup)video.getParent()).removeView(video);
        web.setVisibility(View.VISIBLE);
        web.requestFocus();
        if(!tv){
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
            if(android.os.Build.VERSION.SDK_INT>=35)findViewById(android.R.id.content).requestApplyInsets();
        }
        callback.onCustomViewHidden();
    }
    private void immersive(){
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onWindowFocusChanged(boolean focus){
        super.onWindowFocusChanged(focus);
        if(focus && (tv || fullscreenVideo!=null))immersive();
    }
    @Override public void onBackPressed(){
        if(web==null){finish();return;}
        if(fullscreenVideo!=null){leaveFullscreen();return;}
        web.evaluateJavascript("window.ottBack && window.ottBack()",result->{if(!"true".equals(result))finish();});
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e){
        String cmd=null;
        switch(e.getKeyCode()){
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:cmd="toggle";break;
            case KeyEvent.KEYCODE_MEDIA_PLAY:cmd="play";break;
            case KeyEvent.KEYCODE_MEDIA_PAUSE:cmd="pause";break;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:cmd="forward";break;
            case KeyEvent.KEYCODE_MEDIA_REWIND:cmd="rewind";break;
        }
        if(cmd!=null && web!=null){
            if(e.getAction()==KeyEvent.ACTION_DOWN)web.evaluateJavascript("window.ottMedia && window.ottMedia('"+cmd+"')",null);
            return true;
        }
        return super.dispatchKeyEvent(e);
    }
    @Override protected void onPause(){
        if(web!=null){web.evaluateJavascript("window.ottSuspend ? window.ottSuspend() : window.ottMedia && window.ottMedia('pause')",null);web.onPause();}
        super.onPause();
    }
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){
        leaveFullscreen();
        if(web!=null){((ViewGroup)web.getParent()).removeView(web);web.destroy();web=null;}
        super.onDestroy();
    }
}
