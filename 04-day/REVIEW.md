# 검토 기록 v2

이전 버전은 `v1/`(장면·코드·문서)과 `out/seoul_promo_1080p.mp4`에 그대로 있다.

## 바꾼 것
- 평면 사진 확대 -> AI 깊이 추정(Depth Anything V2 Small)으로 만든 공간을 카메라가 이동
- 30fps -> 60fps, 모션 블러와 초점 흐림, 하나로 묶은 색
- 노을 장면 건물의 통신사·건설사 로고와 광고판 글자를 지움
- 음식은 카드 넘기기 대신 화면 가득 접사

## 남겨 둔 검사 항목
- `requestanimationframe_in_composition` 오류 1건, `timer_in_composition` 경고: Three.js 압축 파일 안의 코드. 이 영상은 부르지 않는다.
- 효과음 겹침 경고: 불꽃 소리를 일부러 겹쳤다.

## 알아 둘 것
- 소리는 귀로 듣고 확인하지 못했다.
- 사진 속 사람들은 멈춰 있다. 등불, 불꽃, 창문 불빛, 꽃잎, 구름은 연출이다.

## 고치고 싶을 때
| 바꿀 것 | 위치 |
|---|---|
| 문구와 나오는 시각 | compositions/titles.html |
| 카메라, 빛, 장면 순서 | assets/js/shots.js |
| 효과(등불, 불꽃, 색) | assets/js/world.js |
| 음악·효과음 크기 | index.html `data-volume` |
| 사진 바꾸기 | tools/make-depth.mjs로 깊이 자료를 만든 뒤 shots.js |

렌더: `npm run render` (ffmpeg 필요). 미리보기는 4순간만 겹쳐 더 거칠게 보인다.
