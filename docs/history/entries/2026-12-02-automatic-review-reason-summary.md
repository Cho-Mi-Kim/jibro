# 새 공고 확인 필요 사유의 쉬운 요약 자동 적용

- 기록일: 2026-12-02 (Asia/Seoul)
- 기록 상태: 근거 정리·담당자 검토 전
- 작업 상태: 구현·검증·5173 및 운영 반영 완료
- 유형: 공통 표시 규칙 개선
- 관련 PR·커밋: 미등록

## 배경·문제

기존 팝업은 현재 35개 사유의 제목·설명과 정확히 일치할 때만 검토된 짧은 문장을 사용했다. 앞으로 수집되는 공고의 새 사유와 정정으로 바뀐 사유도 자동으로 쉽게 요약해 달라는 요청이다.

## 결정·이유

공통 reviewIssueSummary 표시 경로에서 미등록·변경된 사유의 문장 구조와 쉬운 표현을 처리한다. 추가 AI 호출이나 저장된 검수 결과의 변경 없이 수집·정정·후속 자료 대조·명시 검수의 공개 사유에 같은 표시 규칙을 사용한다. 원문 전체와 EvidenceLink 공식 근거는 펼침 영역에 보존한다.

## 변경·해결 과정

기존 정확히 검토한 요약은 유지하고, 새 사유는 구체적인 누락·충돌 내용과 그 적용 대상을 남긴다. 단순히 첫 문장이나 처음 몇 글자를 잘라내지 않으며, 날짜·금액·시간·부정·예외·한정 범위를 보존한다. 일반적인 검수 설명 뒤에 실제 기준이 줄바꿈으로 나오는 자동 검수 형식도 확인했다.

## 검증·결과

공통 helper63개와 상세 팝업/상세 본문을 합한 관련97테스트 통과. 새 API 사유의17:00/18:00·2027.02.15.·방문접수자 한정 및 원래 설명 펼침을 통합검사했다. 타입·전체lint·계층 경계·변경 파일 서식·운영 빌드 통과. 5173 HMR 및 release-automatic-review-reasons-20261202 프론트 전용 운영 배포 완료. backend/runtime/DB·방문자 보호 유지, 공개 페이지/404 검사, 실제 운영 광주하남1 기존 요약 팝업과 콘솔 오류 없음 확인. 새 미래 공고의 실제 수집 완료와 혼동하지 않으며 미등록API 입력 경로로 검증했다.

## 기여·한계

표시용 규칙 처리로 사유를 읽기 쉽게 한다. 기관 확인을 대신하거나 확인 필요 판정을 해소하지 않는다. 숫자·대상 범위를 안전하게 줄일 수 없는 설명은 의미 보존을 우선한다.

## 후속 작업

요청 범위 완료. 새로운 사유 형식이 안전하게 축약되지 않으면 실제 내용과 적용 범위를 우선 보존한다.

## 변경 파일

- frontend/src/features/housing/reviewIssueSummary.ts
- frontend/src/features/housing/automaticReviewIssueSummary.ts
- frontend/src/features/housing/automaticReviewIssueSummary.test.ts
- frontend/src/features/housing/reviewIssueSummary.test.ts
- frontend/src/pages/NoticeDetailPage.test.tsx
