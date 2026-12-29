"""Exercise real client code with deterministic metadata and no internet access."""
import json,os
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
web=Path(__file__).resolve().parents[1]/'web'
base='https://ottpro.example'
calls=[]; problems=[]
seq=0
outage=False
def row(i,name,date):
    return dict(media_type='movie',title=name,id=i,release_date=date,vote_average=6.2,vote_count=110,
        original_language='te',genre_ids=[28],backdrop_path='/wide.jpg',poster_path='/poster.jpg',overview='A story from Hyderabad.')
def route(r):
    u=urlparse(r.request.url)
    q=parse_qs(u.query)
    if u.hostname in ('raw.githubusercontent.com','iptv-org.github.io'):
        r.fulfill(status=404,headers={'Access-Control-Allow-Origin':'*'});return
    if u.hostname=='ottpro.example' and u.path=='/config.js':
        r.fulfill(body="const TMDB_CREDENTIAL='00000000000000000000000000000000',CRICKET_KEY=''",content_type='application/javascript');return
    if u.hostname=='ottpro.example':
        path=(web/u.path.lstrip('/')).resolve()
        if web in path.parents and path.is_file():
            r.fulfill(path=str(path));return
    elif u.hostname=='image.tmdb.org':
        assert 'api_key' not in q
        r.fulfill(path=str(web/'art'/'sample-wide.jpg'));return
    elif u.hostname=='api.themoviedb.org':
        assert len(q.get('api_key',[''])[0])==32 and 'authorization' not in r.request.headers
        calls.append(u.path)
        if outage:r.abort();return
        data={}
        if 'discover/' in u.path:
            assert q['watch_region']==['IN'] and q['with_watch_monetization_types']==['flatrate|free|ads']
            assert q['with_original_language'][0] in ['te','en']
            if 'movie' in u.path:
                assert 'primary_release_date.lte' in q
                data={'results':[row(10000001,'December release '+str(seq),'2026-12-18'),row(10000002,'October release','2026-10-10'),row(10000006,'Other','2026-10-11'),row(10000003,'Tomorrow','2099-11-01')]}
            else:
                assert 'first_air_date.lte' in q
                data={'results':[]}
        elif 'trending/' in u.path:data={'results':[row(10000004,'Daily title','2026-10-15')]}
        elif 'search/' in u.path:
            data={'results':[row(10000005,'Remote only','2026-09-10')]}
        elif 'movie/' in u.path:
            num=u.path.split('/')[3]
            data={'imdb_id':'tt'+num}
    elif u.hostname=='api.agregarr.org':
        assert set(q)=={'id'} and 'authorization' not in r.request.headers
        assert all(x.startswith('tt') and x[2:].isdigit() for x in q['id'])
        data=[dict(imdbId=x,rating=9.9 if x=='tt10000002' else 7.5,votes=35000) for x in q['id'] if x in ['tt10000002','tt10000001']]
        calls.append('ratings')
    else:
        problems.append('unexpected host');r.abort();return
    r.fulfill(status=200,content_type='application/json',body=json.dumps(data),headers={'Access-Control-Allow-Origin':'*'})
def click(a):
    p.locator('[data-act="'+a+'"]').first.click()
def ready():
    for _ in range(120):
        p.wait_for_timeout(70)
        if p.evaluate("!Feed.running && page==='home'"):return
    raise AssertionError('Feed was not ready')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None)
    p=browser.new_page(viewport={'width':1366,'height':820})
    p.route('**/*',route);p.set_default_timeout(8500)
    p.on('pageerror',lambda e:problems.append(str(e).split('http')[0][:100]))
    p.goto(base+'/index.html')
    assert not calls
    for a in ['create','continue','lang:te','lang:en','continue','preferred:cinelite','continue']:click(a)
    ready()
    assert 'ratings' in calls
    assert p.evaluate("profile.online.provider==='cinelite'")
    assert p.evaluate("!live.some(x=>x.title==='Tomorrow')")
    assert p.evaluate("live.find(x=>x.id==='m10000002').imdb===9.9")
    assert p.locator('.shelf:has(h2:text-is("Latest releases")) .tile').first.get_attribute('title')=='December release 0'
    assert p.locator('.shelf:has(h2:text-is("Highest rated on IMDb")) .tile').first.get_attribute('title')=='October release'
    assert not p.locator('[data-score="m10000004"]').count()
    assert p.locator('[data-score="m10000006"]').first.inner_text().endswith('TMDB')
    assert p.evaluate('!JSON.stringify(localStorage).includes(TMDB_CREDENTIAL)')
    click('go:discover');click('sort:IMDb rating')
    assert p.locator('.grid .tile').first.get_attribute('title')=='October release'
    click('sort:Newest')
    assert p.locator('.grid .tile').first.get_attribute('title')=='December release 0'
    click('go:home')
    first=p.locator('.preview').first.get_attribute('title')
    num=calls.count('/3/discover/movie')
    seq=1
    p.reload()
    click('user:0');ready()
    assert calls.count('/3/discover/movie')>num
    assert p.locator('.preview').first.get_attribute('title')!=first
    assert 'December release 1' in p.locator('#feed').inner_text()
    seq=2
    click('refresh');ready()
    assert 'December release 2' in p.locator('#feed').inner_text()
    click('go:search');p.fill('#query','remote only')
    p.wait_for_selector('.grid [data-act="details:m10000005"]')
    click('details:m10000005');click('online:configure')
    assert p.locator('[data-act="online:cinelite"]').get_attribute('aria-pressed')=='true'
    click('close')
    outage=True
    p.reload();click('user:0');ready()
    assert 'Saved catalogue' in p.inner_text('#feedText')
    assert 'December release 2' in p.inner_text('#feed')
    click('go:search');p.fill('#query','Aakasamlo Oka Tara')
    assert not p.locator('[data-act="details:m1322273"]').count()
    p.wait_for_selector('.lookup:has-text("Live search unavailable")')
    click('go:settings');click('network')
    assert not p.evaluate('Feed.enabled()')
    n=len(calls)
    p.reload();click('user:0');ready()
    assert len(calls)==n and not p.evaluate('!!sessionToken')
    assert not problems,problems
    print('PASS Fresh discovery on profile open, refresh, language queries, date order, IMDb ranking, TMDB fallback and search')
    print('PASS Profile player defaults, cached catalogue after outage, no static search override, offline switch and key isolation')
    browser.close()
