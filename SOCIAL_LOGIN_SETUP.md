# RELINK 간편 회원가입 (카카오 / 구글 / 이메일)

## 사용자 흐름

- **이메일**: 기존 아이디·비밀번호·메일 인증으로 가입합니다. 서비스 이용약관·개인정보 수집·이용 동의가 모두 필수이며 전체 동의 체크 또는 개별 동의가 가능합니다. 각 '내용 보기'에서 상세 안내를 확인합니다.
- **구글/카카오**: 해당 계정 인증 → RELINK 필수 약관 동의 → 즉시 계정 생성 및 자동 로그인. 이후에는 같은 버튼으로 바로 로그인됩니다.
- **약관 화면 확인**: 가입된 계정을 삭제하지 않고 `http://127.0.0.1:8081/?terms=preview`에서 가입 약관 UI를 미리 볼 수 있습니다. 미리보기에서 체크해도 저장되거나 회원가입 요청이 전송되지 않습니다.
- 계정은 제공사의 **고유 식별자**로 구별합니다. 제공된 이메일이 기존 계정과 같아도 자동 연동하거나 기존 계정으로 로그인하지 않습니다. 이메일이 이미 사용 중이면 소셜 계정의 이메일은 비워 둡니다. 탈퇴하면 소셜 연동 식별자를 제거합니다.
- 카카오는 앱 설정과 제공 동의 범위에 따라 이메일을 돌려주지 않을 수 있습니다. 이 경우에도 카카오 고유 회원번호로 가입할 수 있습니다.
- 소셜 인증 제공사가 활성화되지 않았으면 버튼은 비활성화되며, 기존 이메일 가입은 그대로 사용됩니다.

## 1. 개발자 콘솔 등록

### Google

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials)에서 프로젝트를 만들고 OAuth 동의 화면을 설정합니다.
2. OAuth 클라이언트 ID의 유형은 **웹 애플리케이션**을 선택합니다.
3. 승인된 리디렉션 URI에 다음을 등록합니다.

   `http://127.0.0.1:8081/api/auth/social/callback/google`

4. 클라이언트 ID와 시크릿을 각각 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`에 설정합니다.
5. 앱이 테스트 상태라면 테스트 사용자에 본인 계정을 추가합니다.

### Kakao

1. [Kakao Developers](https://developers.kakao.com/console/app)에서 애플리케이션을 만들고 **카카오 로그인**을 켭니다.
2. REST API 키를 `KAKAO_REST_API_KEY`로 설정합니다.
3. 로그인 리디렉션 URI에 다음을 등록합니다.

   `http://127.0.0.1:8081/api/auth/social/callback/kakao`

4. 카카오 로그인 동의 항목 중 닉네임·이메일은 제공 조건을 확인하고 필요한 항목만 요청합니다. 이메일은 필수가 아닙니다.
5. 클라이언트 시크릿을 사용하는 설정이라면 `KAKAO_CLIENT_SECRET`도 입력합니다.

## 2. Windows PowerShell로 실행

RELINK 루트 폴더에서 **같은 PowerShell 창**에 입력합니다.

```powershell
$env:SOCIAL_BASE_URL="http://127.0.0.1:8081"
$env:GOOGLE_CLIENT_ID=Read-Host "Google OAuth 클라이언트 ID"
$env:GOOGLE_CLIENT_SECRET=[System.Net.NetworkCredential]::new("",(Read-Host "Google OAuth 클라이언트 시크릿" -AsSecureString)).Password
$env:KAKAO_REST_API_KEY=Read-Host "Kakao REST API 키"
# Kakao 클라이언트 시크릿을 활성화했다면 추가로 입력합니다.
# $env:KAKAO_CLIENT_SECRET=[System.Net.NetworkCredential]::new("",(Read-Host "Kakao 클라이언트 시크릿" -AsSecureString)).Password
.\BUILD-WINDOWS.bat
.\START-WINDOWS.bat
```

- 이미 빌드했다면 `BUILD-WINDOWS.bat`는 생략 가능합니다. 새 코드를 처음 받았을 때는 반드시 빌드해야 합니다.
- 로컬 사이트는 **http://127.0.0.1:8081**로 접속합니다. `localhost`와 `127.0.0.1`는 브라우저 세션 쿠키가 다를 수 있어 반드시 같은 호스트를 사용합니다.
- 다른 포트나 도메인에서는 `SOCIAL_BASE_URL`을 정확한 원점 주소로 변경하고 **양쪽 개발자 콘솔의 리디렉션 URI도 일치시켜야** 합니다.
- 앱 키나 시크릿을 GitHub 코드, 브라우저 코드, 채팅, 스크린샷에 넣지 마세요. 환경 변수는 새 PowerShell 세션에서 다시 지정해야 합니다.

## 3. 검증 항목

1. 소셜 키가 없을 때 두 소셜 버튼이 설정 전 상태로 보이고 일반 이메일 가입·로그인이 가능해야 합니다.
2. Google 인증 → 필수 약관 체크 해제 상태에서는 가입이 불가능해야 합니다.
3. 약관 2개 동의 → 새 사용자 계정 생성 및 즉시 로그인되어야 합니다.
4. 같은 Google/Kakao 계정으로 재로그인하면 기존 계정을 재사용해야 합니다.
5. 다른 소셜 제공사에 같은 이메일이 있더라도 다른 계정으로 자동 연동되지 않아야 합니다.
6. 인증 중 취소·state 불일치·만료된 인증의 경우 로그인/가입이 되지 않아야 합니다.
7. 실제 DB에서는 `users` 테이블에 `social_provider`, `social_id`, `terms_accepted_at`, `privacy_accepted_at` 열이 추가됩니다. 기존 회원/상품 데이터는 유지됩니다.

## 4. 소셜 로그인 중 500 오류 (기존 MySQL 테이블)

카카오/구글 인증 후 콜백에서 HTTP 500이 뜨고 `.local/web.log`에 `Unknown column 'u1_0.user_id'` 또는 `there can be only one auto column`이 있다면, API 키 문제가 아니라 오래된 `users.id` 기본키와 현재 코드의 `users.user_id`가 맞지 않는 문제입니다.

기존 회원 정보를 백업하고 [MySQL 마이그레이션](database/migrations/20261121_users_id_to_user_id.sql)을 한 번 실행한 뒤 서버를 재시작하세요. 이미 `user_id`가 있는 DB에서는 스크립트가 재변경을 시도하지 않습니다. 로그의 원인이 다르다면 이 SQL을 무조건 실행하지 말고 예외 원인을 먼저 확인하세요.

**주의:** 이 약관/수집 안내문은 교내 프로젝트용 초안입니다. 외부 서비스로 공개하기 전에 팀의 실제 운영 정책과 개인정보 처리 목적·보유 기간에 맞춰 검토하고 확정해야 합니다.
