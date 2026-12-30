# 사용한 것과 라이선스

| 무엇 | 어디에 | 라이선스 | 비용 |
| --- | --- | --- | --- |
| HyperFrames | 세 편 모두의 시간표·검사·렌더 | Apache-2.0 | 무료 |
| three.js r180 | 세 편 모두의 3D 화면 (`licenses/three-MIT.txt`) | MIT | 무료 |
| GSAP | 글자 움직임 | GSAP Standard License (무료) | 무료 |
| Black Han Sans, Gowun Batang | 제목·자막·간판 (`*/assets/fonts`에 라이선스 동봉) | SIL OFL 1.1 | 무료 |
| esbuild / FFmpeg | 제작 도구 (영상 안에는 들어가지 않음) | MIT / GPL | 무료 |
| 지형 고도 (2·3편) | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen, SRTM 등 공개 고도 자료) | 공개 자료, 출처 표시 | 무료 |
| 건물 배치·골목·성곽·강변 (2편) | © OpenStreetMap contributors, [이용 조건](https://www.openstreetmap.org/copyright) | ODbL 1.0, 출처 표시 필요 | 무료 |

2편을 공개할 때는 설명란에 `지도 자료 © OpenStreetMap contributors`를, 2·3편에는 지형 고도 출처를 적는다. `02-magpie/src/geo.js`의 지도 데이터는 ODbL 1.0을 따른다. 뽑아 쓴 자료는 `02-magpie/src/geo.js`에 있다.

## 참고한 곳과 쓴 방식

| 링크 | 쓴 방식 |
| --- | --- |
| HyperFrames 카탈로그 | `soft-blur-in`의 글자 등장 방식을 2·3편 자막에 맞게 다시 작성 |
| three.js | 세 편 전체를 직접 구현 |
| Swiper Coverflow | 배치 방식만 참고해 1편 엽서 장면을 3D로 다시 작성 (Swiper 코드는 영상에 없음) |
| Magic UI | Number Ticker의 아이디어로 3편 연도 숫자를 직접 작성 (코드 복사 없음) |
| React Bits | 글자가 나뉘어 나타나는 연출 아이디어만 참고 (코드 복사 없음) |
| Lemo-Opuscar | 팝업북·시간 경과 같은 스타일 아이디어만 참고 (영상·글·코드 복사 없음) |
| ThreeUI | 분위기만 참고. 이용 조건을 확인하지 못해 코드와 자료는 쓰지 않음 |

모형, 재질, 엽서 그림, 간판 이름, 음악, 효과음은 모두 이 폴더의 코드가 만든다. 간판의 가게 이름은 지어낸 것이다.

## 3편 연도의 근거

- 한양 천도 1394, 숭례문 완공 1398, 전차 1899, 성벽 철거 1907~1909: [서울시](https://news.seoul.go.kr/culture/archives/33932), [국가기록원](https://theme.archives.go.kr/next/koreaOfRecord/sungnyemunGate.do)
- 청계천 복개 1958~, 고가도로 1971: [서울시설공단](https://sisul.or.kr/open_content/cheonggye/intro/after1950.jsp) / 철거 2003, 복원 2005: [서울시](https://mediahub.seoul.go.kr/archives/152480)
- 3편의 문은 흥인지문이다. 세운 해는 자료마다 1396~1398년으로 다르고, 지금 건물은 1869년에 다시 지은 것이다: [서울시](https://mediahub.seoul.go.kr/archives/2000448), [한국민족문화대백과](https://encykorea.aks.ac.kr/Article/E0028089)
- 청계천이 동대문 근처까지 덮인 것은 1961년이다: [서울시](https://mediahub.seoul.go.kr/archives/152480)
- 전차가 흥인지문을 지난 것과 그 옆 성벽이 헐린 해는 자료로 직접 확인하지 못했다.
