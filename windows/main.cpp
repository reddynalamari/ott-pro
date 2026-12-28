#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <dwmapi.h>
#include <string>
#include <regex>
#include <WebView2.h>
using std::wstring;
static HWND windowHandle=nullptr;
static ICoreWebView2Controller* controller=nullptr;
static ICoreWebView2* browser=nullptr;
static wstring base, start=L"https://ottpro.example/index.html";
static WINDOWPLACEMENT placement={sizeof(WINDOWPLACEMENT)};
static bool full=false;
static void fullscreen(bool on){
    if(full==on)return;
    full=on;
    if(full){
        GetWindowPlacement(windowHandle,&placement);
        MONITORINFO m={sizeof(MONITORINFO)};
        GetMonitorInfoW(MonitorFromWindow(windowHandle,MONITOR_DEFAULTTONEAREST),&m);
        RECT r=m.rcMonitor;
        SetWindowLongPtrW(windowHandle,GWL_STYLE,GetWindowLongPtrW(windowHandle,GWL_STYLE)&~WS_OVERLAPPEDWINDOW);
        SetWindowPos(windowHandle,HWND_TOP,r.left,r.top,r.right-r.left,r.bottom-r.top,SWP_FRAMECHANGED);
    }else{
        SetWindowLongPtrW(windowHandle,GWL_STYLE,GetWindowLongPtrW(windowHandle,GWL_STYLE)|WS_OVERLAPPEDWINDOW);
        SetWindowPlacement(windowHandle,&placement);
        SetWindowPos(windowHandle,nullptr,0,0,0,0,SWP_NOZORDER|SWP_NOMOVE|SWP_NOSIZE|SWP_FRAMECHANGED);
    }
}
static void sizeView(){
    RECT r;GetClientRect(windowHandle,&r);
    if(controller)controller->put_Bounds(r);
}
static HRESULT report(const wchar_t* note){
    MessageBoxW(windowHandle,note,L"OTT Pro",MB_OK|MB_ICONWARNING);
    PostMessageW(windowHandle,WM_CLOSE,0,0);return S_OK;
}
static GUID guid(const wchar_t *text){
    GUID value={};CLSIDFromString(text,&value);return value;
}
// COM events are kept alive by the registered event source.
template<class T,class A,class B>
class Event final:public T{
    LONG count=1;
    GUID id;
    HRESULT (*fn)(A,B);
public:
    Event(const wchar_t *iid,HRESULT (*callback)(A,B)):id(guid(iid)),fn(callback){}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid,void **ptr)override{
        if(!ptr)return E_POINTER;
        *ptr=nullptr;
        if(riid==IID_IUnknown||riid==id){*ptr=static_cast<T*>(this);AddRef();return S_OK;}
        return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef()override{return InterlockedIncrement(&count);}
    ULONG STDMETHODCALLTYPE Release()override{
        auto n=InterlockedDecrement(&count);if(!n)delete this;return n;
    }
    HRESULT STDMETHODCALLTYPE Invoke(A a,B b)override{return fn(a,b);}
};
template<class T,class A,class B,class Install>
static HRESULT listen(const wchar_t *id,HRESULT (*fn)(A,B),Install install){
    auto cb=new Event<T,A,B>(id,fn);auto hr=install(cb);cb->Release();return hr;
}
static HRESULT navigate(ICoreWebView2*,ICoreWebView2NavigationStartingEventArgs* a){
    LPWSTR str=nullptr;
    a->get_Uri(&str);
    wstring url=str?str:L"";
    CoTaskMemFree(str);
    if(url==start)return S_OK;
    a->put_Cancel(TRUE);
    BOOL user=FALSE,redirect=TRUE;
    a->get_IsUserInitiated(&user);a->get_IsRedirected(&redirect);
    static const std::wregex allowed(LR"(https://(www\.themoviedb\.org/(movie|tv)/[0-9]+/watch\?locale=IN|www\.youtube\.com/watch\?v=[a-zA-Z0-9_-]{11}|crichd\.es/cricket/?))");
    if(user&&!redirect&&url.size()<150&&std::regex_match(url,allowed))
        ShellExecuteW(windowHandle,L"open",url.c_str(),nullptr,nullptr,SW_SHOWNORMAL);
    return S_OK;
}
static HRESULT frameNavigation(ICoreWebView2*,ICoreWebView2NavigationStartingEventArgs* args){
    LPWSTR value=nullptr;args->get_Uri(&value);
    const wstring url=value?value:L"";
    CoTaskMemFree(value);
    if(url!=L"about:blank" && url!=L"https://ottpro.example/live.html" && url.find(L"https://vidarium.st/")!=0 &&
       url.find(L"https://embed.cinelite.st/")!=0 && url.find(L"https://embed.vidrift.net/")!=0 &&
       url.find(L"https://bingeapi.st/")!=0 && url.find(L"https://mapple.fun/")!=0 &&
       url.find(L"https://streamer.st/")!=0 && url.find(L"https://play.aurasportsplayer.cfd/")!=0 &&
       url.find(L"https://streamfree.top/")!=0 && url.find(L"https://strmfree.st/")!=0)
        args->put_Cancel(TRUE);
    return S_OK;
}
static HRESULT noPopup(ICoreWebView2*,ICoreWebView2NewWindowRequestedEventArgs* a){return a->put_Handled(TRUE);}
static HRESULT noPermission(ICoreWebView2*,ICoreWebView2PermissionRequestedEventArgs* a){return a->put_State(COREWEBVIEW2_PERMISSION_STATE_DENY);}
static HRESULT noDownload(ICoreWebView2*,ICoreWebView2DownloadStartingEventArgs* a){return a->put_Cancel(TRUE);}
static HRESULT resizePlayer(ICoreWebView2* w,IUnknown*){
    BOOL on=FALSE;w->get_ContainsFullScreenElement(&on);fullscreen(on);return S_OK;
}
static HRESULT ready(HRESULT result,ICoreWebView2Controller* c){
    if(FAILED(result)||!c)return report(L"Could not start WebView2. Update the Microsoft Edge WebView2 Runtime and try again.");
    controller=c;c->AddRef();
    if(FAILED(c->get_CoreWebView2(&browser)))return report(L"Could not create the application view.");
    ICoreWebView2Settings* settings=nullptr;
    if(FAILED(browser->get_Settings(&settings)))return report(L"Unable to configure the application view.");
    settings->put_AreDevToolsEnabled(FALSE);
    settings->put_AreDefaultContextMenusEnabled(FALSE);
    settings->put_AreDefaultScriptDialogsEnabled(FALSE);
    settings->put_AreHostObjectsAllowed(FALSE);
    settings->put_IsStatusBarEnabled(FALSE);
    settings->put_IsWebMessageEnabled(FALSE);
    settings->put_IsZoomControlEnabled(FALSE);
    ICoreWebView2Settings3 *s3=nullptr;
    if(SUCCEEDED(settings->QueryInterface(guid(L"{fdb5ab74-af33-4854-84f0-0a631deb5eba}"),(void**)&s3))){
        s3->put_AreBrowserAcceleratorKeysEnabled(FALSE);s3->Release();
    }
    ICoreWebView2Settings4 *s4=nullptr;
    if(SUCCEEDED(settings->QueryInterface(guid(L"{cb56846c-4168-4d53-b04f-03b6d6796ff2}"),(void**)&s4))){
        s4->put_IsPasswordAutosaveEnabled(FALSE);s4->put_IsGeneralAutofillEnabled(FALSE);s4->Release();
    }
    settings->Release();
    ICoreWebView2_4 *v4=nullptr;
    if(FAILED(browser->QueryInterface(guid(L"{20d02d59-6df2-42dc-bd06-f98a694b1302}"),(void**)&v4)))
        return report(L"Update the Microsoft Edge WebView2 Runtime to open OTT Pro.");
    EventRegistrationToken token={};
    bool ok=SUCCEEDED(v4->SetVirtualHostNameToFolderMapping(L"ottpro.example",(base+L"\\web").c_str(),COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY));
    ok &= SUCCEEDED(listen<ICoreWebView2NavigationStartingEventHandler>(L"{9adbe429-f36d-432b-9ddc-f8881fbd76e3}",navigate,
        [&](auto cb){return browser->add_NavigationStarting(cb,&token);}));
    ok &= SUCCEEDED(listen<ICoreWebView2NavigationStartingEventHandler>(L"{9adbe429-f36d-432b-9ddc-f8881fbd76e3}",frameNavigation,
        [&](auto cb){return browser->add_FrameNavigationStarting(cb,&token);}));
    ok &= SUCCEEDED(listen<ICoreWebView2NewWindowRequestedEventHandler>(L"{d4c185fe-c81c-4989-97af-2d3fa7ab5651}",noPopup,
        [&](auto cb){return browser->add_NewWindowRequested(cb,&token);}));
    ok &= SUCCEEDED(listen<ICoreWebView2PermissionRequestedEventHandler>(L"{15e1c6a3-c72a-4df3-91d7-d097fbec6bfd}",noPermission,
        [&](auto cb){return browser->add_PermissionRequested(cb,&token);}));
    ok &= SUCCEEDED(listen<ICoreWebView2DownloadStartingEventHandler>(L"{efedc989-c396-41ca-83f7-07f845a55724}",noDownload,
        [&](auto cb){return v4->add_DownloadStarting(cb,&token);}));
    listen<ICoreWebView2ContainsFullScreenElementChangedEventHandler>(L"{e45d98b1-afef-45be-8baf-6c7728867f73}",resizePlayer,
        [&](auto cb){return browser->add_ContainsFullScreenElementChanged(cb,&token);});
    v4->Release();
    if(!ok)return report(L"Unable to initialise OTT Pro's browsing restrictions.");
    sizeView();c->put_IsVisible(TRUE);c->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
    if(FAILED(browser->Navigate(start.c_str())))return report(L"Extract the full ZIP before starting OTT Pro.");
    return S_OK;
}
static HRESULT environment(HRESULT result,ICoreWebView2Environment *e){
    if(FAILED(result)||!e)return report(L"Please install or repair the Microsoft Edge WebView2 Runtime.");
    auto hr=listen<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
        L"{6c4819f3-c9b7-4260-8127-c9f5bde7f68c}",ready,
        [&](auto cb){return e->CreateCoreWebView2Controller(windowHandle,cb);});
    if(FAILED(hr))return report(L"Could not create a WebView2 controller.");
    return S_OK;
}
static LRESULT CALLBACK procedure(HWND h,UINT msg,WPARAM w,LPARAM l){
    switch(msg){
    case WM_SIZE:sizeView();return 0;
    case WM_SETFOCUS:if(controller)controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);return 0;
    case WM_DPICHANGED:{
        auto r=(RECT*)l;SetWindowPos(h,nullptr,r->left,r->top,r->right-r->left,r->bottom-r->top,SWP_NOZORDER);return 0;}
    case WM_GETMINMAXINFO:((MINMAXINFO*)l)->ptMinTrackSize={720,480};return 0;
    case WM_DESTROY:
        if(browser){browser->Release();browser=nullptr;}
        if(controller){controller->Close();controller->Release();controller=nullptr;}
        PostQuitMessage(0);return 0;
    }
    return DefWindowProcW(h,msg,w,l);
}
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE,LPWSTR,int show){
    SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_SYSTEM32);
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    if(FAILED(CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED)))return 1;
    wchar_t buf[32768]={};
    GetModuleFileNameW(nullptr,buf,32768);
    base=buf;base.resize(base.find_last_of(L"\\/"));
    WNDCLASSW wc={};wc.lpfnWndProc=procedure;wc.hInstance=instance;wc.lpszClassName=L"OTTProMain";
    wc.hbrBackground=(HBRUSH)GetStockObject(BLACK_BRUSH);wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);
    wc.hIcon=LoadIconW(instance,MAKEINTRESOURCEW(101));RegisterClassW(&wc);
    windowHandle=CreateWindowExW(0,wc.lpszClassName,L"OTT Pro",WS_OVERLAPPEDWINDOW,
        CW_USEDEFAULT,CW_USEDEFAULT,1320,830,nullptr,nullptr,instance,nullptr);
    if(!windowHandle)return 2;
    BOOL dark=TRUE;DwmSetWindowAttribute(windowHandle,20,&dark,sizeof(dark));
    ShowWindow(windowHandle,show==SW_SHOWNORMAL?SW_SHOWMAXIMIZED:show);
    auto dll=LoadLibraryExW((base+L"\\WebView2Loader.dll").c_str(),nullptr,LOAD_LIBRARY_SEARCH_SYSTEM32|LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR);
    auto create=dll?reinterpret_cast<decltype(&CreateCoreWebView2EnvironmentWithOptions)>(GetProcAddress(dll,"CreateCoreWebView2EnvironmentWithOptions")):nullptr;
    if(!create||GetFileAttributesW((base+L"\\web\\index.html").c_str())==INVALID_FILE_ATTRIBUTES)
        report(L"Extract the entire ZIP. Keep the web folder and WebView2Loader.dll next to OTT-Pro.exe.");
    else{
        PWSTR path=nullptr;
        if(FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&path)))return 3;
        wstring oldData=wstring(path)+L"\\VelaMovies";
        wstring data=wstring(path)+L"\\OTTPro";
        CoTaskMemFree(path);
        if(GetFileAttributesW(data.c_str())==INVALID_FILE_ATTRIBUTES &&
           GetFileAttributesW(oldData.c_str())!=INVALID_FILE_ATTRIBUTES){
            MoveFileW(oldData.c_str(),data.c_str());
        }
        auto hr=listen<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
            L"{4e8a3389-c9d8-4bd2-b6b5-124fee6cc14d}",environment,
            [&](auto cb){return create(nullptr,data.c_str(),nullptr,cb);});
        if(FAILED(hr))report(L"OTT Pro needs the Microsoft Edge WebView2 Runtime. See START-HERE.txt for the official download.");
    }
    MSG m={};
    while(GetMessageW(&m,nullptr,0,0)>0){TranslateMessage(&m);DispatchMessageW(&m);}
    CoUninitialize();return 0;
}
