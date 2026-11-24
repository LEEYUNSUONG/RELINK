# Campus Link / RELINK

## 2026-11-20 매칭 개선

사진을 반영한 추천 점수와 분실 날짜·장소 모름 입력을 추가했습니다. 기존 6항목 점수는 보존하며 후보 추천과 자동 알림을 구분합니다. 기존 채팅·사진·약속 기능과 게시글 수정도 연결했습니다.

- [최신 매칭 정책 및 한계](MATCHING-IMPROVEMENTS-2026-11-20.md)
- [입력 조건별 비교 평가](docs/MATCHING_POLICY_VALIDATION.md)
- [실물 사진 순위 통제 실험](docs/PHOTO_RANKING_VALIDATION.md)
- [실제 자료 평가 방법](REAL-ITEM-EVALUATION.md)

초기 게시글은 제목의 예시 문구 없이 사진과 함께 등록됩니다. --app.examples=true로 활성화하며 이 PC의 실행 스크립트는 이를 사용합니다. 데이터·비밀번호·모델은 업로드하지 않습니다. 아래 이전 날짜의 구현 기록보다 이 항목과 최신 정책 문서를 우선 참고하세요.

## 2026-11-11 업데이트

- 분실·습득 등록: 사진 업로드 시 AI 분류·색상 자동 입력, 수동 수정 및 재분석.
- 중고거래: AI 카테고리 추천, 사진 최대 5장, 상품 상태·사이즈, 택배·직거래 및 배송비 입력 창, 상세 화면 표시. [구현·검증 기록](MARKET_FORM.md).
- 긴 사진·손상된 사진 업로드 오류와 설정 없는 종료 명령을 수정했습니다.
- 검증: Java 22개, Python 18개, 임시 DB 통합 163개, JSDOM 화면 109개 통과. 실제 AI 분류 HTTP 호출도 검증했습니다. 인식 정확도나 원본 시안과의 픽셀 일치를 평가한 결과는 아닙니다.

신규 중고거래 폼 검사: `npm install --prefix .local/ui-check jsdom@26.1.0` 후 `node tests/product-ui.cjs`.

대학생 커뮤니티의 PC UI와 저장·조회 기능을 연결한 React + Spring Boot 프로젝트입니다.
흰색·민트 UI, 광고 없는 화면, 가운데 로그인·회원가입, 직접 입력하는 팀 역할을 적용했습니다.
소스 코드와 프런트엔드를 포함한 Java 실행 파일을 함께 제공합니다.

## 먼저 실행하기 — Windows (AI 통합 버전)

`START-WINDOWS.bat`를 더블클릭하고 **http://127.0.0.1:8081** 에 접속합니다.
우리 RELINK의 자동매칭 엔진을 ZIP의 기존 화면·회원가입·중고거래 흐름에 연결했습니다.
AI 서버는 8002 포트에서 함께 시작합니다. 종료는 `STOP-WINDOWS.bat`입니다.

현재 컴퓨터는 설치와 DB 연결 설정이 완료되어 있습니다. 다른 PC에서는 Java 21, Python 3.12,
MySQL 8.4의 `relink` DB와 `relink_app` 계정을 준비하고 `SETUP-AI-WINDOWS.bat`를 먼저 실행하세요.
첫 실행에서 DB 비밀번호를 입력합니다. 설정은 `.local/runtime.json`, 로그는 `.local/`에 저장합니다.
모델은 최초 실행 시 내려받으며 ZIP에는 가상환경·모델·DB 비밀번호·사용자 데이터가 포함되지 않습니다.
Node/Maven은 소스를 수정해 다시 빌드할 때 필요합니다.

GitHub에서 소스를 받은 경우 실행 JAR는 포함되지 않습니다. Java JDK 21, Maven 3.9+, Node.js를 준비하고
`BUILD-WINDOWS.bat`로 빌드한 뒤 `SETUP-AI-WINDOWS.bat` → `START-WINDOWS.bat` 순서로 실행하세요.
공유용 ZIP에는 빌드된 `release/relink.jar`가 포함됩니다.

분실/습득물의 장소는 산업협력관, 공학1관, 공학2관, 문화1관, 문화2관, 도의관, 식품과학관,
운동장, 농구장, 학생복지센터, 창조관, 연곡문화센터, 대학본관, 창의교육센터, 학술정보관 중에서 선택합니다.
층·호실·주변 위치는 선택 입력인 상세주소에 적으며, 선택 장소와 함께 표시·저장하고 AI 매칭에 활용합니다.

## 기능

| 영역 | 연결된 동작 |
|---|---|
| 회원 | 기본 가입, 중복 검사, 입력칸별 오류, BCrypt 암호화, 세션 로그인·로그아웃 |
| 프로필·설정 | 이름/사진/선택 학교·학과/관심분야, 비밀번호 변경, 이메일 변경 인증, 차단 목록·해제, 알림 설정, 탈퇴 |
| 홈 | 통합 검색, 오늘 검색어 집계, 새 게시글, 활동 추천, 학교 설정에 따른 학교명·지도 영역 |
| 중고거래 | 카테고리 대·소분류, 상품 등록·수정·삭제·상세, 사진, 찜·장바구니, 구매자 채팅, 거래 완료·후기·신고 |
| 분실·습득물 | 등록·사진·상세·삭제·해결 완료, 6항목 점수 매칭 저장, 알림, 작성자 채팅, AI 사진 검색 |
| 활동 | 공모전·대외활동·이벤트 목록·분야 필터·상세, 관심 저장, 마감 알림, 프로필 기반 AI/키워드 추천 |
| 팀 모집 | 역할 자유 입력·추가·삭제, 활동에서 팀 만들기, 등록 역할 선택 지원, 소개글, 승인·거절, 정원 검사, 마감·지원 취소 |
| 채팅·알림 | 참여자 전용 대화, 읽음, 본인 메시지 삭제, 차단, SSE 실시간 갱신과 채팅 15초 보조 갱신 |
| 지원 | 공지사항·FAQ, 문의 등록·내역·답변, 관리자 신고 처리 |
| 운영 관리 | 공고/공지/FAQ 등록, 문의 답변, 신고 처리, 국내 공고 JSON 가져오기·설정된 피드 수집 |

중고거래 목록에 ‘판매중만 보기’나 거래상태 필터는 없습니다. 상세의 거래 완료 버튼은 후기와 구매자 확인에 사용합니다.
처음 실행하는 DB에는 가짜 상품·공모전을 자동으로 채우지 않습니다. 가입한 계정으로 직접 등록하세요.
기존 DB에 남은 예시 데이터는 자동 삭제하지 않습니다. 개발 샘플이 필요할 때만 `--app.demo=true`를 사용합니다.

## 계정 규칙

기본 회원가입: 아이디, 비밀번호, 재확인, 이메일. 이름·학교·학과는 프로필에서 나중에 입력합니다.
초기 표시 이름은 아이디이고 이름을 저장하면 프로필 이름으로 사용합니다. 닉네임 항목은 없습니다.
아이디는 영문·숫자 4~30자, 비밀번호는 영문 대소문자·숫자·@!# 중 사용하여 7~13자입니다.
모든 문자 종류를 반드시 포함해야 하는 규칙은 두지 않았습니다.
학교 미설정 시 학교명과 지도 영역은 숨깁니다. 학과별 관심분야 후보와 직접 추가 기능을 제공합니다.
학교·학과는 직접 입력 방식이며 전국 대학 공식 목록 API 자동완성은 연결하지 않았습니다.

## 관리자 계정 설정

먼저 일반 회원가입으로 본인 계정을 만듭니다. 서버를 끄고 본인 아이디를 지정해 다시 실행합니다.

```powershell
$env:ADMIN_USERNAME="본인이가입한아이디"
java -jar release/relink.jar
```

다시 로그인하면 왼쪽에 **운영 관리**가 나타납니다. 기본 관리자 비밀번호/숨겨진 계정은 없습니다.
권한은 DB에 저장되므로 다음 실행에서 환경변수를 지워도 유지됩니다.

## AI 자동매칭과 등록 전 검사

자세한 설명은 `AI_REVIEW.md`를 참고하세요.

- 물건명·설명: BAAI/bge-m3의 CLS 임베딩과 코사인 유사도.
- 사진: google/siglip2-base-patch16-224의 이미지 임베딩.
- 등록 전 사진·설명 분석은 기존 ZIP 화면의 분석 버튼을 사용합니다. 입력 수정 시 결과를 지웁니다.
- 등록 시 반대 유형·같은 대분류·분실일부터 0~30일 이내·미해결 물건을 자동 비교합니다.
- 동일 계정으로 등록한 분실/습득물도 원래 RELINK 방식으로 비교할 수 있습니다.
- 총점: 이름 25 / 장소 20 / 날짜 20 / 분류 15 / 색상 10 / 설명 10점.
- 날짜는 30일 동안 선형 감소합니다. 같은 건물·층은 장소 20점, 같은 건물 다른 층은 14점입니다.
- 50점 이상 저장, 70점 이상 양쪽 앱 알림. 사진 유사도는 별도이며 총점에 더하지 않습니다.
- AI 실패 시 허위 점수를 만들지 않습니다. 게시글은 저장하고 PENDING을 반환합니다.
- 상세 화면의 **AI 점수 다시 계산**으로 재시도할 수 있으며 실패하면 이전 점수를 보존합니다.
- 이전 ZIP 규칙 점수는 이전 점수라고 표시하며 재계산하면 RELINK AI 결과로 교체합니다.

실제 모델을 사용한 통합 검사 31개와 Python 13개, Java 10개 테스트가 통과했습니다.
같은 물건일 확률이나 소유권 판정으로 해석하면 안 되며, 사진·설명 검사 0.15 기준은 검증된 최적값이 아닙니다.

## 카카오·Google 간편 회원가입

카카오·Google 계정 인증 후 RELINK 약관에 동의하면 바로 회원가입·자동 로그인할 수 있습니다.
기존 이메일 회원가입은 유지하며, 소셜 로그인에는 개발자 콘솔의 앱 키와 리디렉션 URI 등록이 필요합니다.
설정·보안 유의사항: [간편 회원가입 설정 안내](SOCIAL_LOGIN_SETUP.md).

## 이메일 인증·복구

SMTP를 설정하면 가입 인증, 이메일 변경, 아이디 찾기, 비밀번호 재설정을 사용할 수 있습니다.
코드는 10분 유효, 한 번 사용, 5회 오답 제한, 동일 주소 발송 간격 1분입니다.

```powershell
$env:EMAIL_ENABLED="true"
$env:EMAIL_REQUIRED="true"
$env:MAIL_HOST="사용할 SMTP 호스트"
$env:MAIL_PORT="587"
$env:MAIL_USERNAME="SMTP 계정"
$env:MAIL_PASSWORD="SMTP 앱 비밀번호"
$env:MAIL_FROM="발신 이메일"
$env:MAIL_AUTH="true"
$env:MAIL_TLS="true"
java -jar release/relink.jar
```

SMTP 사업자의 실제 설정을 사용하세요. 테스트에서는 외부로 메일을 보내지 않고 로컬 SMTP 수신기로 발송·인증을 검증했습니다.
기본값 EMAIL_ENABLED=false / EMAIL_REQUIRED=false: 인증메일 없이 가입되며 이메일 소유 확인 상태는 미인증입니다.
발송 설정 없이 복구/이메일 변경을 시도하면 설정되지 않았다고 안내합니다.

## 공고 API·지도

- 공고: `ACTIVITY_FEED.md`. 실제 공급처 주소·인증키가 있어야 자동 수집됩니다. 공급처마다 응답 규격을 맞춰야 합니다.
- 지도: `MAPS_EMBED_KEY`에 Maps Embed API 브라우저용 키를 지정하면 설정한 대학교명으로 지도 iframe을 표시합니다. 키가 없으면 해당 대학의 네이버 지도 검색 링크를 표시합니다. 학교 미설정이면 전체 영역을 숨깁니다.
- 지도 키는 브라우저에 보이는 용도이므로 본인 도메인/localhost와 Maps Embed API로 사용 범위를 제한하세요.
- 지도 설정 문서: https://developers.google.com/maps/documentation/embed/embedding-map

실제 공고 공급처, 실제 SMTP 계정, 지도 키는 사용자가 설정해야 하는 항목입니다. ZIP에 인증정보를 넣지 않았습니다.

## MySQL (이 공유 ZIP의 기본 설정)

이 ZIP의 `release/relink.jar` 및 `backend/src/main/resources/application.properties`는 모두 MySQL을 사용하도록 맞췄습니다. Java 21과 MySQL Server를 준비하고 `TEAM_SETUP.md`의 SQL을 실행하세요. 비밀번호는 배포파일에 들어 있지 않습니다.

실행할 때 `START-WINDOWS.bat`이 비밀번호를 요청합니다. 수동 실행 시 같은 PowerShell 창에서 `$env:RELINK_DB_PASSWORD = Read-Host "relink_app MySQL password"`를 실행한 뒤 `java -jar release/relink.jar`를 실행하세요.

기존 MySQL DB의 `users` 기본키가 `id`인 경우 카카오/구글 로그인에서 500 오류가 날 수 있습니다. [기존 DB 업그레이드 안내](TEAM_SETUP.md#2-1-기존-mysql-회원-테이블-업그레이드-카카오구글-로그인-500-오류)와 [데이터 보존 SQL](database/migrations/20261121_users_id_to_user_id.sql)을 참고하세요. 이미 `user_id`로 변경한 DB에는 추가 조치가 필요하지 않습니다.

기존 H2 데이터는 MySQL로 자동 이전되지 않습니다. 개발용 `ddl-auto=update` 설정이므로 운영 DB에 적용하기 전에 팀의 ERD와 스키마를 확인하세요.

## 개발·Eclipse

Java 21 JDK, Maven 3.9+, Node 22 환경을 사용합니다.
Eclipse → File → Import → Maven → Existing Maven Projects → backend. JRE를 Java 21로 지정합니다.
Lombok을 사용하며 Maven 빌드로도 컴파일할 수 있습니다. `CampusLinkApplication` 실행.

```powershell
cd frontend
npm ci
npm run dev
```

http://localhost:5173. Vite가 `/api`를 8081 서버로 전달합니다.
단일 JAR 재빌드는 프로젝트 폴더의 `BUILD-WINDOWS.bat`를 사용합니다.
수동으로는 frontend에서 `npm run build`, dist를 backend/src/main/resources/static으로 복사한 다음 backend에서 `mvn clean package`합니다.
생성 JAR을 release/relink.jar로 복사합니다.

## 검증과 남은 한계

`TEST_RESULTS.md`, `UI_FUNCTIONS.md`에 화면별 기능과 확인 범위를 적었습니다.
실제 브라우저의 27개 원본 시안과 픽셀 단위 일치까지 검증한 것은 아닙니다.
API/H2 통합, 프런트 렌더·탐색, SMTP 프로토콜, AI HTTP 계약을 검사했습니다.
이 버전은 로컬 개발·과제용이며 여러 서버 운영/대량 데이터/외부 서비스 실제 연결까지 검증한 배포물이 아닙니다.

테스트 실행(별도 임시 DB를 자동 생성):

```powershell
python -m pip install requests pillow
python tests/run_suite.py
python tests/services_integration.py
.venv\Scripts\python.exe tests/relink_ai_integration.py
```

Java 단위 테스트는 backend에서 `mvn test`.
UI 자동 렌더 검사는 JSDOM 모의 API를 사용합니다. `npm install --prefix tests/ui-deps jsdom@26.1.0` 후 해당 경로를 JSDOM_PATH에 지정하여 `node tests/ui-smoke.cjs`를 실행합니다.

