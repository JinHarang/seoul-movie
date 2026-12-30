# 서울, 하루면 충분히 반한다 (seoul-movie)

궁궐의 아침에서 불꽃의 밤까지, 하루 동안의 서울을 담은 영상입니다. 49.5초, 1920×1080, 60fps. 연습용입니다.

[![경회루 위로 떠오르는 등불](docs/preview.jpg)](https://jinharang.github.io/k-skills-test_/seoul-day/day.mp4)

[영상 보기](https://jinharang.github.io/k-skills-test_/seoul-day/day.mp4) · [놀이터에서 보기](https://jinharang.github.io/k-skills-test_/#seoul-day)

궁궐 → 단청 문과 광화문 → 봄, 여름, 가을 → 북촌 → 노을 → 음식 → 밤 도로 → 경회루 등불 → 불꽃

실제 사진에서 AI로 깊이를 추정해, 카메라가 사진 속 공간을 움직이는 것처럼 만들었습니다. 등불, 불꽃, 창문 불빛, 꽃잎, 구름은 연출입니다.

## 보기와 만들기

```
npm run dev      # 미리보기
npm run check    # 검사
npm run render   # 영상 만들기 (ffmpeg 필요)
```

고칠 곳은 [REVIEW.md](REVIEW.md), 설계는 [SPEC.md](SPEC.md)에 있습니다. `v1/`은 이전 버전입니다.

## 저작권

- 사진은 Wikimedia Commons, 음악과 효과음은 OpenGameArt에서 받았고 모두 CC0입니다. 원작자와 원본 주소는 [CREDITS.md](CREDITS.md)에 있습니다.
- [HyperFrames](https://hyperframes.heygen.com): Apache-2.0, [three.js](https://threejs.org)와 Swiper: MIT, GSAP: Standard License, 글꼴 Noto Serif KR과 Black Han Sans: SIL OFL 1.1

서울을 3D로 그린 다른 영상 세 편은 [seoul-films](https://github.com/JinHarang/seoul-films)에 있습니다.
