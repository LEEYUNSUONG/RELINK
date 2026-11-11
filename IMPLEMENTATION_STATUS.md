# RELINK 구현 현황 (중간보고서 대비)

중간보고서(2026학년도 RELINK 중간 보고서)의 설계·미구현 항목과 현재 코드의 대응표입니다.
평가 결과는 [EVAL_RESULTS.md](EVAL_RESULTS.md)를 참고하세요.

## 1. 보고서 설계 항목

| 보고서 항목 | 현재 구현 | 위치 |
|---|---|---|
| 코드 테이블 categories / colors(color_group) / locations | 팀이 Workbench로 만든 테이블·컬럼을 그대로 사용. 시작할 때 앱 코드(분류 6+26, 색상 19, 교내 건물 15)가 없으면 추가하고, 그 외 분실물 분류·장소 행은 `is_active=0`으로 비활성화(삭제 안 함, FK 보존). 중고거래(USED) 분류는 건드리지 않음 | `CodeService`, `entity/Category·ColorCode·Location` |
| match_config (가중치·임계값을 DB에서 조정) | 팀 스키마의 버전형 테이블 사용: `is_active=1`인 최신 버전을 읽고, 관리자 화면에서 저장하면 새 버전 행을 추가(이전 버전 보존). AI 보정 기준(0.3)은 DB 컬럼이 아니라 `app.match.ai-text-floor` 설정값 | `MatchConfig`, `MatchConfigService`, 관리자 탭 |
| 3.1 하드 필터 → 항목별 점수 → 저장(50)/알림(70) | 그대로 구현. 습득일이 분실일보다 하루 빠른 경우는 입력 실수로 보고 허용 | `MatchingService` |
| 표 5-7 항목별 유사도 규칙 | 규칙 엔진으로 구현 (장소 같은 건물 0.6, 날짜 0–2/3–7/8–14/15–30일 구간, 색상 같은 계열 0.5 등) | `MatchScorer` |
| match_results 항목별 점수 + 쌍 고유 제약 | 항목별 점수, 사용 가중치, 엔진(AI/RULE), 사진 점수(총점 미포함), 사용자 피드백 저장 | `MatchResult` |
| 3.3 중복 게시물 탐지 (막지 않고 안내) | 등록 직전 비슷한 글을 보여주고 "그래도 등록하기" 선택 가능 | `POST /api/lost/similar`, 등록 화면 |
| 게시글 상태 (진행 중/매칭됨/반환됨/종료) | ACTIVE / MATCHED(소유 확인 승인) / RETURNED(양쪽 전달 완료) / RESOLVED(작성자 종료) | `ClaimController` |
| 분실물 검색 `GET /api/lost?category=&location=&date=` | 분류·장소·기간·키워드 필터 (API와 목록 화면 모두) | `ApiController`, 목록 화면 |
| 알림 (매칭·채팅·거래 등 type 구분) | 매칭 알림에 등급·근거 요약 포함, 소유 확인·반환 알림 추가 | `MatchExplainer`, `CommunityService` |
| Scheduler (주기적 재계산) | 10분마다 AI 복구 시 규칙 점수 재계산, 매일 04:00 진행 중 게시글 전체 재계산 | `MatchingService` |
| 중고거래 판매중 / 예약중 / 판매완료 | 예약중 상태 추가 (판매자만 변경) | `PUT /api/products/{id}/status` |
| 테스트 코드 | JUnit 단위 테스트, Python 통합 테스트(`tests/`), 매칭 평가 스크립트 | `backend/src/test`, `tests/` |

## 2. 보고서 이후 추가한 것 (리뷰에서 나온 문제점 개선)

- **AI 하이브리드 매칭**: 분류·색상·장소·날짜는 코드표 규칙, 물건명·특이사항만 AI 임베딩(bge-m3) 의미 비교. AI 서버가 꺼지거나 실패하면 규칙 엔진으로 자동 전환되고, AI가 돌아오면 다시 계산.
- **AI 점수 보정**: 임베딩 코사인은 관련 없는 문장도 0.4~0.6이 나와 점수가 부풀려짐 → `(cos − 0.3) / 0.7`로 보정. 0.3은 평가 데이터에서 F1이 가장 높은 값.
- **본인 확인**: 습득물 사진과 "주인만 아는 특징"은 비공개. 확인 질문 답변을 습득자가 승인해야 사진·채팅이 열림 (사진 파일 주소로 직접 접근해도 차단). 거절 3회 제한.
- **알림 근거 설명**: 항목별 일치/차이 문장과 등급(높음/보통/참고용).
- **분실 정보 불확실성**: 분실 추정 기간(시작일~분실일), 다른 장소 후보 최대 2곳.
- **AI 사진 분류**: 사진으로 분류·색상을 추천해 폼을 미리 채움 (SigLIP2, 코드표 안에서만 선택, 사용자가 확인 후 저장).
- **백그라운드 매칭**: 등록은 바로 끝나고 매칭은 뒤에서 계산, 끝나면 화면이 갱신됨.
- **정확도 측정**: "내 물건 맞아요/아니에요" 피드백 + 소유 확인 승인을 정답으로 모아 관리자 화면에 엔진별·점수 구간별 정확도 표시.

## 3. 보고서와 다르게 한 부분

- **실시간 채팅**: 보고서는 WebSocket(STOMP) 계획이었으나, 이미 동작하는 SSE(Server-Sent Events) 푸시 + REST 메시지 방식을 유지했습니다. 최종 보고서에는 SSE로 기술하세요.
- **lost_items / found_items 분리**: 하나의 `LostItem` 테이블에 `type`(LOST/FOUND)으로 저장합니다. 매칭·검색 코드가 이미 이 구조를 쓰고 있어 그대로 두었습니다.
- **코드 테이블 FK**: 앱의 게시글 테이블(`lost_item`)은 코드의 이름을 저장하고, 등록 시 코드 테이블에 있는 값인지 검증합니다. 팀 스키마의 `lost_items`/`found_items`(FK 사용)는 현재 앱이 쓰지 않습니다.
- **색상 이름**: 팀 테이블의 `하늘색`을 그대로 쓰고, 기존 게시글이 쓰던 `네이비`·`아이보리`를 추가했습니다 (`남색` 행은 남아 있지만 목록에는 표시하지 않음).
- **contests / events**: `Opportunity` 한 테이블에 유형(공모전/이벤트/대외활동)으로 구분합니다.

## 4. 실행·검증 방법

```bash
# 백엔드 단위 테스트
cd backend && mvn test
# AI 서버 단위 테스트
cd ai && ../.venv/Scripts/python.exe -m unittest discover -s tests
# 통합 테스트 (일회용 서버에서)
BASE_URL=http://127.0.0.1:8080 python tests/integration.py
BASE_URL=http://127.0.0.1:8080 python tests/claim_integration.py
# AI vs 규칙 평가 (관리자 계정 필요, 데이터는 저장하지 않음)
BASE_URL=http://127.0.0.1:8080 ADMIN_USER=... ADMIN_PASSWORD=... python tests/eval_matching.py
```
