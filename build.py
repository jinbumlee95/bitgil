"""public/의 화면과 tires.json으로 dist/에 정적 페이지를 만든다: 첫 화면, 타이어별, 크기별."""
import html, json, os, re, shutil, sys
from urllib.parse import quote
from collections import defaultdict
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

def q_link(t):
    q = t['quote']
    return f'{E(q["ai"])}, <a href="https://www.genrank.com/ko-kr/q/{q["slug"]}">“{E(q["q"])}”에 한 답</a> ({D["week"]} 주) · 추천 답 {D["answers"]}개 중 {t["said"]}개에 나와요'

def said(t, s):
    q = t['quote']['text']
    return f'<article><h3>{E(t["name"])} <b class="g g{grade(t, s)}">{grade(t, s)}등급</b>{" <small>여름용</small>" if t["summer"] else ""}</h3><p>{"“" + E(q) + "”" if q else "추천 목록에 이름이 나왔어요."}</p><p class="by">{q_link(t)}</p></article>'

def size_list(s, up):
    out = ''
    for g in (1, 2, 3, 4):
        ts = [t for t in by[s] if grade(t, s) == g]
        if ts: out += f'<dt>{g}등급 <span>1등급보다 약 {round(dist(g) - dist(1))}m 더</span></dt><dd>' + ', '.join(f'<a href="{up}t/{slug(t["name"])}/">{E(t["name"])}</a>' + (" (여름용)" if t["summer"] else "") for t in ts) + '</dd>' if g > 1 else f'<dt>1등급 <span>가장 빨리 서요</span></dt><dd>' + ', '.join(f'<a href="{up}t/{slug(t["name"])}/">{E(t["name"])}</a>' + (" (여름용)" if t["summer"] else "") for t in ts) + '</dd>'
    return f'<dl class="grades">{out}</dl>'

TPL = open('public/index.html').read()
def found(s):
    """AI가 빗길에 좋다고 한 제품과 실제 등급"""
    w = [t for t in T if t['wet']]
    if len(w) < 4: return ''
    def mode(t):
        c = defaultdict(int)
        for k in t['sizes']: c[grade(t, k)] += 1
        return max(c, key=lambda g: (c[g], g))
    low = sum(mode(t) >= 3 for t in w); one = sum(mode(t) == 1 for t in w)
    n = defaultdict(int)
    for t in w: n[mode(t)] += 1
    chart = '<ol class="dist">' + ''.join(f'<li><span>{"<i></i>" * n[g]}</span><b>{g}등급</b>{n[g]}개</li>' for g in (1, 2, 3, 4)) + '</ol>'
    rows = ''.join(f'<li><button type="button"><b class="g g{grade(t, s)}">{grade(t, s)}등급</b><span>{E(t["name"])}<small>{E(t["quote"]["ai"])} “{E(t["quote"]["text"])}”</small></span><em>{round(dist(grade(t, s)))}m</em></button></li>' for t in sorted((t for t in w if s in t['sizes']), key=lambda t: grade(t, s)))
    return f'<section class="found"><h2>AI가 빗길에 좋다던 {len(w)}개,<br>{low}개는 3·4등급이에요</h2><p>1등급이 가장 잘 서고 4등급이 가장 많이 밀려요. {"1등급이 가장 많은 제품은 없었어요." if not one else ""}</p>{chart}<p class="tip">제품마다 등록된 크기에서 가장 많은 등급으로 셌어요.</p><h3 id="wet-size">{s}로 보면</h3><ul id="wet">{rows}</ul><p class="tip">시험에서 잘 선 제품도 제조사가 등급을 낮춰 신고했을 수 있어요. AI가 틀렸다는 뜻이 아니라, 가게에 한 번 더 물어볼 이유예요.</p></section>'

def page(path, title, desc, name, s, a, b, extra):
    up = '../' * path.count('/')
    x = TPL
    for k, v in {'TITLE': E(title), 'DESC': E(desc), 'URL': f'{SITE}/{quote(path)}', 'SITE': SITE, 'UP': up, 'NAME': name, 'SIZE': s, 'A': E(a['name']), 'B': E(b['name']),
                 'SIZEOPT': f'<option>{s}</option>', 'AOPT': f'<option>{E(a["name"])}</option>', 'BOPT': f'<option>{E(b["name"])}</option>',
                 'HOME': '' if path else ' data-home="1"', 'FOUND': found(s) if not path.startswith('t/') else '',
                 'LINE': '둘 다 AI가 빗길에 좋다던 타이어,<br>어느 쪽이 먼저 설까요?' if a['wet'] and b['wet'] else 'AI가 추천한 타이어 두 개,<br>어느 쪽이 먼저 설까요?', 'SAID': said(a, s) + said(b, s), 'EXTRA': extra, 'WEEK': D['week']}.items(): x = x.replace('{{' + k + '}}', v)
    if '{{' in x: sys.exit('채우지 않은 자리: ' + path)
    os.makedirs('dist/' + path, exist_ok=True); open(f'dist/{path}index.html', 'w').write(x)
    return f'{SITE}/{quote(path)}'

def rival(t, s):
    """같은 크기에서 등급이 다른, 가장 자주 추천된 제품"""
    o = [x for x in by[s] if x is not t]
    return next((x for x in o if grade(x, s) != grade(t, s)), o[0])

def main():
    shutil.rmtree('dist', ignore_errors=True); os.makedirs('dist')
    for f in ('style.css', 'app.js', 'brake.js', 'load.js', 'tires.json', 'og.png'):
        if os.path.exists('public/' + f): shutil.copy('public/' + f, 'dist/' + f)
    urls = []
    s0 = '235/55R19'; a, b = (next(t for t in by[s0] if t['name'] == n) for n in ('크루젠 HP51', '익스트림콘택트 DWS06+')) if {'크루젠 HP51', '익스트림콘택트 DWS06+'} <= {t['name'] for t in by[s0]} else (by[s0][0], rival(by[s0][0], s0))
    links = '<section><h2>크기별로 보기</h2><p class="links">' + ' '.join(f'<a href="s/{sslug(s)}/">{s}</a>' for s in sorted(PAGED, key=lambda s: -len(by[s]))[:24]) + '</p></section><section><h2>타이어별로 보기</h2><p class="links">' + ' '.join(f'<a href="t/{slug(t["name"])}/">{E(t["name"])}</a>' for t in T) + '</p></section>'
    urls.append(page('', '빗길 몇 미터 | AI가 빗길에 좋다던 타이어, 진짜 먼저 설까', 'AI가 추천한 타이어 두 개를 빗길에 나란히 달리게 하고 브레이크를 밟아 보세요. 내 타이어 크기의 공식 젖은 노면 등급으로 몇 미터 더 밀리는지 보여줘요.', '빗길 몇 미터', s0, a, b, links))
    for t in T:
        ss = [s for s in t['sizes'] if len(by[s]) > 1]
        if not ss: continue
        s = max(ss, key=lambda s: (grade(rival(t, s), s) != grade(t, s), len(by[s]))); r = rival(t, s)
        cnt = defaultdict(list)
        for k in t['sizes']: cnt[grade(t, k)].append(k)
        top = ', '.join(f'{g}등급 {len(v)}개' for g, v in sorted(cnt.items()))
        ex = f'<section><h2>{E(t["name"])}, 크기마다 이렇게 달라요</h2><p>등록된 {len(t["sizes"])}개 크기 중 {top}예요.</p><dl class="grades">' + ''.join(f'<dt>{g}등급</dt><dd>' + ', '.join(f'<a href="../../s/{sslug(k)}/">{k}</a>' if k in PAGED else k for k in sorted(v, key=lambda k: (k[-2:], k))) + '</dd>' for g, v in sorted(cnt.items())) + '</dl></section>'
        urls.append(page(f't/{slug(t["name"])}/', f'{t["name"]} 빗길 등급: {top} | 빗길 몇 미터', f'AI가 추천한 {t["name"]}의 젖은 노면 등급을 크기별로 보고, 다른 타이어와 나란히 브레이크를 밟아 보세요. {top}.', f'<a href="../../">빗길 몇 미터</a> / {E(t["name"])}', s, t, r, ex))
    for s in PAGED:
        ts = by[s]; best = min(grade(t, s) for t in ts); a = ts[0]; b = rival(a, s); n = sum(grade(t, s) == best for t in ts)
        ex = f'<section><h2>{s}에 맞는 AI 추천 타이어</h2><p>AI가 이름을 말한 타이어 중 {len(ts)}개가 이 크기로 등록돼 있어요. 여름용은 눈길과 영하의 날씨에 맞지 않아요.</p>' + size_list(s, '../../') + '</section>'
        urls.append(page(f's/{sslug(s)}/', f'{s} 빗길에 잘 서는 AI 추천 타이어 {len(ts)}개 | 빗길 몇 미터', f'{s} 크기로 등록된 AI 추천 타이어 {len(ts)}개를 공식 젖은 노면 등급으로 나눴어요. 가장 높은 {best}등급은 {n}개예요. 두 개를 골라 브레이크를 밟아 보세요.', f'<a href="../../">빗길 몇 미터</a> / {s}', s, a, b, ex))
    open('dist/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{E(u)}</loc><lastmod>{D["week"]}</lastmod></url>' for u in urls) + '</urlset>')
    open('dist/robots.txt', 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n'); open('dist/.nojekyll', 'w').close()
    print(len(urls), '페이지')
if __name__ == '__main__': main()
