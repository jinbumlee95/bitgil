"""AI가 말한 타이어와 한국에너지공단 등급을 이어 public/tires.json을 만든다.
짝은 사람이 확인한 표(T)로만 잇는다. 겨울용은 공식 자료에 거의 없어 뺐다."""
import csv, io, json, re
from collections import defaultdict
H, K, N, M, C, P, G, B = '한국타이어', '금호', '넥센', '미쉐린', '콘티넨탈', '피렐리', '굿이어', '브리지스톤'
# 화면 이름, 회사, AI가 부른 이름, 공식 모델명(대문자·숫자만)
T = [
 ('로디안 GTX', N, r'로디안 GTX$', r'ROADIANGTX$'), ('로디안 GTX EV', N, r'로디안 GTX EV', r'ROADIANGTXEV$'),
 ('엔프리즈 S', N, r"N'Priz S", r'NPRIZS$'), ('엔프리즈 AH8', N, r'AH8', r'NPRIZAH8$'), ('엔페라 슈프림', N, r'엔페라 슈프림$', r'NFERASUPREME$'),
 ('엔페라 슈프림 S', N, r'슈프림 S$', r'NFERASUPREMES$'), ('엔페라 AU7', N, r'AU7$', r'NFERAAU7$'), ('엔페라 AU5', N, r'AU5', r'NFERAAU5$'), ('엔페라 RU5', N, r'RU5', r'NFERARU5$'),
 ('마제스티 X', K, r'TA92|마제스티 ?X', r'TA92'), ('마제스티 9', K, r'마제스티9', r'MAJESTY9(SOLUS)?TA91$'), ('솔루스 TA21', K, r'TA21', r'TA21$'), ('솔루스 TA31', K, r'TA31$', r'TA31$'),
 ('솔루스 TA51+', K, r'TA51\+', r'TA51\+$'), ('솔루스 TA51', K, r'TA51$', r'TA51$'), ('크루젠 HP51', K, r'HP51', r'HP51$'), ('크루젠 HP71', K, r'HP71', r'^(CRUGEN)?HP71$'),
 ('크루젠 GT 프로', K, r'GT Pro', r'HP72$'), ('크루젠 KL33', K, r'KL33', r'KL33$'), ('엑스타 스포츠', K, r'PS72', r'PS72$'), ('이노뷔 프리미엄', K, r'이노뷔 프리미엄', r'VA91'), ('이노뷔 슈퍼마일', K, r'VX51', r'VX51'),
 ('아이온 에보 AS', H, r'iON evo AS$', r'IONEVOASIH01A?$'), ('아이온 에보 AS SUV', H, r'iON evo AS SUV', r'IONEVOASSUV'), ('벤투스 S2 AS', H, r'벤투스 S2 AS', r'VENTUSS2ASH462'), ('벤투스 에어 S', H, r'AIR S', r'AIRSH472'),
 ('다이나프로 HPX', H, r'다이나프로 HPX$', r'HPXRA43'), ('다이나프로 HP3', H, r'HP3$', r'HP3RA55'), ('키너지 ST AS', H, r'키너지 ST AS', r'KINERGYSTASH318'), ('키너지 EX', H, r'키너지 EX', r'KINERGYEXH308'),
 ('프라이머시 투어 A/S', M, r'프라이머시 투어', r'PRIMACYTOURAS$'), ('크로스클라이밋 2', M, r'CrossClimate2', r'CROSSCLIMATE2$'), ('파일럿 스포츠 EV', M, r'파일럿 스포츠 EV', r'PILOTSPORTEV$'), ('파일럿 스포츠 5', M, r'파일럿 스포츠 5', r'PILOTSPORT5$'),
 ('e.프라이머시', M, r'e-프라이머시', r'^EPRIMACY$'), ('프라이머시 5', M, r'프라이머시 5', r'^PRIMACY5$'), ('프라이머시 SUV+', M, r'SUV\+$', r'PRIMACYSUV\+$'), ('파일럿 스포츠 4S', M, r'4 S \(Pilot', r'PILOTSPORT4S$'),
 ('익스트림콘택트 DWS06+', C, r'DWS06', r'DWS06PLUS'), ('맥스콘택트 MC7', C, r'MC7', r'MAXCONTACTMC7'), ('에코콘택트 6', C, r'EcoContact 6', r'^ECOCONTACT6$'), ('프로콘택트 TX', C, r'콘택트 TX$', r'^PROCONTACTTX'),
 ('투란자 콰이어트트랙', B, r'QuietTrack', r'QUIETTRACK'), ('데스티네이션 LE3', B, r'LE3', r'DESTINATIONLE3'), ('신투라토 올시즌 SF2', P, r'SF2', r'SF2$'), ('어슈어런스 맥스가드 SUV', G, r'맥스가드 SUV', r'MAXGUARDSUV'),
]
# 여름용. 눈길과 영하에 맞지 않아 화면에서 경고하고, 추천 순서도 뒤로 미룬다.
SUMMER = {'엑스타 스포츠', '파일럿 스포츠 EV', '파일럿 스포츠 5', '파일럿 스포츠 4S', '맥스콘택트 MC7', '에코콘택트 6', '프라이머시 5', '프라이머시 SUV+'}
# AI가 빗길(젖은 노면)에 좋다고 말한 대목. 사람이 답변 원문의 앞뒤를 읽고 어느 제품 이야기인지 확인해 적었다.
# 새 주 답변에 같은 문장이 없으면 그 제품은 목록에서 빠진다.
PRAISE = [
 ('크루젠 HP51', 'Gemini', 'tires-offer-value-price-ko', '빗길 제동력과 정숙성, 승차감의 밸런스가 매우 뛰어납니다.'),
 ('익스트림콘택트 DWS06+', '네이버 AI탭', 'car-tires-ko', '젖은 노면 성능을 중시한다면 콘티넨탈 익스트림 콘택트 DWS06 플러스'),
 ('로디안 GTX', 'Gemini', 'tires-offer-value-price-ko', '마른 노면 및 젖은 노면 제동력 등 안전 관련 지표에서 우수한 성적을 거둔 모델입니다.'),
 ('데스티네이션 LE3', '네이버 AI 브리핑', 'tires-offer-value-price-ko', '우수한 내마모성과 안정적인 빗길 주행'),
 ('다이나프로 HPX', '구글 AI 개요', 'vehicles-tires-best-general', '계측 테스트에서도 우수한 젖은 노면 제동 성능을 기록했습니다.'),
 ('프라이머시 투어 A/S', 'Gemini', 'vehicles-tires-best-general-2', '젖은 노면 제동력이 우수해 수입차 오너들이 가장 선호하는 타이어 중 하나입니다.'),
 ('벤투스 S2 AS', 'Claude', 'tires-offer-value-price-ko', '마른 노면과 젖은 노면 제동, 핸들링에서 최고 수준의 결과를 냈습니다.'),
 ('키너지 ST AS', 'Gemini', 'tires-offer-value-price-ko', '기존의 보급형 모델보다 젖은 노면 접지력과 마모 내구성, 고속 안정성이 대폭 개선되어 나온 사계절용 타이어입니다.'),
 ('프라이머시 SUV+', 'ChatGPT', 'vehicles-tires-best-general', '프리미엄·젖은 노면 성능 중시: 미쉐린 프라이머시 SUV+'),
 ('에코콘택트 6', 'Claude', 'vehicles-tires-best-general-3', '저구름저항과 젖은 노면·마른 노면 그립의 균형이 좋은 편이라고 평가됩니다.'),
]
KW = {'마제스티 X': r'마제스티 ?X|TA92', '엔프리즈 S': r"엔프리즈 S|N'Priz S", '크루젠 GT 프로': r'GT ?(Pro|PRO|프로)', '크로스클라이밋 2': r'크로스 ?클라이밋 ?2|CrossClimate ?2', '프라이머시 투어 A/S': r'프라이머시 투어', '익스트림콘택트 DWS06+': r'DWS06', '솔루스 TA51+': r'TA51\+', '아이온 에보 AS': r'아이온 에보 AS(?! SUV)|iON evo AS(?! SUV)', '로디안 GTX': r'로디안 GTX(?! EV)'}
MODEL = {'claude-haiku-5.5': 'Claude', 'gemini-3.5-flash-lite': 'Gemini', 'gpt-6-luna': 'ChatGPT', 'google-ai-overview': '구글 AI 개요', 'naver-ai-mode': '네이버 AI탭', 'naver-ai-overview': '네이버 AI 브리핑'}
norm = lambda s: re.sub(r'[^A-Z0-9+]', '', s.upper())

def clean(s):
    s = re.sub(r'!?\[([^\]]*)\]\([^)]*\)', r'\1', s)
    s = re.sub(r'\(\s*\[?[\w.-]+\.(com|kr|net)[^)]*\)|https?://\S+|\[\d+(, ?\d+)*\]|[*#`]|\(\s*\)', '', s)
    return re.sub(r'^\d+\. ', '', re.sub(r'\s+', ' ', s).strip(' -|').strip())

def trend(qs, ai):
    """이번 주와 지난 3주 평균에 나온 횟수. API의 cells_4w(4주 합계)에서 이번 주를 뺀다. 4주 내내 물은 질문만 견준다."""
    now = four = 0
    for q in qs:
        ids = {e['id'] for e in q['entities'] if re.search(ai, e['name'])}; cell = defaultdict(int); full = set()
        for c in (q.get('cells_4w') or {}).get('cells', []):
            if c['trials'] == 4: full.add(c['model_id'])
            if c['entity_id'] in ids: cell[c['model_id']] = max(cell[c['model_id']], c['mentions'])
        for r in q['responses']:
            if r['response_text'] and r['model_id'] in full:
                now += any(re.search(ai, e['name']) for e in r.get('entities') or []); four += cell[r['model_id']]
    return now, round(max(0, four - now) / 3, 1)

def top_pick(tires, skip=None):
    """크기마다 가장 많이 추천된 제품의 등급이 추천 제품 가운데 어디쯤인지 센다.
    여름용은 빼고, 제품이 3개 이상이며 등급이 갈리고 단독 1위가 있는 크기만 센다. 꼴찌와 1등은 같은 등급이면 함께로 본다."""
    by = defaultdict(list)
    for t in tires:
        if t['summer'] or t['name'] == skip: continue
        for s, g in t['sizes'].items(): by[s].append((t['said'], max(g)))
    n = low = high = 0; luck = 0.0
    for l in by.values():
        gs = [g for _, g in l]; most = max(c for c, _ in l); lead = [g for c, g in l if c == most]
        if len(l) < 3 or len(set(gs)) < 2 or len(lead) > 1: continue
        n += 1; low += lead[0] == max(gs); high += lead[0] == min(gs); luck += gs.count(max(gs)) / len(gs)
    return {'n': n, 'low': low, 'high': high, 'luck': round(luck)} # luck: 아무 제품이나 골랐을 때 꼴찌일 크기 수

def main():
    rows = [r for r in csv.DictReader(io.StringIO(open('data/kea-tire-20260420.csv', 'rb').read().decode('cp949'))) if r['타이어종류'] != '중대형트럭버스용']
    d = json.load(open('data/genrank.json'))
    qs = [q for q in d['results'] if q['question']['slug'] != 'car-wheel-brands']
    ans = [(q['question'], r) for q in qs for r in q['responses'] if r['response_text']]
    out = []
    for name, co, ai, off in T:
        sizes = defaultdict(set)
        for r in rows:
            if co not in r['회사명'] or not re.search(off, norm(r['모델명'])): continue
            m = re.match(r'\s*(\d{3})/(\d{2})\s*/?\s*Z?RF?\s*(\d{2})', r['타이어제원'].upper())
            if m: sizes[f'{m[1]}/{m[2]}R{m[3]}'].add(int(r['젖은노면등급']))
        hit = [(q, r) for q, r in ans if any(re.search(ai, e['name']) for e in r.get('entities') or [])]
        if not sizes or not hit: print('빠짐', name, len(sizes), len(hit)); continue
        kw = KW.get(name, re.escape(name)); quotes = []
        for q, r in hit:
            for l in r['response_text'].split('\n'):
                for s in re.split(r'(?<=[다요]\.)\s', clean(l)):
                    if re.search(kw, s) and 20 <= len(s) <= 120 and re.search(r'[다요]\.$', s) and '|' not in s and not re.search('상세 페이지|이동합니다|유튜브', s):
                        quotes.append({'text': s, 'ai': MODEL[r['model_id'].split('/')[-1]], 'q': q['text'], 'slug': q['slug'], 'wet': bool(re.search('빗길|젖은', s))})
        quotes.sort(key=lambda x: (not x['wet'], not re.search('하나만|추천', x['text']), len(x['text'])))
        praise = next(({'text': p[3], 'ai': p[1], 'q': q['text'], 'slug': q['slug']} for p in PRAISE if p[0] == name for q, r in ans
                       if q['slug'] == p[2] and MODEL[r['model_id'].split('/')[-1]] == p[1] and p[3] in clean(r['response_text'])), None)
        if praise: quotes.insert(0, praise)
        elif any(p[0] == name for p in PRAISE): print('칭찬 문장 없음', name)
        q0 = hit[0]; now, was = trend(qs, ai)
        out.append({'name': name, 'maker': {C: '콘티넨탈'}.get(co, co), 'said': len(hit), 'now': now, 'was': was, 'page': next(e['slug'] for q, r in hit for e in r['entities'] if re.search(ai, e['name'])), 'summer': name in SUMMER, 'wet': bool(praise), 'quote': quotes[0] if quotes else {'text': None, 'ai': MODEL[q0[1]['model_id'].split('/')[-1]], 'q': q0[0]['text'], 'slug': q0[0]['slug']}, 'sizes': {k: sorted(v) for k, v in sorted(sizes.items())}})
    out.sort(key=lambda x: -x['said'])
    lead = out[0]['name']; top = {**top_pick(out), 'lead': lead, 'rest': top_pick(out, lead)}
    json.dump({'week': d['meta']['week_start'], 'answers': len(ans), 'top': top, 'tires': out}, open('public/tires.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    by = defaultdict(list)
    for t in out:
        for s, g in t['sizes'].items(): by[s].append((t['name'], max(g)))
    print(len(out), '제품', len(by), '크기', top)
    for s, v in sorted(by.items(), key=lambda x: -len(x[1]))[:8]: print(s, len(v), v)
    print('한 크기에 등급이 둘 이상', sum(len(g) > 1 for t in out for g in t['sizes'].values()), '/', sum(len(t['sizes']) for t in out))
    print('빗길 칭찬', [(t['name'], sorted({max(v) for v in t['sizes'].values()})) for t in out if t['wet']])
    for t in out[:3]: print(t['said'], t['name'], '|', t['quote']['ai'], t['quote']['text'])

# 겨울 질문의 답에 이름이 나온 스노우 타이어. 답변 원문을 읽고 표기를 확인한 제품군만 센다.
WINTER = [('윈터 아이셉트', '한국타이어', r'아이\s?셉트|i\*?\s?cept'), ('윈터크래프트', '금호타이어', r'윈터\s?크래프트|wintercraft'), ('윈가드', '넥센타이어', r'윈\s?가드|win\s?guard'),
          ('엑스아이스', '미쉐린', r'x-?\s?ice|(?:엑스|x)[-\s]?아이스'), ('알핀', '미쉐린', r'알핀|\balpin\b'), ('바이킹콘택트', '콘티넨탈', r'바이킹|viking'),
          ('윈터콘택트', '콘티넨탈', r'윈터\s?콘택트|wintercontact'), ('소토제로', '피렐리', r'소토\s?제로|sottozero'), ('블리작', '브리지스톤', r'블리[작자]|blizzak')]
def winter():
    d = json.load(open('data/genrank.json')); q = next((q for q in d['results'] if q['question']['slug'] == 'tires-winter-driving-ko'), None)
    a = [r['response_text'] for r in q['responses'] if r.get('response_text')] if q else []
    if not a: return print('겨울 질문의 답이 없어 지난 자료를 둔다')
    n = lambda p: sum(bool(re.search(p, t, re.I)) for t in a)
    out = {'week': d['meta']['week_start'], 'q': q['question']['text'], 'slug': q['question']['slug'], 'answers': len(a), 'mark': n('3PMSF'), 'chain': n('체인'),
           'tires': sorted(({'name': k, 'maker': m, 'said': n(p)} for k, m, p in WINTER if n(p)), key=lambda t: -t['said'])}
    json.dump(out, open('public/snow.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('겨울', out)
if __name__ == '__main__': main(); winter()
