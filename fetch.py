"""GenRank API에서 자동차 타이어 질문과 답을 받아 data/genrank.json에 저장한다(호출 2번).
키는 환경 변수 GENRANK_API_KEY에서만 읽는다. 답변 원문은 레포에 올리지 않는다."""
import json, os, sys, urllib.request
BASE = 'https://www.genrank.com/api/v2'

def get(path, key):
    req = urllib.request.Request(BASE + path, headers={'Authorization': 'Bearer ' + key, 'User-Agent': 'bitgil'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def main():
    key = os.environ.get('GENRANK_API_KEY', '').strip()
    if not key: sys.exit('GENRANK_API_KEY가 없습니다. .env.example을 참고하세요.')
    qs = get('/categories/products-vehicles-tires/questions?language=ko&limit=30', key)
    items = qs.get('questions') or qs.get('data') or qs.get('results') or []
    slugs = [s for s in (x.get('slug') or (x.get('question') or {}).get('slug') for x in items) if s]
    if not slugs: sys.exit('질문이 비어 있어 이전 자료를 그대로 둡니다.')
    res = get('/questions/results?language=ko&slugs=' + ','.join(slugs[:25]), key)
    if not any(r.get('response_text') for q in res.get('results', []) for r in q['responses']): sys.exit('답변이 비어 있어 이전 자료를 그대로 둡니다.')
    json.dump(res, open('data/genrank.json', 'w'), ensure_ascii=False)
    print(res['meta']['week_start'], '질문', len(res['results']))
if __name__ == '__main__': main()
