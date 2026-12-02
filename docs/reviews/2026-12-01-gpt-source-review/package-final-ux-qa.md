# GPT 검토 패키지 최종 참조·사용 흐름 QA

원문 검토 완료 원고를 대상으로 수행한 추가 QA다. 앱 코드와 DB는 수정하지 않았다. 게시 여부·현재 운영 SHA 검증은 root가 별도로 수행한다.

## 확인 방법

- 전체 group-a/b/c/root의 30개 Package JSON을 대상으로 질문/서류/일정 ID 중복, 질문 순서 및 1단 applicability, 참조 답변값, 서류 조건값, reviewIssues/unresolvedFindings를 검사했다. 세부 집계는 `package-reference-qa.json`에 있다.
- 실제 프론트 `applicantInputQuestions` 및 `preparationScheduleSelection` 함수를 .tools 아래 일회성 Node 로더로 실행했다. 원본 답변 계약을 검사하므로 Vite의 지연 프레젠테이션 카탈로그 로더만 빈 로더로 대체했다. 브라우저 렌더·계정 저장 성공 검증을 주장하지 않는다.
- 30개 원고의 부모 질문 답변 261개 사례를 실행했다. `qa-package-branches.ts`, `run-package-branches.cjs`, `package-branch-qa.json`에 방법·결과가 남는다.
- 재검증 때 생긴 수정 전 백업은 검사에서 제외하고 30개의 현재 정규 경로 원고만 읽는다. 백업까지 재귀 수집해 38개로 중복 집계한 중간 결과는 최종 JSON으로 대체했다.

## 원고에서 보정한 내용

1. 충북 `dual-income/NO`는 외벌이로 정상 신청 가능한 답변이므로 `requiresFollowUp: true → false`로 수정했다. 본문과 기본 소득기준은 변경하지 않았다. root가 기존 amend 보호경로로 반영한다.
2. C 원고 5개 공고의 필수 무주택·자동차·소득·자산·청약통장·신청주택형·예비창업 증빙 기준 17개 NO 답변을 `requiresFollowUp: false → true`로 수정했다. 원문 수치·설명·문구·참조는 불변이며 부적격을 자동 확정하는 변경이 아니다. `answer-followup-amendments.json`에 파일의 전후 SHA와 정확한 noticeId/questionId/value/old/new가 있다.
3. 임신·외벌이·가점 없음·추가서류 없음·편의시설을 신청하지 않음 등 정상 부정 답변은 false를 유지했다.
4. group-a manifest는 root의 packageId prefix 변경 후 현재 파일 12개 SHA로 갱신했다.

## 확인한 기존 화면 로직의 제한

- **질문 순서:** 아산·천안 `705886fd...` 및 이천갈산3 `987a184e...`는 원고 첫 질문이 성년/미성년 상황이지만, 프론트가 모든 분기 부모를 앞으로 옮겨 주택형 질문이 먼저 온다. 데이터의 자격·서류 참조가 끊기는 문제는 아니다.
- **확인필요 보호:** 옹진 2건의 특정 차량 조합과 영월의 경계 생일 질문은 명시 적용 범위 밖에서도 남는다. `uncertainQuestions`가 reviewRequired 질문을 보호하고 `applicantInputQuestions`가 이 보호를 먼저 적용하기 때문이다. 잘못 숨기는 문제는 없지만 무관한 추가 확인 안내가 남을 수 있다. 인천 창업의 예비창업 서식 문제도 같은 보호 동작이다.
- **인천 첫 유형 전체 보호 — 원고 보정 후 해결:** `9a1ee6e4...`의 예비신혼 서식 DOCUMENT issue가 첫 질문 applicant-type을 참조해 부모 자체가 불확실해지고 모든 유형 분기가 남았다. C 담당이 `questionIds=[]`, `documentIds=['premarried']`로 범위를 좁힌 뒤 실제 함수로 재검증했다. 첫 유형이 더 이상 불확실한 부모로 처리되지 않아 대학생·청년·신혼 등 선택에 맞는 질문 분기가 동작한다. 기존 범위 밖 유지 99개 사례는 자녀 가산 확인필요 질문 보호 1개 사례로 줄었다. 문서 자체의 확인필요는 보존된다.
- **일정 채널 분류:** 현재 함수는 질문 제목에 방법/방식, 답변값 ONLINE/VISIT 등, 회차 제목에 현장 접수/인터넷 신청 등 특정 표현이 있어야 필터한다. 자연어 제목 ‘어떻게 신청하나요?’, SELF/SPOUSE/PROXY, ‘접수 회차 · 현장’ 등은 미분류되어 전체 회차가 남을 수 있다. 정보가 누락되거나 잘못 제외되는 문제는 아니다.
- **핵심 요약 순위 문체:** root가 발견한 해요형 선정 설명의 기존 입니다/합니다 패턴 미인식은 데이터에 실제 순위가 있어도 fallback 문구를 보여주는 기존 분류 문제다. 이번 QA에서는 앱 분류 코드를 변경하지 않았다.

## 근거 링크

C의 8개 원고는 초기 검사에서 질문·서류·일정의 405개 근거에 페이지 fragment가 없어 원문 다운로드로 연결됐다. 당시 결과는 `evidence-page-link-qa.json`에 남겼다. C 담당이 실제 PDF 페이지와 인쇄쪽 관계를 확인하여 fragment를 보정했다.

보정 후에는 질문·서류·일정 및 확인필요 항목의 근거까지 총 **414개**를 실제 프론트 `evidenceHref` 함수로 다시 확인했다. 414개 모두 `/pdf-viewer.html`로 연결되며, 페이지 번호가 검토 라벨과 일치하고 SHA가 해당 sourceReviews의 원문 해시와 일치한다. 실패 0개다. 상세 결과는 `evidence-page-link-reverification.json`에 있다. 이는 로컬 링크 생성 함수 검증이며, 운영 브라우저에서 414개 PDF를 각각 내려받아 렌더한 검증은 아니다.

## 보정 후 답변 상태 재검증

- `answer-state-reverification.json`: C 5개 공고의 필수조건 NO 17개는 모두 requiresFollowUp=true이며 실제 `conditionAnswerState` 반환도 `followUp`이다.
- 충북 외벌이 NO는 requiresFollowUp=false이며 실제 반환도 `complete`다. 기본 소득·자산 질문은 그대로 이어진다.
- 총 18개 옵션의 필드 검사와 실제 반환값 검사가 모두 통과했다.
- 30개 원고·261개 분기 사례 재실행에서 일반 분기 오류 0개. 위에 별도로 기록한 기존 질문 순서 2건과 확인필요 항목 보호 정책은 그대로 남는다.

## 남은 반영 책임

root가 답변 상태 보정과 C의 좁힌 서식 범위·검증된 PDF 쪽 링크를 기존 amend 경로로 적용하고 운영 응답을 확인한다. 보정된 현재 원고의 로컬 함수 검증은 완료했다. 위에서 기록한 질문 정렬·확인필요 범위 보호·일정/순위 분류는 이번 원고 보정과 구분한다. 이 문서는 운영 게시 완료를 대신 주장하지 않는다.
