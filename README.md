# 빗길 몇 미터

**AI가 추천한 타이어 두 개로 빗길에서 브레이크를 밟아, 어느 쪽이 몇 미터 더 밀리는지 보는 웹. 휴대폰이 브레이크 페달입니다.**
타이어 가게에서 견적 두 개를 놓고 고를 때 엽니다. 등급표를 읽는 곳이 아니라, **AI가 가장 많이 추천한 타이어가 내 크기에서도 먼저 서는지 몸으로 밟아 확인하는 곳**입니다.

- 써 보기: https://www.jblee.app/bitgil/ (눈길: [/snow/](https://www.jblee.app/bitgil/snow/))
- 밟는 법: 빨간불이 켜지면 **폰 위쪽을 앞으로 확 기울입니다.** 버튼으로도 밟습니다. ([`public/tilt.js`](public/tilt.js))
- 찾은 사실: **AI 추천 1위 타이어는 148개 크기 중 96개(65%)에서 빗길 등급이 꼴찌입니다.** 우연이면 54개쯤입니다. 등급이 둘 이상 등록된 크기를 높은 쪽으로 세어도 149개 중 89개(60%)입니다. ([세는 법](docs/method.md))
- 출처: GenRank.com (2026-12-27 주) + 한국에너지공단 크기별 젖은 노면 등급

| 밟기 전 | 밟은 뒤 | 다른 크기 | 눈길 |
|---|---|---|---|
| <img src="docs/mobile-start.png" width="180" alt="AI 추천 타이어 둘이 빗길을 달리고, 아래 시트에 노란 브레이크 버튼이 있다"> | <img src="docs/mobile.png" width="180" alt="AI 추천 1위인 로디안 GTX가 약 13m 더 밀렸다"> | <img src="docs/mobile-top.png" width="180" alt="타이어 그림 148개 중 96개가 꼴찌를 뜻하는 빨간색이다"> | <img src="docs/mobile-snow.png" width="180" alt="눈길에서 사계절용이 스노우 타이어보다 약 19m 더 밀렸다"> |

## GenRank.com API를 쓴 곳

- `GET /api/v2/categories/products-vehicles-tires/questions`: 타이어 질문 목록
- `GET /api/v2/questions/results`: AI 답변 원문, 답에 나온 제품, 4주 합계

고를 수 있는 타이어, "AI 추천 9번", 추천 1위, 지난 3주 평균, AI가 한 말과 원문 링크가 모두 이 응답에서 나옵니다. **어떤 타이어가 도로에 나오고 무엇이 1위인지는 API 응답이 정합니다.** 등급은 공단 파일에서 읽습니다. `prepare.py`의 표 `T`는 AI가 부른 이름과 공단 모델명을 잇는 데만 쓰고, 표에 등급이나 거리는 없습니다.

추천 1위는 AI 답변에 가장 많이 나온 제품이라는 뜻이고, 품질이나 판매 순위가 아닙니다.

**매주 갱신:** [`pages.yml`](.github/workflows/pages.yml)이 매주 월요일(`cron: '0 3 * * 1'`)에 새 자료를 받아 테스트하고 배포합니다. ([12월 28일 예약 실행 기록](https://github.com/jinbumlee95/bitgil/actions/runs/52276447477)) 받은 자료는 `public/tires.json`에 저장해 씁니다. API가 늦거나 오류면 두 번 더 받아 보고, 끝내 못 받으면 배포를 멈춰 지난 자료가 그대로 남습니다.

## 느림, 오류, 빈 자료 안내

**오류가 날 자리를 먼저 없앴습니다.** 자료와 화면 코드를 첫 HTML에 넣어, 페이지가 열리면 인터넷이 끊겨도 밟을 수 있습니다. 그 자료가 비었거나 9일이 지났을 때만 새로 받고, 안 되면 아래처럼 알립니다. 같은 목록이 [첫 화면](https://www.jblee.app/bitgil/) 아래 "화면이 안 될 때"에 있습니다. (처리: [`public/load.js`](public/load.js))

<img src="docs/mobile-error.png" width="180" alt="도로 위에 타이어 자료를 불러오지 못했어요, 자료를 받지 못했어요(503)라는 안내와 다시 불러오기 버튼이 있다">

| 상황 | 화면에 나오는 말 |
|---|---|
| 2.5초 넘게 느림 | "조금 느려요. 기다려 주세요" |
| 12초 넘음 | "응답이 너무 늦어요." + "다시 불러오기" 버튼 |
| 연결 끊김 | "인터넷 연결을 확인해 주세요." + 버튼 |
| API 오류 | "자료를 받지 못했어요(503)." + 버튼 |
| 빈 자료 | "이번 주 추천 타이어가 비어 있어요." + 버튼 |
| 자료가 깨짐 | "자료가 깨져서 왔어요." + 버튼 |
| 기울기 센서를 못 씀 | "기울기를 못 읽었어요. 버튼으로 밟아요" |
| 새 주 자료가 안 옴 | "2026-12-27 주 자료로 달려요." + 이유. 브레이크는 그대로 밟을 수 있음 |

## 휴대폰 화면

390px이 기본이고 넓은 화면으로 늘립니다. 도로가 화면을 채우고, 고르기와 밟기는 아래 시트 한 장에 있습니다. 제목 28px, 본문 16px, 브레이크 버튼 높이 56px, 누르는 곳은 44px 이상. 색은 아스팔트, 흰색, 노랑 하나입니다. 첫 화면 스타일은 첫 HTML의 `<style>`에 있습니다. ([화면 규칙](docs/design.md))

## 실행

Python 3와 Node 20 이상. 설치할 패키지는 없습니다.

```bash
npm test
python3 build.py
npm start   # http://localhost:4176
```

새 자료: `GENRANK_API_KEY`를 환경 변수로 넣고 `npm run fetch && npm run build`. 키는 레포에 없습니다.

## 파일

`fetch.py`(받기) → `prepare.py`(공단 등급과 잇기) → `build.py`(페이지 만들기: `/`, `/snow/`, `/t/타이어`, `/s/크기`). 화면은 `public/app.js`, 기울여 밟기는 `public/tilt.js`, 거리 계산은 `public/brake.js`.

## 한계와 다른 자료

- 빗길 거리는 등급별 최소 제동력으로 어림한 값이고, 눈길 거리는 한국타이어 시험값입니다. 제조사가 등급을 낮춰 신고했을 수도 있어 "AI가 틀렸다"고 하지 않습니다.
- [한국에너지공단 타이어 등급 인증 현황](https://www.data.go.kr/data/15045272/fileData.do)(2026-04-20, 이용 제한 없음. 공공데이터포털에서 파일로 내려받아 `data/`에 둠), [한국타이어 등급 안내](https://www.hankooktire.com/kr/ko/help-support/warranty/labeling.html), [눈길 시험(뉴시스)](https://www.newsis.com/view/NISX20261224_0003922942), [체인(현대차 설명서)](https://ownersmanual.hyundai.com/full_webhelp/DN8HEV/2026/ko_KR/id6d1ea5987c0.html)
- 코드는 Claude Code와 함께 만들었습니다.
