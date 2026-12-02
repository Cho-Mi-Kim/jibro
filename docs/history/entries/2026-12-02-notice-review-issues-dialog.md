# 공고 상세 진입 시 확인 필요 사유 팝업

- 기록일: 2026-12-02 (Asia/Seoul)
- 기록 상태: 근거 정리·담당자 검토 전
- 작업 상태: 구현·검증·5173 및 운영 반영 완료
- 유형: UI 개선
- 관련 PR·커밋: 미등록

## 배경·문제

일부 확인 필요 공고의 상세로 들어갔을 때 어떤 항목을 확인해야 하는지 바로 읽을 수 있도록 사용자가 팝업을 요청했다.

## 결정·이유

공개된 준비 안내의 저장된 reviewIssues와 공식 근거를 공통 ReviewIssues/EvidenceLink로 표시한다. 별도 사유 생성·공고 판정·API 요청을 추가하지 않는다. 방문당 한 번 안내하고 같은 공고의 탭 이동이나 재조회로 반복하지 않는다.

## 변경·해결 과정

NoticeDetailPage가 공고 ID별 NoticeReviewIssuesDialog를 상세 스크롤 영역 밖에 배치한다. 네이티브 dialog의 키보드 포커스 제한·Escape 닫기를 활용하고, 사유는 처음부터 펼친다. 제목·닫기·확인 버튼은 고정하고 본문만 스크롤한다. 닫으면 선택한 상세 탭으로 스크롤 없이 포커스를 돌린다.

## 검증·결과

- 로컬 실제 공고: 김제검산1의 4개 사유와 충주연수2의 2개 사유가 자동 표시됨.
- 브라우저 360px·390px 및 PC: 가로 넘침 없음, 긴 사유 내부 스크롤, 제목·닫기·하단 버튼 유지.
- 확인 버튼·Escape 닫기, 루트 스크롤 잠금 해제, 선택한 탭으로 포커스 복원, 닫은 뒤 조건 탭 이동에서 재팝업 없음 확인.
- 신규 상세 진입 11개 + 기존 App 70개 테스트 통과. 타입·전체 ESLint·5개 변경 파일 Prettier·계층 경계 검사 및 운영 빌드 통과.
- 변경 전 소스를 격리 복원해 운영 프론트 248개 파일 전부와 SHA256 일치를 확인한 뒤 이번 UI 변경만 빌드했다.
- 운영 release-notice-review-dialog-20261202 프론트 전용 배포. 백엔드 컨테이너·설정·DB 유지, 공개 페이지/404/방문자 보호 검사 통과. SSH 종료 오류와 별개로 저장된 activation-result.json 및 실제 페이지로 성공 확인.
- 운영 증평송산5 상세의 모집 합계 사유와 공식 PDF4쪽·상세 링크 자동 표시 확인. 닫은 뒤 조건 탭 이동에서 재팝업 없음. 정상 제공 음성 공고에는 팝업 없음, 콘솔 오류 없음.

## 기여·한계

저장된 검수 사유의 표시 개선이다. 기관 문의, 새로운 원문 대조, 자동 검수 정책 변경은 포함하지 않는다. 브라우저 크기 검증이며 실제 모바일 기기 검증은 아니다.

## 후속 작업

요청 범위 완료. 실제 휴대전화 기기 검증은 미수행이며, 게시 사유 자체의 새 원문 대조는 별도 요청 범위다.

## 변경 파일

- frontend/src/pages/NoticeDetailPage.tsx
- frontend/src/pages/NoticeDetailPage.test.tsx
- frontend/src/features/housing/NoticeReviewIssuesDialog.tsx
- frontend/src/features/housing/NoticeReviewIssuesDialog.module.css
- frontend/src/features/housing/ReviewIssues.tsx

## 후속 정정 · 구체적인 짧은 사유

사용자가 긴 검수 설명 대신 대학생 나이 배점의 29·39·49세 구간 누락 같은 구체적인 문제를 짧게 보여 달라고 정정했다. 팝업의 일반 안내문과 자동 전체 펼침은 제거하고 ReviewIssues의 concise 표시 및 reviewIssueSummary를 연결했다. 현재35사유(31개 고유문구)는 원래 title/detail이 정확히 일치할 때만 검토한 쉬운 요약을 사용한다. 변경·미등록 사유는 원문으로 표시하고 긴 설명·공식 근거는 펼침으로 보존한다. 기존 defaultExpanded 옵션은 제거했다.

관련74테스트, 타입·전체lint·빌드 통과. 로컬390px 실제 광주하남1 예시와 펼친 공고문9쪽 근거 확인. release-notice-review-reasons-20261202 프론트만 운영 배포하고 backend/runtime/방문자 보호 유지 확인. 운영 실제 팝업에 요청 문장이 먼저 표시되는 것까지 확인했다. 새 원문 검토나 DB 변경은 없다.
