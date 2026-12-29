"""End-to-end checks with simulated services. Only the bundled sample is decoded."""
import json, os, subprocess, tempfile
from pathlib import Path
from datetime import datetime, timezone, timedelta
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

web=Path(__file__).resolve().parents[1]/'web'
base='https://ottpro.example'
today=datetime.now(timezone(timedelta(hours=5, minutes=30))).date().isoformat()
errors=[]
cors={'Access-Control-Allow-Origin':'*'}
fixture="""<!doctype html><meta charset=utf-8><script>
window.inbox=[]; let server='a';
const host='https://ottpro.example';
let path=location.pathname.split('/');
const tell=data=>parent.postMessage(data,host);
addEventListener('message',e=>{
 if(e.origin!==host)return;
 const d=e.data;inbox.push(d);
 if(d.type==='vidrift:set' && d.server)server=d.server;
 if(d.type!=='vidrift:get-state'&&!d.server)return;
 if(path[3]==='4')return tell({type:'vidrift:command-error',reason:'click-required'});
 const tv=path[2]==='tv';
 tell({type:'vidrift:state',tmdbId:+path[3],mediaType:path[2],...(tv?{season:+path[4],episode:+path[5]}:{}),
  server,servers:['a','b','c','bad'].map(value=>({value,label:value,state:value==='bad'?'failed':'ready'})),
  audios:server==='a'?[{value:'0',label:'English'},{value:'1',label:'Hindi'}]:
    [{value:'0',label:'English'},{value:'tel-'+server,label:'Telugu 5.1'}],
  qualities:[{value:'auto',label:'Auto'},{value:'sd',label:'480p'},{value:'hi-'+server,label:({a:'4K',b:'1080p',c:'720p'})[server]}],
  duration:2000,paused:true});
});
</script>"""
def row(i,title,tv=False):
    m=dict(id=i,original_language='te',vote_count=250,vote_average=8.2,backdrop_path='/wide.jpg',
           poster_path='/poster.jpg',overview='A story from Hyderabad.',genre_ids=[18])
    if tv:m.update(name=title,first_air_date='2025-04-25')
    else:m.update(title=title,release_date='2025-04-25')
    return m
def data(u):
    q=parse_qs(u.query)
    if '/discover/' in u.path:
        assert q['watch_region']==['IN'] and 'flatrate' in q['with_watch_monetization_types'][0]
        return dict(results=[row(2,'Test series',True)] if u.path.endswith('tv') else [row(1,'Test feature'),row(4,'Gated movie')])
    if u.path.endswith('/search/person'):
        return dict(results=[dict(id=12,name='Test Actor')])
    if u.path.endswith('/person/12/combined_credits'):
        return dict(cast=[dict(**row(21,'Actor feature'),media_type='movie')],crew=[])
    if '/search/' in u.path:
        if u.path.endswith('/tv'):return dict(results=[])
        return dict(results=[row(5,'Bāhubali'),row(6,'DSP'),row(7,'Baahubali Part Two'),row(8,'Other Bahubali')])
    if '/season/' in u.path:
        return dict(episodes=[dict(episode_number=i,name='Scene '+str(i),air_date='2099-01-01' if i==3 else '2025-04-25',
                                still_path='/thumb.jpg',runtime=45,overview='Episode story') for i in range(1,4)])
    if u.path.endswith('/7'):
        return dict(release_dates=dict(results=[dict(iso_3166_1='IN',release_dates=[dict(type=3,release_date=today)])]))
    return {'watch/providers':{'results':{'IN':{'free':[{'provider_name':'Studio'}]}}},
            'seasons':[{'season_number':1},{'season_number':2}], 'number_of_episodes':6,'number_of_seasons':2,
            'spoken_languages':[{'english_name':'Hindi'}],'credits':{'cast':[dict(name='Test Actor',profile_path='/actor.jpg',character='Lead')]}}
def channels(path):
    rows=['alpha.in','Canal.fr','Bravo.in','English.in','News.us','Other.in']
    keys={'index':rows,'tel':rows[:1],'in':[rows[i] for i in [0,2,3,5]],'eng':rows[3:5]}[path.split('/')[-1][:-4]]
    t='#EXTM3U\n'
    for id in keys:
        schema='http' if id=='Other.in' else 'https'
        src='missing' if id=='alpha.in' and 'index' in path else 'channel'
        t+=f'#EXTINF:-1 tvg-id="{id}" group-title="News",{id} (720p)\n{schema}://streams.example.org/{src}.m3u8\n'
    return t
def serve(r):
    u=urlparse(r.request.url)
    if u.hostname in ('raw.githubusercontent.com', ):
        r.fulfill(status=404,headers={'Access-Control-Allow-Origin':'*'});return
    if u.hostname=='ottpro.example' and u.path=='/config.js':
        r.fulfill(body="const TMDB_CREDENTIAL='00000000000000000000000000000000',CRICKET_KEY=''",content_type='application/javascript');return
    if u.hostname=='ottpro.example':
        f=(web/u.path.lstrip('/')).resolve()
        if web in f.parents and f.is_file():r.fulfill(path=str(f));return
    if u.hostname=='image.tmdb.org':
        r.fulfill(path=str(web/'art'/'sample-wide.jpg'));return
    if u.hostname in ('api.themoviedb.org','api.agregarr.org'):
        r.fulfill(body=json.dumps(data(u) if u.hostname=='api.themoviedb.org' else []),content_type='application/json',headers=cors);return
    if u.hostname=='embed.vidrift.net':
        r.fulfill(body=fixture,content_type='text/html');return
    if u.hostname=='streamer.st':
        r.fulfill(body='<button>Live test</button>',content_type='text/html');return
    if u.hostname in ('api.ppv.st','streamfree.top','aurasports.live','aurasports.xyz'):
        items=[dict(stream_key='cric',name='India vs Australia',category='Cricket',
                    iframe='https://streamer.st/test'),dict(stream_key='other',name='Other match',category='Football')]
        fixture_data={'streams':items} if u.hostname=='streamfree.top' else {'streams':[],'schedule':[]}
        r.fulfill(body=json.dumps(fixture_data),content_type='application/json',headers=cors);return
    if u.hostname=='iptv-org.github.io':
        r.fulfill(body=channels(u.path),content_type='text/plain',headers=cors);return
    if u.hostname=='streams.example.org':
        seen.add(u.path)
        f=Path(temp)/Path(u.path).name
        if not f.is_file():r.fulfill(status=404,headers=cors);return
        r.fulfill(path=str(f),headers=cors,content_type='application/vnd.apple.mpegurl' if f.suffix=='.m3u8' else 'video/mp2t');return
    errors.append('Unexpected host '+str(u.hostname));r.abort()
def until(page, expr,timeout=7500):
    for _ in range(timeout//70):
        if page.evaluate(expr):return
        page.wait_for_timeout(70)
    raise AssertionError((expr,errors,page.locator('body').inner_text()[-350:]))
def click(a):
    p.locator('[data-act="'+a+'"]').first.click()
def frame(css):
    return p.locator(css).element_handle().content_frame()
def layout():
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1 && [...document.querySelectorAll('.dialog')].every(e=>e.scrollWidth<=e.clientWidth+1)"),p.viewport_size
def playing():
    p.wait_for_selector('#onlineFrame')
    f=frame('#onlineFrame');f.wait_for_url("https://embed.vidrift.net/**")
    until(f,"window.inbox?.some(x=>x.type==='vidrift:play')")
    cmds=f.evaluate("inbox")
    assert any(x.get('server')=='b' for x in cmds),cmds
    assert any(x.get('audio')=='tel-b' and x.get('quality')=='hi-b' for x in cmds),cmds
    assert not p.locator('#oadok,.otop,.otransport,#probe').count()
    assert p.locator('iframe').count()==1
    return f.url
with tempfile.TemporaryDirectory() as temp,sync_playwright() as pw:
    subprocess.run(['ffmpeg','-loglevel','error','-i',str(web/'art/afterglow.mp4'),'-c','copy',
                    '-f','hls','-hls_time','3','-hls_list_size','0',str(Path(temp)/'channel.m3u8')],check=True)
    seen=set()
    b=pw.chromium.launch(executable_path=os.getenv('CHROME') or None)
    p=b.new_page(viewport=dict(width=1440,height=900))
    p.set_default_timeout(7500)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',serve)
    p.goto(base+'/index.html')
    for a in ['create','continue','lang:te','lang:en','continue','continue']:click(a)
    until(p,"!Feed.running && !!document.querySelector('[data-act=\"details:m1\"]')")
    assert p.evaluate('profile.online.provider')=='vidrift'
    assert p.locator('[data-act="details:m1"]').count()
    click('details:m1')
    until(p,"document.querySelector('#tracks')?.textContent.includes('Best match')")
    assert p.locator('.actor img').count()==1
    assert 'Hindi' in p.inner_text('#spoken')
    tracks=p.locator('.track').all_text_contents()
    assert tracks[0].startswith('Telugu') and all(q in tracks[0] for q in ['1080p','720p','480p']),tracks
    assert '4K' in tracks[1],tracks
    assert p.evaluate("Tracks.plans(Players.fromKey('m1'),profile.langs).every(x=>x.server!=='bad')")
    assert p.evaluate("Tracks.plans(Players.fromKey('m1'),['en','te'])[0].server")== 'a'
    click('lib:track1')
    assert p.locator('.track.best[data-act^="lib:track"]').inner_text().startswith('English')
    click('lib:track1')
    assert p.locator('.track.best[data-act^="lib:track"]').inner_text().startswith('Telugu')
    click('lib:play');playing();p.keyboard.press('Escape')
    assert not p.locator('iframe').count()
    click('details:m4')
    until(p,"document.querySelector('#tracks')?.textContent.includes('Open the player')")
    assert p.locator('.track').count()==0
    click('close')
    print('PASS Live menu simulation, failed server exclusion, click gate, Telugu 1080p ahead of English 4K, profile order, one player')
    click('details:t2')
    click('lib:season2')
    p.wait_for_selector('[data-act="lib:ep2"]')
    assert 'S2 E1' in p.inner_text('#mainAction')
    assert p.locator('.episodeRow.future').count()==1 and p.locator('.episodeRow img').count()==3
    for x,y in [(320,650),(390,844),(844,390),(960,540),(1366,768),(1920,1080)]:
        p.set_viewport_size(dict(width=x,height=y));layout()
    click('lib:ep2')
    assert '/tv/2/2/2?' in playing()
    p.keyboard.press('Escape')
    p.wait_for_selector('#season')
    click('close')
    print('PASS Cast images, season selector, future episodes, fast episode launch, six responsive sizes')
    click('go:search');p.fill('#query','bahubali')
    until(p,"document.querySelector('#results')?.textContent.includes('In cinemas')")
    assert p.locator('#results [data-badge]').all_text_contents()==['OTT','In cinemas']
    assert 'DSP' not in p.inner_text('#results') and 'Other Bahubali' not in p.inner_text('#results')
    click('details:m7')
    assert not p.locator('#probe iframe,[data-act="lib:play"]').count()
    click('close');click('lib:other')
    assert 'Other Bahubali' in p.inner_text('#results') and 'DSP' not in p.inner_text('#results')
    click('searchType:movie');p.fill('#query','Bahubali 2013')
    until(p,"document.querySelector('#results')?.textContent.includes('No matching titles')")
    click('searchType:people');p.fill('#query','Test Actor')
    until(p,"document.querySelector('#results')?.textContent.includes('Actor feature')")
    print('PASS Search filtering, optional extra title matches, OTT and theatrical statuses, year and cast search')
    click('go:iptv');p.wait_for_selector('.station')
    assert p.locator('#groups button').all_text_contents()==['Favourites','Recent','Telugu','India','English','All']
    click('ch:group5')
    assert p.locator('#channelRows h2').all_text_contents()==['Telugu 1','India 2','English 2']
    assert 'Canal' not in p.inner_text('#channelRows') and 'No HTTPS stream' in p.inner_text('#channelRows')
    p.fill('#channelSearch','alpha');assert p.locator('.station').count()==1
    click('ch:watch0')
    until(p,"document.querySelector('#liveStatus').textContent.includes('Live')",timeout=22000)
    until(frame('#liveFrame'),"document.querySelector('video').currentTime>0")
    assert {'/missing.m3u8','/channel.m3u8'}<=seen
    click('ch:star');click('ch:exit')
    assert not p.locator('iframe').count()
    p.fill('#channelSearch','');click('ch:group0')
    assert p.locator('.station').count()==1
    assert not errors,errors
    print('PASS IPTV ordering, search, favourites, HTTPS filter, failed URL fallback and decoded HLS via local sample')
    click('go:settings');click('scan')
    assert p.evaluate('profile.skipChecks') is True
    p.goto(base+'/index.html?tv=1')
    p.set_viewport_size(dict(width=960,height=540))
    click('user:0')
    until(p,"!Feed.running && !!document.querySelector('[data-act=\\\"details:t2\\\"]')")
    click('details:t2')
    p.wait_for_selector('#season')
    assert not p.locator('iframe').count()
    p.locator('.seasonKey.chosen').focus()
    p.keyboard.press('ArrowDown');p.keyboard.press('Enter')
    assert p.locator('.seasonKey.chosen').get_attribute('data-act')=='lib:season2'
    p.wait_for_selector('[data-act="lib:ep1"]')
    p.keyboard.press('ArrowRight')
    assert p.evaluate('document.activeElement.dataset.act')=='lib:ep1'
    p.keyboard.press('ArrowDown');p.keyboard.press('Enter')
    p.wait_for_selector('#onlineFrame')
    frame('#onlineFrame').wait_for_url('https://embed.vidrift.net/embed/tv/2/2/2**')
    p.keyboard.press('ArrowUp');assert p.locator('.odrawer').is_visible()
    p.keyboard.press('Escape');p.keyboard.press('Escape');p.wait_for_selector('#season')
    assert not errors,errors
    print('PASS TV remote season and episode navigation, player menu, Back and saved profile privacy choice')
    click('close')
    click('go:home')
    p.wait_for_selector('.homeChCard')
    p.locator('.homeChCard').first.focus()
    p.keyboard.press('ArrowUp')
    assert p.evaluate('document.activeElement.dataset.act')=='ch:telugu'
    p.keyboard.press('ArrowDown')
    assert p.evaluate("document.activeElement.matches('.homeChCard')")
    p.keyboard.press('Enter')
    p.wait_for_selector('#liveFrame')
    assert p.evaluate("page==='home'&&IPTV.active()")
    until(frame('#liveFrame'),"document.querySelector('video').currentTime>0",timeout=18000)
    p.keyboard.press('Escape')
    assert p.evaluate("document.activeElement.matches('.homeChCard')")
    p.keyboard.press('ArrowUp');p.keyboard.press('Enter')
    until(p,"document.querySelector('#groups .chosen')?.textContent==='Telugu'")
    p.locator('.station').first.focus()
    p.wait_for_selector('.miniLiveFrame',timeout=5200)
    assert not p.locator('#liveFrame').count()
    p.wait_for_selector('#liveFrame',timeout=9000)
    assert not p.locator('.miniLiveFrame').count()
    p.keyboard.press('Escape')
    assert p.evaluate("page==='iptv'&&!IPTV.active()")
    print('PASS Home direct playback, Open to Telugu, D-pad focus, preview, automatic playback, Back')
    click('go:home');click('details:m1')
    click('familyReview');click('reviewApply');click('close')
    click('switch');click('family')
    until(p,"!Feed.running && Family.active()")
    assert p.evaluate("profile.low && !!document.activeElement.closest('.familyQuick')")
    assert p.evaluate("ranking().map(m=>m.id)")==['m1']
    click('go:search');p.fill('#query','bahubali')
    p.wait_for_timeout(550)
    assert not p.locator('#results [data-act^="details:"]').count()
    click('go:settings');click('performance:max')
    assert p.evaluate("!profile.low")
    click('performance:lite')
    assert p.evaluate("profile.low")
    click('switch');click('user:0')
    until(p,"!Feed.running")
    assert p.evaluate('!Family.active() && !profile.low')
    click('details:m1');click('familyReview');click('reviewApply');click('close')
    click('switch');click('family')
    until(p,"!Feed.running && !!document.querySelector('.familyEmpty')")
    assert p.evaluate('!ranking().length && !profile.approved.length')
    assert not errors,errors
    print('PASS Family default Lite, approval, search isolation, profile-specific modes and revocation')
    # A brand-new TV context cannot reuse snapshots or language lists.
    p.close()
    p=b.new_page(viewport=dict(width=960,height=540))
    p.set_default_timeout(7500)
    paths=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda req:paths.append(urlparse(req.url).path))
    p.route('**/*',serve)
    p.goto(base+'/index.html?tv=1')
    assert p.evaluate('document.activeElement.dataset.act')=='family'
    p.keyboard.press('Enter')
    p.wait_for_selector('.homeChCard')
    assert p.evaluate("profile.family && profile.low && document.activeElement.matches('.quickChoice')")
    assert [url for url in paths if url.endswith('.m3u')]==['/iptv/languages/tel.m3u'],paths
    p.keyboard.press('Enter')
    until(p,"IPTV.loadedCount()===5&&!IPTV.isBusy()")
    assert '/iptv/index.m3u' in paths and '/iptv/countries/in.m3u' in paths
    click('ch:group3')
    stations=p.locator('.station')
    assert stations.count()==2
    stations.first.focus()
    p.keyboard.press('ArrowRight')
    assert stations.nth(1).evaluate('e=>document.activeElement===e')
    p.keyboard.press('ArrowLeft')
    assert stations.first.evaluate('e=>document.activeElement===e')
    click('go:sports');p.wait_for_selector('.sportCard')
    assert p.locator('.sportCard').count()==1 and 'India vs Australia' in p.inner_text('.sportCard')
    click('sp:watch:sf:cric');p.wait_for_selector('#sportsFrame')
    p.keyboard.press('ArrowRight');p.keyboard.press('Enter')
    until(p,"document.activeElement.id==='sportsFrame'")
    p.evaluate('window.ottBack()')
    assert p.evaluate("document.activeElement.dataset.act==='sp:focus'")
    p.keyboard.press('Escape')
    assert not p.locator('iframe').count()
    click('go:settings');click('remoteHelp');p.keyboard.press('Escape')
    assert not errors,errors
    print('PASS Fresh Family TV loads one playlist before Open. Full directory, cricket, player focus and remote guide work.')
    b.close()
