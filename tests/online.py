"""Synthetic cross-origin player integration. All requests are fulfilled locally or blocked."""
from pathlib import Path
from urllib.parse import urlparse,parse_qs
import os
from playwright.sync_api import sync_playwright

web=Path(__file__).resolve().parents[1]/'web'
base="https://ottpro.example"
origins={'vidarium.st','embed.cinelite.st','embed.vidrift.net','bingeapi.st','mapple.fun'}
calls=[]
errors=[]
def serve(route):
    url=urlparse(route.request.url)
    if url.hostname in ('raw.githubusercontent.com','iptv-org.github.io'):
        route.fulfill(status=404,headers={'Access-Control-Allow-Origin':'*'});return
    if url.hostname=='ottpro.example' and url.path=='/config.js':
        route.fulfill(body="const TMDB_CREDENTIAL='00000000000000000000000000000000',CRICKET_KEY=''",content_type='application/javascript');return
    if url.hostname=='ottpro.example':
        file=(web/url.path.lstrip('/')).resolve()
        if web in file.parents and file.is_file():
            route.fulfill(path=str(file))
            return
    if url.hostname in origins and route.request.resource_type=='document':
        calls.append(url)
        route.fulfill(content_type='text/html',body="""<!doctype html><html><body style="background:#17212a;color:white">
        Mock video frame
        <script>window.inbox=[];window.addEventListener('message', e=>{if(e.origin==='https://ottpro.example')inbox.push(e.data);});</script>
        </body></html>""")
        return
    errors.append("Unexpected network destination "+str(url.hostname))
    route.abort()
def click(a):
    if a in ['online:toggle','online:mute','online:forward']:
        page.evaluate('(a)=>Online.transport(a)',a.split(':')[1]);return
    if a=='online:leave' and not page.locator('.odrawer').is_visible(): click('online:drawer')
    page.locator('[data-act="'+a+'"]').first.click()
def tx(data):
    f=page.locator('#onlineFrame').element_handle().content_frame()
    f.evaluate("(d)=>parent.postMessage(d,'https://ottpro.example')",data)
    page.wait_for_timeout(80)
def vid(event,**params):
    tx(dict(type='vidarium',event=event,**params))
def inbox():
    page.wait_for_timeout(70)
    return page.locator('#onlineFrame').element_handle().content_frame().evaluate("window.inbox")
def launch():
    count=len(calls)
    click('online:submit')
    page.wait_for_selector('#onlineFrame')
    page.wait_for_timeout(220)
    assert len(calls)==count+1
    assert page.locator('#onlineFrame').bounding_box()['width'] >= page.viewport_size['width']*.95
    return calls[-1]
def snap(name):
    if os.getenv('SHOTS'):
        page.wait_for_timeout(300)
        page.screenshot(path=str(Path(os.environ['SHOTS'])/(name+'.jpg')),quality=82)
def first(browser,x,y,suffix):
    p=browser.new_page(viewport=dict(width=x,height=y))
    p.route('**/*',serve)
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.set_default_timeout(4500)
    p.add_init_script("localStorage.setItem('ottpro.offline','1')")
    p.goto(base+'/index.html'+suffix)
    for a in ['create','continue','lang:te','continue','continue']:
        p.locator('[data-act="'+a+'"]').first.click()
    return p
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None)
    page=first(browser,1440,900,'')
    click('go:settings')
    click('online:prefs')
    click('online:vidarium')
    click('online:submit')
    click('online:manual')
    assert not calls
    snap('online-desktop')
    click('close')
    click('go:discover')
    click('online:manual')
    page.fill('#oid','themoviedb.org/tv/1396-breaking-bad')
    page.fill('#oseason','1')
    page.fill('#oepisode','2')
    page.fill('#ostart','90')
    page.fill('#oparty','testroom')
    click('online:options')
    page.fill('#ocolor','#a78bfa')
    page.uncheck('#oautonext')
    page.fill('#oseek','15')
    page.fill('#olang','ja')
    page.select_option('#oquality','1080')
    page.check('#owrite')
    click('online:tokens')
    page.fill('#ofebbox','TEST_ONLY_TOKEN')
    click('online:submit')
    assert not calls
    page.check('#oconsent')
    u=launch()
    assert u.path=='/embed/tv/1396/1/2'
    q=parse_qs(u.query)
    for k,v in dict(t='90',color='a78bfa',autonext='0',seek='15',quality='1080',lang='ja',party='testroom',febbox='TEST_ONLY_TOKEN').items():assert q[k]==[v],k
    assert page.locator('#onlineFrame').get_attribute('sandbox')
    assert 'clipboard-write;' in page.locator('#onlineFrame').get_attribute('allow')
    click('online:toggle')
    assert inbox()==[]
    vid('ready',id=1396,kind='tv',season=1,episode=2,duration=2901,time=90)
    assert inbox()[-1]['cmd']=='pause'
    vid('ack',cmd='pause',ok=True)
    assert 'accepted' in page.inner_text('#ostatus')
    vid('pause',time=90,duration=2901)
    click('online:toggle')
    assert inbox()[-1]['cmd']=='play'
    vid('play',time=90,duration=2901)
    vid('time',id=1396,kind='tv',season=1,episode=2,time=1312,duration=2901)
    click('online:forward')
    assert inbox()[-1]['value']==1327
    vid('seeked',time=1327,duration=2901)
    vid('volume',volume=.8,muted=False)
    vid('speed',speed=1.5)
    vid('server',server='Hemera')
    click('online:drawer')
    snap('online-controls')
    page.fill('#rtime','500')
    page.fill('#rvolume','50')
    page.fill('#rsub','en')
    page.fill('#rserver','hemera')
    page.select_option('#rquality','720')
    page.select_option('#rspeed','2')
    click('online:apply')
    got={m['cmd']:m.get('value') for m in inbox()}
    assert got['quality']==720 and got['seek']==500 and got['volume']==.5 and got['subtitles']=='en' and got['speed']==2 and got['server']=='hemera'
    click('online:mute')
    click('online:drawer')
    click('online:party')
    click('online:state')
    page.fill('#repisode','3')
    click('online:episode')
    assert inbox()[-1]['value']==dict(season=1,episode=3)
    assert len({m['cmd'] for m in inbox()})==12
    vid('episode',season=1,episode=3,time=0,duration=3025)
    vid('skip',part='intro',time=95,duration=3025)
    vid('time',id=1396,season=1,episode=3,time=245,duration=3025)
    vid('time',id=333,season=1,episode=3,time=1500,duration=3025)
    vid('error',reason='nostream')
    assert 'nostream' in page.inner_text('#ostatus')
    assert page.evaluate('profile.history[0].time')==245
    vid('close',time=249,duration=3025,season=1,episode=3)
    assert not page.locator('#onlineFrame').count()
    raw=page.evaluate('JSON.stringify(localStorage)')
    assert 'TEST_ONLY_TOKEN' not in raw and 'testroom' not in raw
    assert page.evaluate('profile.history[0].time')==249
    assert page.evaluate('profile.history[0].online.episode')==3
    page.reload()
    click('user:0')
    click('resume:t1396')
    page.wait_for_selector('#onlineFrame')
    page.wait_for_timeout(150)
    u=calls[-1]
    assert u.path=='/embed/tv/1396/1/3' and parse_qs(u.query)['t']==['249']
    assert "clipboard-write 'none'" in page.locator('#onlineFrame').get_attribute('allow')
    assert 'febbox' not in u.query and 'party' not in u.query
    vid('ended',time=3025,duration=3025)
    vid('close')
    assert page.locator('.resume').count()==0
    print('PASS Vidarium frame handshake, all commands, acknowledgements, error, episode resume, completion and secret exclusion')
    click('go:settings')
    click('online:prefs')
    page.fill('#oseek','20')
    click('online:submit')
    assert page.evaluate('profile.online.options.seek')==20
    click('online:manual')
    page.select_option('#okind','anime')
    page.fill('#oid','21')
    page.fill('#oepisode','150')
    click('online:cinelite')
    u=launch()
    assert u.hostname=='embed.cinelite.st' and u.path=='/anime/21/150'
    tx(dict(type='CINELITE_PLAYBACK_PROGRESS',payload=dict(mediaId='21',currentTime=105,duration=1250,episode=150,isAnime=True)))
    click('online:toggle')
    assert inbox()[-1]['type']=='CINELITE_CMD'
    tx(dict(type='CINELITE_EXIT_PLAYER'))
    assert page.evaluate('profile.history[0].item.id')=='a21'
    click('online:manual')
    page.fill('#oid','76600')
    click('online:vidrift')
    assert not page.locator('#oadok').count()
    u=launch()
    assert u.hostname=='embed.vidrift.net' and u.path=='/embed/movie/76600'
    assert page.locator('#onlineFrame').get_attribute('sandbox') is None
    assert inbox()[0]['type']=='vidrift:get-state'
    tx(dict(type='vidrift:progress',tmdbId=76600,mediaType='movie',currentTime=234,duration=11000))
    tx(dict(type='vidrift:exit'))
    assert page.evaluate('profile.history[0].time')==234
    click('online:prefs')
    click('online:binge')
    click('online:submit')
    assert page.evaluate("profile.online.provider")=='binge'
    click('online:manual')
    page.fill('#oid','tt1630029')
    assert page.locator('[data-act="online:binge"]').get_attribute('aria-pressed')=='true'
    page.fill('#ostart','90')
    page.fill('#obinge','81,96')
    assert not page.locator('#oadok').count()
    u=launch()
    assert u.hostname=='bingeapi.st' and u.path=='/embed/movie/tt1630029'
    assert parse_qs(u.query)['servers']==['81,96']
    assert inbox()==[]
    tx(dict(source='bingeapi_player',event='duration',info=2400))
    assert inbox()==[dict(source='bingeapi_player_command',command='seek',value=90)]
    tx(dict(source='bingeapi_player',event='time',info=205))
    click('online:mute')
    assert inbox()[-1]['command']=='mute'
    click('online:leave')
    assert page.evaluate('profile.history[0].time')==205
    click('online:manual')
    page.select_option('#okind','tv')
    page.fill('#oid','1396')
    page.fill('#oseason','1')
    page.fill('#oepisode','2')
    click('online:mapple')
    assert not page.locator('#oadok').count()
    u=launch()
    assert u.hostname=='mapple.fun' and u.path=='/watch/tv/1396-1-2'
    tx(dict(type='PLAYER_EVENT',data=dict(event='timeupdate',currentTime=121,duration=1800,mediaType='tv',tmdbId=1396,season=1,episode=2)))
    click('online:leave')
    assert page.evaluate('profile.history[0].time')==121
    click('switch')
    click('user:0')
    click('resume:t1396')
    page.wait_for_selector('#onlineFrame')
    assert calls[-1].hostname=='bingeapi.st'
    click('online:leave')
    print('PASS BingeAPI, Mapple, one-step launch, episode handoff and profile default after switching')
    page.close()
    print('PASS CineLite anime, VidRift default, message translation and progress')
    for label,width,height,suffix in [('phone',393,852,'?mobile=1'),('tv',960,540,'?tv=1'),('small',320,628,'?mobile=1')]:
        page=first(browser,width,height,suffix)
        page.evaluate('''() => {profile.online.provider='vidarium';Online.configure({id:"m579974",title:"Test movie",genres:[]})}''')
        snap('online-'+label)
        if label=='tv':
            page.keyboard.press('ArrowRight')
            page.keyboard.press('Enter')
            assert page.locator('[data-act="online:cinelite"]').get_attribute('aria-pressed')=='true'
            page.keyboard.press('ArrowLeft')
            page.keyboard.press('Enter')
            assert page.locator('[data-act="online:vidarium"]').get_attribute('aria-pressed')=='true'
        assert page.evaluate("document.querySelector('.onlineForm').scrollWidth <= document.querySelector('.onlineForm').clientWidth+1")
        if label=='tv':
            page.keyboard.press('ArrowDown')
            assert page.evaluate('document.activeElement.id')=='ostart'
            page.keyboard.press('ArrowRight')
            assert page.evaluate('document.activeElement.id')=='oparty'
            page.keyboard.press('ArrowLeft')
            assert page.evaluate('document.activeElement.id')=='ostart'
            for _ in range(9):
                if page.evaluate('document.activeElement.dataset.act')=='online:submit':break
                page.keyboard.press('ArrowDown')
            assert page.evaluate('document.activeElement.dataset.act')=='online:submit'
            page.keyboard.press('Enter')
            page.wait_for_selector('#onlineFrame')
            page.wait_for_timeout(200)
            u=calls[-1]
        else:
            u=launch()
        assert u.path=='/embed/movie/579974'
        vid('ready',time=0,duration=900)
        if label=='tv':
            assert page.locator('#onlineFrame').bounding_box()['width']>=width*.95
            page.keyboard.press('ArrowRight')
            assert inbox()[-1]['cmd']=='seek'
            page.evaluate("window.ottMedia('pause')")
            assert inbox()[-1]['cmd']=='pause'
            page.keyboard.press('f')
            assert page.locator('#onlineFrame').bounding_box()['height']>=height*.98
            page.keyboard.press('Escape')
            assert page.locator('#onlineFrame').count()==1
        page.keyboard.press('Escape')
        assert page.locator('#onlineFrame').count()==0
        page.close()
    assert not errors,errors
    print('PASS Phone, compact phone and TV player launch and exit. No external requests were allowed.')
    browser.close()

