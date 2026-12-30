# 검토 기록

- 선택한 이야기: "하루의 서울". 만들지 않은 안 2개는 STORYLINES.md에 있다.
- 남겨 둔 검사 항목: `requestanimationframe_in_composition` 오류 1건과 `timer_in_composition` 경고 1건은 Three.js/Swiper 압축 파일 안의 코드 때문이다. 이 영상은 그 기능을 호출하지 않고 GSAP 시간으로만 그린다. 효과음 겹침 경고는 불꽃 소리를 일부러 겹친 것이다.
- "SEOUL"과 "1395"가 지붕에 일부 가려지는 것은 의도한 연출이다.
- 소리는 파형과 수치로만 확인했다. 직접 들어 보고 음량을 판단해야 한다.
- 등불은 연출이다. 경회루에서 실제로 등불 행사가 열린다는 뜻이 아니다.

## 고치고 싶을 때
| 바꿀 것 | 위치 |
|---|---|
| 첫 문구 | compositions/palace.html `pl-line` |
| 계절 문구 | compositions/seasons.html `ss-1`~`ss-3` |
| 음식 사진·이름 | compositions/taste.html |
| 마지막 문구 | compositions/finale.html `fn-cta` |
| 음악·효과음 크기 | index.html `data-volume` |
| 3D 효과(꽃잎·빛줄기·등불·불꽃) | assets/js/fx.js |
