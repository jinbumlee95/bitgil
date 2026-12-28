# 빗길 몇 미터

AI가 추천한 타이어 두 개를 빗길에 나란히 달리게 하고, 브레이크를 밟아 어느 쪽이 더 밀리는지 보는 웹입니다.
타이어 가게에서 견적 두 개를 놓고 고를 때 씁니다.

- 써 보기: https://jinbumlee95.github.io/bitgil/
- 출처: GenRank.com

## 왜 만들었나

GenRank.com 2026-12-27 주 측정에서 타이어 추천 답 42개 중 26개가 빗길을 말했지만, 공식 젖은 노면 등급을 숫자로 알려준 답은 2개였습니다.
같은 제품도 크기에 따라 등급이 다릅니다. 그래서 AI가 말한 이름에 내 타이어 크기의 공식 등급을 붙였습니다.

## 자료가 화면이 되기까지

1. `fetch.py`: GenRank.com API에서 타이어 질문과 AI 답변을 받습니다.
2. `prepare.py`: AI가 말한 제품을 한국에너지공단 등급과 잇습니다. 짝은 사람이 확인한 표로만 잇고, 겨울용은 공식 자료에 거의 없어 뺐습니다.
3. `build.py`: 첫 화면, 타이어별(`/t/`), 크기별(`/s/`) 정적 페이지를 `dist/`에 만듭니다.

GitHub Actions가 매주 월요일에 이 순서로 다시 만듭니다. API가 실패하면 지난 자료를 그대로 둡니다.

## 쓴 GenRank.com API

- `GET /api/v2/categories/products-vehicles-tires/questions?language=ko`
- `GET /api/v2/questions/results?language=ko&slugs=...`

화면에는 받은 자료에서 뽑은 `public/tires.json`만 올립니다. API 키와 답변 원문은 레포에 없습니다.

## 실행

Python 3와 Node 20 이상이 필요하고, 설치할 패키지는 없습니다.

```bash
npm test
python3 build.py
npm start   # http://localhost:4176
```

새 자료를 받으려면 `.env.example`의 `GENRANK_API_KEY`를 환경 변수로 넣고 `npm run fetch && npm run build`를 실행합니다.

## 거리 계산

등급마다 정해진 최소 젖은 노면 제동력 지수(1등급 1.55, 2등급 1.40, 3등급 1.25, 4등급 1.10)를 쓰고, 거리는 지수에 반비례한다고 봤습니다.
1등급과 4등급의 차이가 한국타이어 안내(시속 80km에서 최대 18m)를 넘지 않게 맞춘 어림값입니다. 실제 거리는 차, 노면, 마모에 따라 다릅니다.
한 크기에 등급이 둘 이상 등록돼 있으면 낮은 쪽을 씁니다.

## 다른 자료

- [한국에너지공단 타이어 에너지소비효율등급 인증 현황](https://www.data.go.kr/data/15045272/fileData.do) (2026-04-20, 이용 제한 없음)
- [한국타이어 등급 안내](https://www.hankooktire.com/kr/ko/help-support/warranty/labeling.html)

코드는 Claude Code와 함께 만들었습니다.
