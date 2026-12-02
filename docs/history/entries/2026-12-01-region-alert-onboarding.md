# 가입 후 관심 지역과 새 공고 알림 함께 설정

- 기록일: 2026-12-01 (Asia/Seoul)
- 기록 상태: 근거 정리·담당자 검토 전
- 작업 상태: 해결, 5173·운영 반영 완료
- 유형: 개발 / 운영 배포
- 담당·검토: Codex 구현·검증 보조, 사람 검토자 미확인
- 관련 커밋/PR: 미등록, `feat/account-regions-login-options`의 후속 변경

## 배경·문제

사용자는 가입 후 관심 지역 선택과 새 공고 알림 설정을 한 번에 완료하기를 요청했다. 기존에는 관심 지역을 저장한 뒤 별도 알림 설정을 열어야 했다.

## 고려한 선택지

화면에서 지역과 알림을 두 번 요청하는 방법과 서버가 하나의 트랜잭션으로 저장하는 방법을 검토했다. 두 요청은 한쪽만 성공하면 신규 가입 안내가 먼저 종료될 수 있어 후자를 선택했다.

## 결정·이유

‘새 공고 알림 받기’는 기본 미선택으로 제공한다. 명시적으로 선택하면 기존 알림함 수신을 활성화하고, 이메일·기기 푸시 동의와 기존 일정 알림 설정은 유지한다. 지역만 저장하거나 나중에 설정하면 알림 동의를 변경하지 않는다. 기존 계정 설정 API 요청에서 새 선택값이 생략돼도 동작하도록 선택적 필드로 받는다.

## 변경·해결 과정

- `RegionPrompt`: 지역 아래 알림 선택과 범위 설명, 선택에 따른 저장 버튼, 실패 시 선택 유지.
- `memberApi`·`demoMember`: 지역과 선택적 알림 활성화 값을 함께 전달하며 체험 어댑터에도 같은 계약 적용.
- `MemberController → RegionPreferenceService`: 기존 `/member/regions` 경로의 단일 진입점. `AccountService` 지역 저장과 `AlertRepository.enable`을 같은 트랜잭션으로 조율. 이전 `AccountController` 경로 제거.
- `AlertRepository.enable`: 기존 사전 알림/이메일 동의를 유지하고 최초 활성화 시점만 기록. 반복 요청으로 새 공고 기준 시각을 다시 초기화하지 않음.
- 최초 검사에서 생략된 primitive boolean의 JSON 바인딩 실패와 모의 저장 실패의 Spring 예외 변환을 확인. 요청 필드를 nullable Boolean으로 바꾸고 실제 데이터 접근 예외로 롤백을 검증.

## 검증·결과

- 프런트 21개(RegionSettings 7, AlertSettingsControl 4, demo 10), lint, 계층 경계, 타입·운영 빌드 통과.
- 통합 27개(RegionPreference, RegionalAlerts, RegionLoginOptions, MemberFeatures, ReminderSecurity), 변경 Java IntelliJ 서식 검사와 bootJar 통과. 이전 요청 호환, 기본 미동의, 건너뛰기, 중복 요청, 계정 격리, 실패 원자성을 확인.
- 5173 실제 로컬 검증 계정으로 가입 후 안내 → 경기·알림 선택 → 함께 저장 → 새로고침 → 알림 설정의 활성 상태 및 지역 유지 확인. 이메일·기기 알림은 별도 비활성 상태 유지.
- 390px 화면과 360px의 가로 넘침 없음·세로 스크롤 확인, 768px에서 저장 동작 확인. 실제 모바일 기기 검증과는 구분. 검증 계정·세션·자격 파일 삭제.
- 운영 패키지는 빌드 산출물 260개 해시를 포함하며 런타임 비밀 설정은 포함하지 않음. 기존 운영 JAR와 모든 DB 마이그레이션 바이트가 동일함을 확인해 V49 유지.
- `/opt/jibro/release-region-onboarding-20261201` 활성화 완료. 이전 `release-regional-alerts-20261201-r2` 복구 경로 유지. backend/web healthy·재시작 0, 운영 `production_doctor.py` 10개 검사 및 공개 경로 smoke 통과.
- 실행 JAR/웹과 패키지 해시 일치, 런타임 환경·통계 태그·방문자 보안 보호 유지. 회원 2·세션 6·준비 기록 4·공고 19,422 유지. 실제 운영 신규 가입/동의 변경은 수행하지 않음.

## 기여·한계

검증용 로컬 계정만 알림을 켰으며 기존 실제 회원의 동의는 변경하지 않았다. 이번 검증은 가입 설정 동선과 저장 계약을 대상으로 하며 실제 사용자 메일·푸시 수신은 포함하지 않는다. 신규 지역 공고 판정·발송은 앞선 [지역 알림 작업](2026-12-01-regional-notice-alerts.md)의 공통 경로를 재사용한다.

## 발표·포트폴리오 메모

관련 설정을 한 번에 저장하면서 일부 성공으로 안내가 종료되는 문제를 트랜잭션으로 방지했다. 실패·재시도·이전 요청 호환을 테스트하고 실제 가입 안내 화면에서 저장 결과를 확인했다.

## 후속 작업

- 신규 회원이 가입 안내에서 직접 관심 지역과 알림을 선택할 수 있음. 이메일·기기 알림은 계정의 별도 동의/구독 동선을 유지.

## 변경 파일

`RegionSettings.tsx`/CSS/테스트, `memberApi.ts`, `demoMember.ts`, `demo.test.ts`, `AccountController.java`, `MemberController.java`, `RegionPreferenceService.java`, `AlertRepository.java`, `RegionPreferenceIntegrationTest.java`, 관련 계약 문서.
