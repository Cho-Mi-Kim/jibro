# 로그인 시도 제한의 남은 대기 시간 표시

- 기록일: 2026-11-30 (Asia/Seoul)
- 기록 상태: 근거 정리·담당자 검토 전
- 작업 상태: 해결
- 유형: 개발
- 담당·검토: Codex 구현·검증, 사용자 검토 전
- 관련 이슈·PR·커밋: 미등록

## 배경·문제

로그인 제한 시 기다려야 하는 시간을 알 수 없는 일반 문구만 표시했다. 사용자가 `로그인 시도가 많습니다. n분 후에 다시 시도해 주세요.`로 바꾸도록 요청했다.

## 결정·해결

항상 15분으로 안내하지 않고 DB의 실제 실패·처리 중 기록으로 계정과 IP 제한이 모두 풀리는 시각을 계산한다. 남은 시간을 분 단위로 올림해 기존 LOGIN_RATE_LIMIT 오류 메시지에 넣는다. 계정 5회/IP 30회·15분 제한, 성공 시도 제외, 독립 커밋과 advisory lock은 유지한다. 거절 요청은 새 시도를 추가하지 않아 제한 시간이 연장되지 않는다.

기존 count 조회 두 개를 재사용 없는 만료 계산 한 개로 대체했다. 과거 초과 기록이 있으면 가장 오래된 기록 하나의 만료가 아닌 5번째/30번째 최신 기록의 만료까지 기다린다. 화면은 기존 API 오류 표시 경로를 사용하며 별도 고정 메시지를 만들지 않는다.

## 검증·결과

- PostgreSQL 로그인 보안 12개·계정 연결 15개 통합 검사 통과. 신규 검사는 1/3/7분 안내, 두 제한 중 늦은 시각, 초과 기록·만료 후 재허용과 HTTP429 메시지를 확인했다. 기존 검사는 15분 안내, 동시 요청 제한·성공 예산 제외·계정 존재 여부 비노출을 확인한다.
- 로그인 화면 13개 검사 통과. 제한 메시지가 그대로 보이고 입력한 이메일이 보존된다.
- 실제 IntelliJ 변경 Java 서식 적용·검사와 bootJar 성공. 변경은 두 Java 구현, 기존 통합·화면 검사와 계약 문서에 한정했다.

## 반영·후속

이전 runtime을 백업하고 로컬5173/8080 재시작·반영을 완료했다. 빌드/runtime JAR 해시 일치, health/database UP·공고126건 응답 확인. 운영사이트 배포·push·병합은 하지 않았다. 문구는 재요청 시 남은 시간을 계산하며 초 단위 자동 카운트다운은 추가하지 않는다.

## 변경 파일

- backend/src/main/java/org/jibro/auth/LoginAttemptLimiter.java
- backend/src/main/java/org/jibro/auth/LoginAttemptRepository.java
- backend/src/test/java/org/jibro/auth/LoginSecurityIntegrationTest.java
- frontend/src/pages/AccountPages.test.tsx
- docs/contracts/login-sessions-and-limits.md
