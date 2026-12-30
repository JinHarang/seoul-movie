# 서울 이야기 (seoul-movie)

서울을 네 가지 방식으로 담은 영상입니다. 1~3편은 3D로 그렸고, 4편은 실제 사진 속을 걷습니다. 1920×1080, 60fps. 연습용입니다.

[![시장 골목을 나는 까치](docs/preview.jpg)](https://jinharang.github.io/k-skills-test_/seoul/magpie.mp4)

| 영상 | 내용 | 폴더 |
| --- | --- | --- |
| [종이로 펼쳐지는 서울](https://jinharang.github.io/k-skills-test_/seoul/popup.mp4) (46초) | 책장을 넘기면 궁궐, 북촌, 남산, 한강이 팝업북으로 일어섭니다. | `01-popup` |
| [까치의 비행](https://jinharang.github.io/k-skills-test_/seoul/magpie.mp4) (52초) | 까치를 따라 궁궐 문, 시장, 남산, 한강, 밤의 도시를 납니다. | `02-magpie` |
| [600년의 한 자리](https://jinharang.github.io/k-skills-test_/seoul/600years.mp4) (46초) | 흥인지문 앞에서 1394년부터 2026년까지를 봅니다. | `03-600years` |
| [서울의 하루](https://jinharang.github.io/k-skills-test_/seoul-day/day.mp4) (49초) | 궁궐의 아침에서 불꽃의 밤까지, 사진 속을 걷습니다. | [`04-day`](04-day/README.md) |

[놀이터에서 보기](https://jinharang.github.io/k-skills-test_/#seoul)

## 만들기

[HyperFrames](https://hyperframes.heygen.com)와 [three.js](https://threejs.org)로 만들었습니다. 아래 스크립트는 Windows의 Git Bash와 Chrome에서만 써 봤고, `hf`는 HyperFrames 스킬이 `~/.claude/skills/hyperframes`에 있어야 움직입니다.

```bash
npm install
node build.mjs                     # src/film.js → assets/js/film.js
node make-audio.mjs 1 2.75         # 소리 (2편: 2 2.6 / 3편: 3 2.65)
node still.mjs 01-popup 5,12,20 8  # 장면 미리 보기 (out/stills)
source env.sh && cd 01-popup && hf check && hf render --fps 60 --crf 18 --browser-gpu -o ../out/01-popup.mp4
```

위 스크립트는 1~3편용입니다. 4편은 `04-day` 폴더에서 `npm run dev`, `npm run check`, `npm run render`로 따로 만듭니다.

- `engine/`: 1~3편이 함께 쓰는 엔진. 빛, 하늘, 재질, 한옥, 건물, 가게, 나무
- `각 폴더/src/film.js`: 그 편의 장면과 카메라
- `각 폴더/index.html`: 자막과 길이
- [SPEC.md](SPEC.md): 설계, [CREDITS.md](CREDITS.md): 출처와 라이선스

## 출처와 사실

- 2편의 지도 자료: [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0)
- 2·3편의 지형 고도: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen, AWS Open Data), SRTM 등 공개 고도 자료
- 1~3편의 모형, 그림, 음악, 효과음은 모두 이 저장소의 코드로 만들었습니다. 가게 이름은 지어낸 것입니다.
- 3편은 실제 지형과 역사를 바탕으로 한 연출입니다. 건물 배치와 길, 일부 사건의 시점은 실제와 다를 수 있습니다. 확인하지 못한 내용은 [CREDITS.md](CREDITS.md)에 적었습니다.
- 4편의 사진(Wikimedia Commons)과 음악·효과음(OpenGameArt)은 모두 CC0이고, 원작자는 [04-day/CREDITS.md](04-day/CREDITS.md)에 있습니다.

처음에는 1~3편과 4편이 다른 저장소에 있었고, 이력을 그대로 살려 여기로 합쳤습니다.
