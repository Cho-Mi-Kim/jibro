# 가입 후 관심 지역 설정과 로그인 옵션

- 기록일: 2026-11-30 (Asia/Seoul)
- 기록 상태: 근거 정리·담당자 검토 전
- 작업 상태: 해결
- 유형: 개발
- 담당·검토: Codex 구현·검증, 사용자 검토 전
- 관련 이슈·PR·커밋: 미등록

## 배경·문제

관심 지역은 계정의 자유입력 항목으로만 존재했고 공고 목록과 연결되지 않았다. 로그인은 항상 7일 영속 쿠키를 발급했으며 아이디 저장·비밀번호 보기 선택이 없었다. 사용자가 가입 후 지역 선택 안내, 계정 설정에서 변경, 목록의 지역 기본값과 로그인 편의 옵션을 요청했다.

## 고려한 선택지

지역을 브라우저에만 저장하면 다른 기기·계정 구분이 어려워 계정 DB를 사용했다. 기존 자유입력 지역을 별도 저장소와 함께 남기는 대신 같은 컬럼을 검증된 복수 지역 저장에 사용한다. 로그인 유지는 프런트 체크박스만 추가하지 않고 실제 서버 세션과 쿠키 수명에 연결했다.

## 결정·이유

신규 이메일·소셜 계정만 관심 지역 설정 팝업을 본다. 건너뛰기와 해제는 기존 전체 목록이다. 전국 모집 포함은 기존 지역 검색 규칙을 따른다. 직접 선택한 검색 지역은 현재 탐색에서 기본값보다 우선한다. 알림 채널 동의는 별도로 유지한다. 과거 visitor recovery 미커밋 작업은 보존했다.

## 변경·해결 과정

- V48: 관심 지역 길이 확장, 새 계정만 안내 대기 상태, 기존 세션은 유지한 채 `persistent` 선택 추가.
- `PreferredRegions`와 기존 지역 별칭으로 서버 입력 검증. `/member/regions`는 인증한 본인만 변경하고 체험 계정은 제외한다. 프로필 닉네임 편집과 지역 편집의 쓰기 경로를 분리했다.
- 공통 `RegionSettings`를 가입 안내·계정 설정에 사용한다. 저장 중 오류는 팝업과 선택을 보존하고 계정 변경 뒤 도착한 결과는 다른 계정 캐시를 덮어쓰지 않는다.
- `preferredNoticeFilters`로 관심 지역을 공고 기본 쿼리에 적용한다. 계정 확인 전 전체 목록을 먼저 불러오지 않으며, 검색·정렬·페이지 이동이 계정 기본값을 고정 URL로 복사하지 않는다.
- 이메일 저장은 성공 시 이메일만 보관하고 해제 시 즉시 삭제한다. 저장소가 차단되어도 로그인은 막지 않는다. 비밀번호 표시 전환은 공통 컴포넌트다.
- 로그인 유지 선택은 password/OAuth 시작과 서버 세션에서 이어져 refresh 회전에도 보존된다. OAuth 콜백 매개변수로 선택을 바꿀 수 없다. 기존 로그아웃·계정 보안 무효화는 유지한다.
- 실제 390px 화면에서 발견한 전역 label 여백 간섭을 없애고 360px에서도 지역 선택 터치 영역과 가로 폭을 확인했다.

## 검증·결과

- 프런트 전체 111파일 907테스트 통과. 타입·lint·계층 검사 통과. 일반 빌드 최대 기본 청크 약 406kB로 큰 번들 경고 없음.
- PostgreSQL/Spring 인증 관련 통합 34개 통과 후 OAuth state-bound 로그인 유지 검증 추가, 계정 연결 통합 15개 재실행 통과. 인증 단위 9개 통과. 실제 IntelliJ 변경 Java 파일 포맷 적용·검사와 bootJar 성공.
- 공개 문서·라우트/CSP 검사 5개 통과. 개인정보처리방침에 선택 지역·이메일 브라우저 저장·로그인 쿠키 선택 설명 반영.
- 별도 `jibro_test`/8081/5174·5175에서 폐기용 계정으로 신규 팝업, 복수 지역 저장, 목록 지역 적용, 계정 설정 변경·해제, 전체 목록 복귀 확인. 개발 HMR의 스타일 갱신 간섭은 최종 빌드로 재확인했다. QA 실행 중 build JAR 재생성으로 생긴 클래스 로딩 실패는 고정 runtime 복사본으로 재시작해 해결하고 로그인·지역 저장·목록 적용을 다시 확인했다.
- PC/360px/390px 브라우저 크기 및 200% 글자 확대에서 가로 넘침 없음, 지역 선택 터치 높이 44px 이상. 실제 휴대폰 확인은 별도다.
- 기존 로컬 계정 테이블·세션·Flyway와 runtime JAR 백업 후 5173/8080 재시작, health/database UP. 운영 배포·push·병합은 하지 않았다.

## 기여·한계

외부 Google·카카오 계정으로 재동의하는 실연동은 수행하지 않았다. 서버 모의 제공자 콜백으로 변경된 선택 전달·state 검증·쿠키·갱신을 확인했다. 브라우저 세션 복원 설정상 미유지 쿠키도 복원될 수 있어 브라우저 종료 즉시 강제 로그아웃을 보장하지 않는다.

## 발표·포트폴리오 메모

계정 설정, 검색 쿼리, 인증 세션에 걸친 개인화 선택을 명시적 데이터 계약으로 연결하고 신규 가입·로그인 갱신·계정 분리를 검증했다. 개인 기여는 담당자 확인 후 사용한다.

## 후속 작업

- 최종 지역 설정 테스트 5개·서식·빌드·변경 검사 통과. 테스트용 프로세스와 해당 폐기용 계정 정리 완료. 5173은 계속 실행한다.
- 운영 사이트 반영은 별도 배포 시 V48과 프런트/백엔드를 함께 배포한다.

## 변경 파일

- backend/src/main/java/org/jibro/auth/*, global/config/SecurityConfig.java, notice/SupplyRegionNames.java
- backend/src/main/resources/db/migration/V48__region_preferences_and_session_persistence.sql
- backend/src/test/java/org/jibro/auth/RegionLoginOptionsIntegrationTest.java, AccountConnectionsIntegrationTest.java, OAuthEndpointsTest.java
- frontend/src/features/auth/*, features/member/RegionSettings.*, memberApi.ts, demoMember.ts
- frontend/src/features/housing/preferredNoticeFilters.*, NoticeFilters.tsx, NoticeList.module.css, noticeRegions.ts, api.ts, types.ts
- frontend/src/pages/AccountPages.*, AccountSettingsPage.tsx, NoticePages.*, app/Shell.tsx
- data/site/public-site.json, docs/contracts/account-region-login-options.md, member-features.md, login-sessions-and-limits.md
