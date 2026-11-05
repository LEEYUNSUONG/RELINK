# RELINK 분실물 자동 매칭

Java 21 / Spring Boot 3.5.7 / JPA / Flyway / MySQL 8.4 및 Python AI 서비스입니다.
분실물 매칭 기반과 React UI를 제공합니다. UI는 첨부 Campus Link PDF의 민트·남색 스타일과 공통 레이아웃을 참고했습니다.

## 실행

필수: Java 21+, Maven 3.9+, Python 3.12, Docker. 최초 모델 다운로드에는 인터넷과 수 GB의 공간이 필요합니다. CPU에서도 실행되지만 느릴 수 있습니다.

```bash
cd /workspace/RELINK
./scripts/start-db.sh
python -m venv .venv
.venv/bin/pip install -r ai/requirements.txt
mvn -f backend/pom.xml package
# 별도 터미널에서 각각 실행
./scripts/start-ai.sh
./scripts/start-backend.sh
# 프론트엔드: 별도 터미널 (API는 Vite 프록시로 연결)
cd frontend && npm ci && npm run dev
```

클라우드에서는 제공 프록시와 CA를 유지하세요. Maven은 프록시를 환경 변수에서 자동으로 읽지 않으므로 해당 환경의 Maven settings.xml을 사용해야 합니다.
DB는 백엔드 시작 시 Flyway가 자동 생성합니다. `.env`의 비밀번호는 로컬에서 무작위 생성하며 Git에 포함되지 않습니다. 데이터는 Docker volume `relink-mysql`에 보존됩니다. 외부 DB 사용 시 `DB_URL`, `DB_USER`, `DB_PASSWORD`를 설정하세요.

AI 준비 확인: `curl --fail http://127.0.0.1:8001/health`. 모델 로딩이 완료되어야 응답합니다. 백엔드 준비 확인: `curl --fail http://127.0.0.1:8080/api/codes/categories`.

## DB

스키마: `backend/src/main/resources/db/migration/V1__schema.sql`.
`users`, `lost_item`, `found_item`, `match_result`, `notification`, `match_config` 및 카테고리·장소·색상 코드 테이블을 생성합니다. 부가 기능(중고거래/채팅 등)은 이번 범위에 포함하지 않았습니다.
사용자와 실제 학교 장소 코드는 별도로 등록해야 합니다. 사용자 로그인은 아직 없으므로 **로컬 개발 전용**이며 외부에 공개하면 안 됩니다. `ownerId`는 인증된 사용자 정보로 교체해야 합니다.

```sql
-- 개발용 예시, 실제 인증 계정이 아님
INSERT INTO users(email,display_name,password_hash) VALUES('demo@example.invalid','테스트','!disabled');
INSERT INTO place_code VALUES('LIBRARY_1','도서관',1);
```

## API

- `GET /api/codes/categories|places|colors`: 입력 코드 조회
- `POST /api/items/lost|found`: 등록 및 자동 매칭
- `GET /api/items/lost|found`: 목록
- `POST /api/items/{lost|found}/{id}/matches`: 매칭 재시도/갱신
- `GET /api/items/{lost|found}/{id}/matches`: 저장 결과(점수 내림차순)

등록 예시:
```json
{"ownerId":1,"name":"검은색 이어폰","description":"케이스에 별 스티커가 있습니다","categoryCode":"ELECTRONICS","placeCode":"LIBRARY_1","colorCode":"BLACK","occurredOn":"2026-11-01","imageBase64":null}
```
`imageBase64`는 JPEG/PNG 등 이미지 원본의 base64 문자열(data URL 접두어 제외)입니다. 이미지 최대 16MP, base64 약 7MB 제한입니다. 사진은 현재 DB에 저장하며 운영 환경에서는 객체 저장소 분리가 필요합니다.

## 매칭 기준

활성 게시물, 같은 카테고리 그룹, 습득일 >= 분실일, 기본 30일 이내가 후보입니다. 작성일을 사용하지 않습니다. 필수 이름/설명/카테고리/장소/색상이 비어 있으면 점수를 만들지 않습니다.

기존 가중치: 이름 25 + 장소 20 + 날짜 20 + 카테고리 15 + 색상 10 + 설명 10. `match_config`에서 관리합니다. 날짜는 30일 동안 선형 감소, 장소는 동일 건물·층 1 / 같은 건물 다른 층 0.7 / 다른 건물 0, 카테고리는 동일 코드 1 / 같은 그룹 다른 코드 0.5입니다.

- **BAAI/bge-m3**: CLS 임베딩으로 이름과 설명의 코사인 유사도 비교(음수는 0으로 제한). 최대 512 토큰으로 자릅니다.
- **google/siglip2-base-patch16-224**: 양쪽 사진이 있을 때 사진 임베딩 코사인 유사도 계산.
- 사진 점수는 `image_score`(0~100)로 별도 저장합니다. 원래 100점 가중치를 임의 변경하지 않기 위해 총점에는 합산하지 않았습니다. 사진을 총점에 반영하려면 가중치 정책을 먼저 결정하세요.
- 50점 이상 결과 저장, 70점 이상 양쪽 사용자 DB 알림 생성. 이메일/푸시 발송은 포함하지 않습니다.
- AI 실패 시 허위 점수를 만들지 않으며 게시물 등록은 보존하고 `PENDING`을 반환합니다. 재시도 API를 호출하세요. 영구 작업 큐는 아직 없습니다.
- 모델 점수는 소유권 증명이 아닙니다. 50/70 임계값은 검증 데이터로 조정해야 합니다.

## 검증

```bash
PYTHONPATH=ai python -m unittest discover -s ai/tests -v
mvn -f backend/pom.xml test
```
Python 테스트는 날짜 경계, 장소, 가중치 보존, 코사인 계산을 검증합니다. 모델 가중치 다운로드 및 실제 추론 검증과 구분하세요. 매칭은 동기 처리이며 후보별 추론을 수행합니다. 대규모 운영 전 인증, 페이지 조회, 작업 큐, 임베딩 영속 캐시가 필요합니다.

현재 환경에서 실제로 통과한 검사와 차단된 검사는 [검증 기록](docs/VALIDATION.md)을 참고하세요.

## UI 구현 범위

- 홈, 분실물 목록(검색/종류/기간/상태/정렬/카드·목록 전환), 분실 신고, 습득 등록, 사진 첨부·미리보기, 물품 상세, 실제 매칭 결과 조회·재시도.
- 사용자 번호와 학교 표시의 브라우저 설정, 내 게시물 목록, 이용 안내/FAQ.
- 중고거래·공모전·팀 모집은 PDF 스타일의 목록·필터·상세·작성 화면 미리보기입니다. 화면에 시안 예시임을 표시하며 등록·거래·지원은 서버 연결 전입니다.
- 회원가입/로그인, 실시간 채팅, 알림 조회·읽음 처리 등 전체 27개 화면의 모든 기능을 구현한 것은 아닙니다. 현재 사용자 번호 입력은 로컬 개발 전용이며 인증이 아닙니다.
- PC와 모바일 대응. PDF의 학교명·사용자·게시글·날짜를 실제 사용자 데이터로 복제하지 않았습니다. 캠퍼스 배너 그림만 PDF에서 추출해 사용했습니다.

프론트엔드 검증: `cd frontend && npm ci && npm test && npm run build`.
사진 점수는 코사인 유사도를 100배 한 값으로, 실제 일치 확률이 아닙니다. 검증 데이터에 따른 임계값 조정이 필요합니다.
