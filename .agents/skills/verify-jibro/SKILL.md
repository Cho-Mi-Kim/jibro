---
name: verify-jibro
description: 집으로의 공고 검색·상세·준비 재개, 내 준비 저장, 일회성 확인, 보관·복원·삭제를 개발 빌드와 릴리스 후보 ZIP에서 브라우저·Spring·PostgreSQL로 검증한다.
---

# 집으로 준비 검증

## 실행

Windows에서 로컬 PostgreSQL과 프런트 의존성이 준비된 상태로 저장소 루트에서 `.\scripts\Verify-Preparation.ps1`을 실행한다. PostgreSQL이 꺼져 있으면 평소의 `Start-Jibro.cmd`로 시작한다. 검증기는 현재 Gradle bootJar를 빌드하고 별도 Spring 프로세스와 Vite(기본 5183)를 띄운다. 포트를 바꾸려면 `-Port 5184`를 준다. Windows에서는 설치된 Edge를 사용한다. Linux의 Chromium 설치와 실행 명령은 `.github/workflows/ci.yml`에 있다.

## 실행 상태 확인

`.tools/pgsql/bin/pg_isready.exe -h 127.0.0.1 -p 15432`로 기본 로컬 DB를 확인한다. 검증기는 loopback의 `jibro_test`에 고유 스키마를 만들고 Flyway를 적용한다. 준비 공고를 넣고 프런트 프록시의 `/api/v1/health`에서 DB 응답을 확인한 뒤 새 브라우저 컨텍스트를 연다.

## 화면 조작과 판정

릴리스 후보 ZIP은 [검색·상세·준비 재개](features/release-candidate.md)의 명령으로 실행한다.

[기능별 검증 경로](features/README.md)를 따른다. 실행 코드는 `frontend/scripts/verify-preparation-journey.mjs`에 있다. Windows·CI에서 같은 공고와 조작 경로를 사용한다.

## 결과와 정리

종료 코드 0, `result.json`의 `passed`, 두 너비의 결과와 화면을 함께 확인한다. `.tools/verification/jibro_verify_*/`에 실행별 JSON, PNG, 백엔드 로그가 남는다. 실패하면 해당 폴더의 첫 오류와 실패 화면을 확인한다. 정상 종료와 검증 실패 모두 브라우저·검증 서버를 닫고 해당 실행의 스키마를 제거한다.

## pstack 출처

저장소의 `correct`, `create-verification-skill`, `maintain-verification-skill`은 [cursor/plugins의 pstack](https://github.com/cursor/plugins/tree/dc596cc050ee187d0a3d67360e764e4c8238f543/pstack)에서 가져왔다. 원본 배포의 `.cursor/skills` 경로 예시를 이 저장소의 Codex에서 적용할 때는 `.agents/skills`를 사용한다. [원본 라이선스](../pstack-LICENSE)
