# 소스 구성

- `base.html` — 카드 데이터·카드 그림·three.js 3D 장면·입력 처리 (마커 `게임 설정` 이전 부분만 사용)
- `online_part.js` — 방장(서버) 로직, PeerJS 네트워크, 화면
- `build.py` — 위 두 파일과 `lib/`의 three.js·PeerJS를 합쳐 저장소 루트의 `index.html` 생성
- `lib/` — three.js r128, PeerJS (오프라인 내장용)

빌드: `python3 src/build.py`
