"""public/의 화면과 tires.json으로 dist/에 정적 페이지를 만든다: 첫 화면, 타이어별, 크기별."""
import hashlib, html, json, os, re, shutil, sys
from urllib.parse import quote
from collections import defaultdict
from datetime import datetime, timezone
SITE = os.environ.get('SITE_URL', 'https://www.jblee.app/bitgil').rstrip('/')
E = html.escape
D = json.load(open('public/tires.json')); T = D['tires']
slug = lambda s: re.sub(r'[^0-9a-z가-힣]+', '-', s.lower().replace('+', ' 플러스')).strip('-')
sslug = lambda s: s.replace('/', '-')
grade = lambda t, s: max(t['sizes'][s])
by = defaultdict(list)
for t in T:
    for s in t['sizes']: by[s].append(t)
SIZES = sorted((s for s in by if len(by[s]) > 1), key=lambda s: (s[-2:], s))
PAGED = [s for s in SIZES if len(by[s]) >= 4]
G = {1: 1.55, 2: 1.4, 3: 1.25, 4: 1.1}
dist = lambda g: 66 / G[g]

Q = 'https://www.genrank.com/ko-kr/q/'
def q_link(t):
    q = t['quote']
    return f'{D["week"]} 주 답 {D["answers"]}개 중 {t["said"]}개에 나와요 · <a href="{Q}{q["slug"]}" aria-label="“{E(q["q"])}”에 한 {E(q["ai"])} 답 원문">{E(q["ai"])} 원문</a>'

def said(t, s):
    q = t['quote']['text']
    return f'<article><h3>{E(t["name"])} <b class="g g{grade(t, s)}">{grade(t, s)}등급</b>{" <small>여름용</small>" if t["summer"] else ""}</h3><p>{"“" + E(q) + "”" if q else "추천 목록에 이름이 나왔어요."}</p><p class="by">{q_link(t)}</p></article>'

def mode(t):
    """제품에서 가장 흔한 등급. 같으면 낮은 쪽"""
    c = defaultdict(int)
    for k in t['sizes']: c[grade(t, k)] += 1
    return max(c, key=lambda g: (c[g], g))

def lead(s):
    """그 크기에서 가장 많이 추천된 제품. 공동 1위면 없다."""
    m = max(t['said'] for t in by[s]); l = [t for t in by[s] if t['said'] == m]
    return l[0] if len(l) == 1 else None

def what(a, b, s):
    l = lead(s)
    if l in (a, b): return f'{"파란" if l is a else "흰"} 차가 이 크기의 AI 추천 1위예요'
    return '둘 다 AI가 빗길에 좋다던 타이어예요' if a['wet'] and b['wet'] else '둘 다 AI가 추천한 타이어예요'

def size_list(s, up):
    out = ''
    for g in (1, 2, 3, 4):
        ts = [t for t in by[s] if grade(t, s) == g]
        if ts: out += f'<dt>{g}등급 <span>1등급보다 약 {round(dist(g) - dist(1))}m 더</span></dt><dd>' + ', '.join(f'<a href="{up}t/{slug(t["name"])}/">{E(t["name"])}</a>' + (" (여름용)" if t["summer"] else "") for t in ts) + '</dd>' if g > 1 else f'<dt>1등급 <span>가장 빨리 서요</span></dt><dd>' + ', '.join(f'<a href="{up}t/{slug(t["name"])}/">{E(t["name"])}</a>' + (" (여름용)" if t["summer"] else "") for t in ts) + '</dd>'
    return f'<dl class="grades">{out}</dl>'

# 브라우저가 파일을 10분씩 들고 있어서, 내용이 바뀌면 주소도 바뀌게 버전을 붙인다. 새 배포와 예전 파일이 섞이지 않는다.
VER = hashlib.sha256(open('public/style.css', 'rb').read()).hexdigest()[:8]
stamp = lambda x: x.replace('style.css"', f'style.css?v={VER}"')
# 화면 코드와 자료는 첫 HTML에 함께 넣는다. 페이지가 열리면 더 받을 것이 없어, 중간에 끊겨도 밟을 수 있다.
CODE = '\n'.join(re.sub(r'^import .*\n', '', re.sub(r'^export ', '', open(f'public/{f}.js').read(), flags=re.M), flags=re.M).strip() for f in ('brake', 'load', 'tilt', 'app'))
if re.search(r'</script|^(import|export)\b', CODE, re.M): sys.exit('첫 HTML에 넣을 수 없는 코드가 있다')
DATA = open('public/tires.json').read().replace('</', '<\\/')
# 첫 화면에 필요한 스타일은 첫 HTML에 넣어 바로 그리고, 나머지는 style.css로 받는다.
FIRST_CSS, REST_CSS = open('public/style.css').read().split('/* 여기까지 첫 HTML에 들어간다 */\n')
TPL = stamp(open('public/index.html').read().replace('{{CSS}}', FIRST_CSS.strip()))
def top_section():
    """가장 많이 추천된 제품이 크기마다 몇 등급인지: 타이어 그림 하나가 크기 하나"""
    k = D['top']; mid = k['n'] - k['low'] - k['high']; r = k['rest']
    if k['n'] < 30 or k['low'] <= k['luck']: return '' # 새 주 자료에서 이 이야기가 성립하지 않으면 싣지 않는다
    dots = f'<i class="d4"></i>' * k['low'] + '<i></i>' * mid + '<i class="d1"></i>' * k['high']
    return f'''<section class="found" id="top"><h2>AI가 가장 많이 추천한 타이어,<br>{k["n"]}개 크기 중 {k["low"]}개에서<br>빗길 등급이 꼴찌예요</h2><p>AI가 추천한 제품끼리 견줬어요. 아무거나 골랐다면 {k["luck"]}개쯤이에요.</p>
<div class="dots" role="img" aria-label="타이어 크기 {k["n"]}개 중 꼴찌 {k["low"]}개, 중간 {mid}개, 가장 높은 등급 {k["high"]}개">{dots}</div><p class="key"><span class="d4">꼴찌 {k["low"]}</span><span>중간 {mid}</span><span class="d1">가장 높음 {k["high"]}</span></p>
<p class="tip">타이어 하나가 크기 하나예요. 여름용은 뺐고, 등급이 같으면 함께 꼴찌로 셌어요. {E(k["lead"])} 없이 세도 {r["n"]}개 중 {r["low"]}개예요.</p><p class="tip">{D["week"]} 주 · <a href="https://www.genrank.com/ko-kr/c/products-vehicles-tires">GenRank 타이어 순위</a></p></section>'''

def praise(s):
    """AI가 빗길에 좋다고 한 제품과 실제 등급"""
    w = [t for t in T if t['wet']]
    if len(w) < 4: return ''
    low = sum(mode(t) >= 3 for t in w)
    rows = ''.join(f'<li><button type="button"><b class="g g{grade(t, s)}">{grade(t, s)}등급</b><span>{E(t["name"])}</span><em>{round(dist(grade(t, s)))}m</em></button><p><span>“{E(t["quote"]["text"])}”</span> <a href="{Q}{t["quote"]["slug"]}">{E(t["quote"]["ai"])} 원문</a></p></li>' for t in sorted((t for t in w if s in t['sizes']), key=lambda t: grade(t, s)))
    return f'<section><h2>“빗길에 좋다”던 {len(w)}개,<br>{low}개는 3·4등급이에요</h2><p>{D["week"]} 주 AI 답이에요. 누르면 그 타이어로 달려요.</p><h3 id="wet-size">{s}로 보면</h3><ul id="wet">{rows}</ul><p class="tip">제조사가 등급을 낮춰 신고했을 수도 있어요.</p></section>'

def risers():
    """지난 3주 평균보다 추천이 늘어난 제품"""
    up = sorted((t for t in T if t['now'] >= 3 and t['now'] - t['was'] >= 1), key=lambda t: t['was'] - t['now'])[:4]
    if not up: return ''
    li = ''.join(f'<li><span><a href="{{{{UP}}}}t/{slug(t["name"])}/">{E(t["name"])}</a><small>지난 3주 평균 {t["was"]:g}번</small></span><b class="g g{mode(t)}">주로 {mode(t)}등급</b><em>{t["now"]}번</em></li>' for t in up)
    return f'<section id="up"><h2>이번 주 추천이<br>늘어난 타이어</h2><p>{D["week"]} 주에 AI가 말한 횟수예요. 매주 월요일에 다시 세요.</p><ul class="gear up">{li}</ul></section>'

def og(path):
    """페이지마다 다른 공유 그림. tools/og.swift가 만들고, 아직 없으면 기본 그림을 쓴다."""
    f = 'og/' + hashlib.sha256(path.encode()).hexdigest()[:10] + '.jpg'
    return f if path and os.path.exists('public/' + f) else 'og.png'

def page(path, title, desc, name, s, a, b, extra):
    up = '../' * path.count('/')
    x = TPL
    for k, v in {'FOUND': '' if path.startswith('t/') else (top_section() + praise(s) + risers() if not path else praise(s)), 'OG': og(path), 'MODE': 'rain', 'NAV': nav(up, False), 'TITLE': E(title), 'DESC': E(desc), 'URL': f'{SITE}/{quote(path)}', 'SITE': SITE, 'UP': up, 'NAME': name, 'SIZE': s, 'A': E(a['name']), 'B': E(b['name']),
                 'SIZEOPT': f'<option>{s}</option>', 'AOPT': f'<option>{E(a["name"])}</option>', 'BOPT': f'<option>{E(b["name"])}</option>',
                 'HOME': '' if path else ' data-home="1"',
                 'LINE': 'AI 추천 타이어 둘,<br>빗길에서 누가 먼저 설까요?', 'WHAT': E(what(a, b, s)), 'SAID': said(a, s) + said(b, s), 'EXTRA': extra, 'WEEK': D['week']}.items(): x = x.replace('{{' + k + '}}', v)
    if '{{' in x.replace('{{DATA}}', '').replace('{{CODE}}', ''): sys.exit('채우지 않은 자리: ' + path)
    os.makedirs('dist/' + path, exist_ok=True); open(f'dist/{path}index.html', 'w').write(re.sub(r'<!--/?\w+-->', '', x).replace('{{DATA}}', DATA).replace('{{CODE}}', CODE))
    return f'{SITE}/{quote(path)}'

GEAR = [ # 눈길에서 쓸 수 있는지: 등급 색, 판정, 이름, 한 줄 안내
    (1, '알맞아요', '스노우 타이어', '네 바퀴 모두 끼워요.'),
    (2, '가능', '올웨더', '눈송이 표시가 있는 것만. 빙판은 조심해요.'),
    (3, '조심', '사계절용', 'M+S 글자는 눈길 인증이 아니에요.'),
    (4, '안 돼요', '여름용', '추우면 고무가 굳어 접지력이 떨어져요.'),
    (0, '눈 위에서만', '스노체인', '30km/h 아래로 달리고, 눈이 없으면 바로 벗겨요.')]
MARK = '<svg viewBox="0 0 120 96" role="img" aria-label="산봉우리 세 개 안에 눈송이가 있는 표시"><path d="M6 90 30 40l10 13L60 8l20 45 10-13 24 50Z" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/><g stroke="currentColor" stroke-width="4" stroke-linecap="round">' + ''.join(f'<g transform="rotate({a} 60 60)"><path d="M60 60V41M60 48l-5-5M60 48l5-5"/></g>' for a in range(0, 360, 60)) + '</g></svg>'
def nav(up, snow):
    on = ' aria-current="page"'
    return f'<a href="{up or "./"}"{"" if snow else on}>빗길</a><a href="{up}snow/"{on if snow else ""}>눈길</a>'
def snow_page():
    w = json.load(open('public/snow.json')); n = w['answers']
    q = f'<a href="https://www.genrank.com/ko-kr/q/{w["slug"]}">“{E(w["q"])}”</a>'
    pick = ''.join(f'<div><p class="tag c{i}">{k}</p><p id="r{"ab"[i]}"></p></div>' for i, k in enumerate(('사계절용', '스노우 타이어')))
    gear = ''.join(f'<li><b class="g g{g}">{v}</b><span>{k}<small>{s}</small></span></li>' for g, v, k, s in GEAR)
    tires = ''.join(f'<li><span>{E(t["name"])}<small>{E(t["maker"])}</small></span><em>{t["said"]}개</em></li>' for t in w['tires'])
    chain = '스노체인은 한 번도 나오지 않았어요.' if not w['chain'] else f'스노체인은 {w["chain"]}개 답에 나왔어요.'
    why = f'''<section id="check"><h2>내 타이어로 눈길,<br>괜찮을까요?</h2><ul class="gear">{gear}</ul><p class="tip">차마다 달라요. 체인은 차 설명서를 먼저 보세요.</p><p class="acts one"><button id="link" type="button">결과 보내기</button></p><p id="told" role="status"></p></section>
<section class="mark"><h2>{"AI " + str(n) + "개가 모두<br>말한 표시" if w["mark"] == n else f"AI {n}개 중 {w['mark']}개가<br>말한 표시"}</h2><div>{MARK}<p>타이어 옆면에서 찾아보세요. 눈길 시험을 통과했다는 뜻이에요. 빙판까지 보장하지는 않아요.</p></div></section>
<section><h2>AI가 말한 스노우 타이어</h2><p>{q}에 답한 AI {n}개 중 몇 개가 말했는지 셌어요. {chain}</p><ul class="gear">{tires}</ul></section>
<footer><p>한국타이어가 시속 40km 눈길에서 시험한 거리예요. 실제로는 차와 노면, 기온에 따라 달라요.</p>
<p>출처: GenRank.com({w["week"]} 주), <a href="https://www.newsis.com/view/NISX20261224_0003922942">한국타이어 시험(뉴시스)</a>, <a href="https://inews24.com/view/2015902">눈길 표시(아이뉴스24)</a>, <a href="https://ownersmanual.hyundai.com/full_webhelp/DN8HEV/2026/ko_KR/id6d1ea5987c0.html">체인(현대차 설명서)</a></p></footer>'''
    x = TPL
    for k, v in {'set': '<span>시속 40km</span>', 'pick': pick, 'why': why, 'data': ''}.items():
        x, c = re.subn(f'<!--{k}-->.*?<!--/{k}-->', lambda m: v, x, flags=re.S)
        if c != 1: sys.exit('눈길 화면 자리 없음: ' + k)
    for k, v in {'OG': 'og-snow.png', 'MODE': 'snow', 'NAV': nav('../', True), 'TITLE': '눈길 몇 미터 | 스노우 타이어와 사계절 타이어, 어느 쪽이 먼저 설까', 'DESC': '시속 40km 눈길에서 브레이크를 밟아 보세요. 스노우 타이어와 사계절용의 차이, 올웨더와 스노체인을 눈길에서 써도 되는지 알려 줘요.',
                 'URL': f'{SITE}/snow/', 'SITE': SITE, 'UP': '../', 'NAME': '<a href="./">몇 미터</a>', 'SIZE': '', 'A': '사계절용', 'B': '스노우 타이어', 'HOME': '', 'LINE': '스노우 타이어,<br>눈길에서 먼저 설까요?', 'WHAT': '시속 40km, 한국타이어 시험 기준'}.items(): x = x.replace('{{' + k + '}}', v)
    if '{{' in x.replace('{{CODE}}', ''): sys.exit('채우지 않은 자리: snow/')
    os.makedirs('dist/snow', exist_ok=True); open('dist/snow/index.html', 'w').write(x.replace('{{CODE}}', CODE))
    return f'{SITE}/snow/'

def help_list():
    """화면이 안 될 때 나오는 말. 화면과 같은 말을 load.js의 SAY에서 읽어 온다."""
    js = open('public/load.js').read(); say = dict(re.findall(r"^  (\w+): '([^']+)'", js, re.M)); say['status'] = re.search(r'status: .*?`([^`]+)`', js)[1].replace('${code}', '503')
    again = f'“{say["retry"]}”를 눌러 주세요.'
    rows = [('2.5초 넘게 느릴 때', say['slow'], '기다리면 이어서 받아요.'), ('12초가 넘을 때', say['late'], again), ('인터넷이 끊겼을 때', say['offline'], again), ('서버 오류일 때', say['status'], again),
            ('자료가 깨졌을 때', say['broken'], again), ('추천 타이어가 없을 때', say['empty'], again), ('기울기를 못 읽을 때', '기울기를 못 읽었어요. 버튼으로 밟아요', '노란 버튼으로 밟으면 돼요.')]
    return '<details><summary>화면이 안 될 때</summary><p class="tip">타이어 자료는 이 페이지에 들어 있어, 한 번 열면 인터넷이 끊겨도 밟을 수 있어요. 자료가 비었거나 오래됐을 때만 새로 받고, 안 되면 이렇게 알려요.</p><dl class="help">' + ''.join(f'<dt>{a}</dt><dd>“{E(b)}” {c}</dd>' for a, b, c in rows) + '</dl></details>'

def rival(t, s):
    """같은 크기에서 등급이 다른, 가장 자주 추천된 제품"""
    o = [x for x in by[s] if x is not t]
    return next((x for x in o if grade(x, s) != grade(t, s)), o[0])

def main():
    shutil.rmtree('dist', ignore_errors=True); os.makedirs('dist')
    for f in ('tires.json', 'og.png', 'og-snow.png'):
        if os.path.exists('public/' + f): shutil.copy('public/' + f, 'dist/' + f)
    if os.path.isdir('public/og'): shutil.copytree('public/og', 'dist/og')
    open('dist/style.css', 'w').write(REST_CSS)
    urls = []
    s0 = '235/55R18'; a = lead(s0) or by[s0][0]; b = next((t for t in sorted(by[s0], key=lambda t: (grade(t, s0), not t['wet'])) if not t['summer'] and grade(t, s0) < grade(a, s0)), rival(a, s0)) # AI 추천 1위와, 더 잘 서는 사계절용
    links = '<section class="index"><details><summary>크기별로 보기</summary><p class="links">' + ' '.join(f'<a href="s/{sslug(s)}/">{s}</a>' for s in sorted(PAGED, key=lambda s: -len(by[s]))[:24]) + '</p></details><details><summary>타이어별로 보기</summary><p class="links">' + ' '.join(f'<a href="t/{slug(t["name"])}/">{E(t["name"])}</a>' for t in T) + '</p></details>' + help_list() + '</section>'
    urls.append(page('', '빗길 몇 미터 | AI 추천 1위 타이어, 빗길에서 먼저 설까', 'AI가 가장 많이 추천한 타이어를 빗길에 달리게 하고 브레이크를 밟아 보세요. 내 타이어 크기의 공식 젖은 노면 등급으로 몇 미터 더 밀리는지 보여줘요.', '몇 미터', s0, a, b, links))
    urls.append(snow_page())
    for t in T:
        ss = [s for s in t['sizes'] if len(by[s]) > 1]
        if not ss: continue
        s = max(ss, key=lambda s: (grade(rival(t, s), s) != grade(t, s), grade(t, s) == mode(t), len(by[s]))); r = rival(t, s) # 그 제품에서 가장 흔한 등급인 크기
        cnt = defaultdict(list)
        for k in t['sizes']: cnt[grade(t, k)].append(k)
        top = ', '.join(f'{g}등급 {len(v)}개' for g, v in sorted(cnt.items()))
        avg = f' 지난 3주 평균은 {t["was"]:g}번이에요.' if t['now'] == t['said'] else ''
        ex = f'<section><h2>{E(t["name"])}, 크기마다 달라요</h2><p>{len(t["sizes"])}개 크기 중 {top}</p><p class="tip">{D["week"]} 주에 AI가 {t["said"]}번 추천했어요.{avg} <a href="https://www.genrank.com/ko-kr/e/{quote(t["page"])}">GenRank에서 보기</a></p><dl class="grades">' + ''.join(f'<dt>{g}등급</dt><dd>' + ', '.join(f'<a href="../../s/{sslug(k)}/">{k}</a>' if k in PAGED else k for k in sorted(v, key=lambda k: (k[-2:], k))) + '</dd>' for g, v in sorted(cnt.items())) + '</dl></section>'
        urls.append(page(f't/{slug(t["name"])}/', f'{t["name"]} 빗길 등급: {top} | 빗길 몇 미터', f'AI가 추천한 {t["name"]}의 젖은 노면 등급을 크기별로 보고, 다른 타이어와 나란히 브레이크를 밟아 보세요. {top}.', f'<a href="../../">몇 미터</a><span> / {E(t["name"])}</span>', s, t, r, ex))
    for s in PAGED:
        ts = by[s]; best = min(grade(t, s) for t in ts); a = ts[0]; b = rival(a, s); n = sum(grade(t, s) == best for t in ts)
        ex = f'<section><h2>{s}에 맞는 AI 추천 타이어</h2><p>{len(ts)}개가 있어요. 여름용은 겨울에 맞지 않아요.</p>' + size_list(s, '../../') + '</section>'
        urls.append(page(f's/{sslug(s)}/', f'{s} 빗길에 잘 서는 AI 추천 타이어 {len(ts)}개 | 빗길 몇 미터', f'{s} 크기로 등록된 AI 추천 타이어 {len(ts)}개를 공식 젖은 노면 등급으로 나눴어요. 가장 높은 {best}등급은 {n}개예요. 두 개를 골라 브레이크를 밟아 보세요.', f'<a href="../../">몇 미터</a><span> / {s}</span>', s, a, b, ex))
    open('dist/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{E(u)}</loc><lastmod>{D["week"]}</lastmod></url>' for u in urls) + '</urlset>')
    now = datetime.now(timezone.utc); y = now.year + ((now.month, now.day) > (6, 10)) # 장마 전인 6월 10일, 해마다
    ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bitgil//KO', 'BEGIN:VEVENT', 'UID:tire-check@bitgil', f'DTSTAMP:{now:%Y%m%dT%H%M%SZ}', f'DTSTART;VALUE=DATE:{y}0610', 'RRULE:FREQ=YEARLY', 'SUMMARY:장마 전 타이어 확인',
           f'URL:{SITE}/', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:장마 전 타이어 확인', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '']
    open('dist/tire-check.ics', 'w', newline='').write('\r\n'.join(ics))
    open('dist/robots.txt', 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n'); open('dist/.nojekyll', 'w').close()
    print(len(urls), '페이지')
if __name__ == '__main__': main()
