# ReLink 팀원 실행 안내 (MySQL 버전)

이 압축 파일에는 MySQL 설정이 반영된 최신 백엔드 JAR과 소스가 포함되어 있습니다. **각자 PC에서 실행하려면 Java 21과 MySQL Server를 준비해야 합니다.** 기존 PC의 `localhost`를 공유 DB로 생각하면 안 됩니다.

## 1. 설치

- JDK 21 설치 (실행할 PowerShell에서 `java -version`에 21이 표시되는지 확인)
- MySQL Server 8.x 설치 및 서버 실행 (Workbench는 선택 사항)

## 2. MySQL DB 및 계정 만들기

MySQL Workbench에 관리자(root 등)로 연결한 뒤 다음 SQL을 실행하세요. **비밀번호 예시 문자열은 각자 다른 실제 비밀번호로 바꿔야 합니다.** 기존 팀 공용 DB에는 임의로 실행하지 마세요.

```sql
CREATE DATABASE IF NOT EXISTS relink CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'relink_app'@'localhost' IDENTIFIED BY '여기에각자정한비밀번호';
GRANT ALL PRIVILEGES ON relink.* TO 'relink_app'@'localhost';
```

이미 계정이 존재하면 `CREATE USER IF NOT EXISTS`는 기존 비밀번호를 바꾸지 않습니다. 이 경우 기존 비밀번호를 사용하거나 관리자에게 확인하세요.

## 2-1. 기존 MySQL 회원 테이블 업그레이드 (카카오/구글 로그인 500 오류)

과거 버전에서 만든 `relink.users` 테이블의 기본키가 `id`인데, 현재 Java `User` 엔티티는 `user_id`를 사용합니다. 이 경우 `Unknown column 'u1_0.user_id'`가 발생할 수 있습니다. Hibernate의 `ddl-auto=update`는 기존 기본키 이름을 자동으로 변경하지 못하며, 두 번째 `AUTO_INCREMENT` 열을 추가하려다 실패합니다.

1. **수정 전에 MySQL Workbench의 Server → Data Export에서 `relink` 데이터베이스를 백업**합니다.
2. Workbench에서 [기존 회원 기본키 마이그레이션 SQL](database/migrations/20261121_users_id_to_user_id.sql)을 열고 실행합니다. 이 스크립트는 `id`만 있을 때 `user_id`로 열 이름을 변경하며, 이미 `user_id`가 있으면 건너뜁니다. 기존 회원 행을 삭제하지 않습니다.
3. 결과의 `user_id`가 기본키(`PRI`), 자동 증가(`auto_increment`)인지 확인하고 RELINK 서버를 다시 시작합니다.

**기존 PC에서 이미 수동으로 `id`를 `user_id`로 바꾸었다면 다시 변경할 필요가 없습니다.** 새로 생성한 DB에는 현재 JPA 엔티티가 처음부터 `user_id`를 생성합니다. 두 열이 동시에 있다면 데이터 무결성 확인이 필요하므로 임의로 삭제하지 마세요.

## 3. 실행

1. 압축을 풀고 `relink` 폴더 안의 `START-WINDOWS.bat`을 실행합니다.
2. `MySQL relink_app password`가 뜨면 2단계에서 정한 비밀번호를 입력합니다. 입력 중에는 화면에 표시되지 않습니다.
3. `Tomcat started on port 8080`, `Started CampusLinkApplication`이 출력되면 브라우저로 `http://localhost:8080`에 접속합니다.
4. 서버를 종료할 때는 서버 콘솔에서 Ctrl+C를 사용합니다.

배치 파일이 보안 기능에 의해 차단된다면 `relink` 폴더에서 PowerShell을 열어 다음 두 명령을 사용하세요.

```powershell
$env:RELINK_DB_PASSWORD = Read-Host "relink_app MySQL password"
java -jar ".\release\relink.jar"
```

`Read-Host` 입력은 화면에 표시될 수 있습니다. 숨기려면 아래 방법으로 실행하세요.

```powershell
$p = Read-Host "relink_app MySQL password" -AsSecureString
$b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($p)
try {
  $env:RELINK_DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)
  java -jar ".\release\relink.jar"
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b)
  Remove-Item Env:RELINK_DB_PASSWORD -ErrorAction SilentlyContinue
}
```

## 공유 전에 알아둘 점

- 비밀번호는 ZIP에 저장하지 않았습니다. `RELINK_DB_PASSWORD` 환경변수를 실행 시에만 사용합니다.
- 개인 H2 데이터 및 백업 파일은 공유용 ZIP에서 제외했습니다. 기존 H2 회원 계정은 MySQL로 자동 이전되지 않습니다.
- `backend/target/campus-link-0.0.1-SNAPSHOT.jar`과 `release/relink.jar`은 같은 최신 MySQL 빌드입니다.
- MySQL 접속을 테스트하려면 Workbench에서 `USE relink; SHOW TABLES;`를 실행하세요.
- `START-AI-WINDOWS.bat` 등 추가 스크립트는 별도 AI 환경이 준비되어야 합니다. AI 모듈까지 자동 설정되는 것은 아닙니다.
- 이메일/외부 API와 실제 AI 연결 기능은 별도 설정이 필요할 수 있습니다.
