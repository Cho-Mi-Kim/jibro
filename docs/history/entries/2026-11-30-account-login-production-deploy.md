# 관심 지역과 로그인 옵션 운영 배포

- 기록일: 2026-11-30 (Asia/Seoul)
- 기록 상태: 근거 정리·담당자 검토 전
- 작업 상태: 해결
- 유형: 운영
- 담당·검토: Codex 배포·검증, 사용자 요청
- 관련 이슈·PR·커밋: feat/account-regions-login-options / ba45e2d 및 검증한 로컬 변경, 원격 게시 없음

## 배경·결정

사용자가 관심 지역 설정·로그인 옵션·로그인 제한의 남은 대기 시간 안내를 jibro.live에 반영하도록 요청했다. 로컬 데이터 이관 없이 검증한 웹과 백엔드 산출물만 기존 EC2/RDS에 배포한다. 기존 OAuth·Turnstile·메일·통계 설정은 유지한다.

## 준비·검증

- 기존 운영 release-visitor-recovery-20261127-r2, DB V47·공고19,418개·계정2개·준비4개, backend/web healthy 확인.
- 직전 기능 검사의 프런트907개·인증 통합35개, 대기 시간 변경의 통합27개·화면13개와 IntelliJ 서식/bootJar 결과를 근거로 사용했다.
- 배포 전 전체 타입 검사를 포함한 빌드에서 새 화면 테스트의 Testing Library 옵션 `exact` 타입 오류를 발견했다. 해당 옵션을 제거했고 재빌드·화면13개가 통과했다. 제품 실행 코드는 바뀌지 않았다.
- 패키지 account-regions-20261130의 260파일을 SHA-256 manifest와 함께 만들었다. 비밀 설정/로컬DB/개발용 시각화는 패키지에 포함하지 않는다.
- V48은 기존 지역 컬럼 확장과 신규 안내 대기/세션 유지 선택 컬럼 추가다. 변경 대상 app_user/auth_session/refresh_token/Flyway 테이블을 비공개 백업하고 격리 PostgreSQL17에서 복원·V48 SQL 리허설 후 전환한다. 이는 전체 공고 DB 복원 시험과 구분한다.

## 반영·후속

운영 current를 `/opt/jibro/release-account-regions-20261130`으로 전환했다. V48 성공, 계정2·세션5·준비4·공고19,418개 유지. 백엔드/웹 모두 healthy·재시작0이며 production_doctor 10검사 통과. 실제 제공되는 index와 backend JAR 해시가 패키지와 같고 Google 통계 태그·runtime 바이트가 이전 배포본과 같다. 사람 확인 미통과 API의 403 보호도 유지한다.

`/opt/jibro/backups/account-regions-20261130/accounts.dump`에 변경 대상 4테이블의 백업(14,668bytes)을 보관했다. 격리 복원 후 V48 실행에서 기존 계정 안내 대기false·기존 세션 유지true·지역컬럼200자 조건을 확인했다. 공개 포트 없는 메모리256MiB 임시 DB와 자격 파일은 제거했다. 백업 원문과 비밀값은 로컬/Git으로 가져오지 않았다. 이는 전체 운영 데이터의 백업/복원을 새로 실행한 결과는 아니다.

실제 Opera의 운영 로그인 화면에서 아이디 저장·로그인 유지·비밀번호 보기와 Google/카카오 버튼을 확인하고 빈 비밀번호 입력의 표시 전환까지 확인했다. 실제 회원 신규가입·지역 저장·외부 OAuth 재로그인은 운영에서 실행하지 않았으며 직전 격리 테스트 결과와 구분한다. 기존 사용자 설정을 임의 변경하지 않았다.

운영 점검 시 인증서81일, 디스크여유5,698MiB. 새 AWS 자원·DNS 변경·Git push·PR·병합 없이 배포했다. 이전 릴리스와 백업은 보존한다. 실패 시 원본 DB에 덤프를 덮어쓰지 않고 스키마 버전을 확인해 복구한다.

실행 도구는 `.tools/qa/account-regions-deploy-20261130.py`, 무결성 최종 확인은 `.tools/qa/account-regions-verify-20261130.py`다. 서버의 release/activation-result.json과 backups/restore-result.json에 비밀 없는 결과를 보관했다.
