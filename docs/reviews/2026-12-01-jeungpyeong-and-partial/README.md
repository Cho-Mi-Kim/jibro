# 증평 송산5 검토·공개와 일부 확인 필요 목록

2026-12-01 시작, 2026-12-02 완료. 사용자가 지정한 증평 송산5 최신 정정본 한 건은 접수 종료 제외 범위의 명시 예외로 검토했다. 다른 종료 공고를 새로 검수한 작업은 아니다.

## 증평 송산5

- [운영 공고](https://jibro.live/notices/cd7a9252-620c-468f-9874-7dcbd8b6bbbb)
- [LH 최신 정정 상세](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021106&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)
- PDF 42쪽·HWPX·공식 상세를 대조해 37형 정정 보증금/임대료, 자격·예외·서류·일정을 검토했다. [항목별 검토 기록](notes.md)
- 질문·참고 안내 29개, 서류 연결 51개, 일정 8개 공개. 참고 안내와 비해당 질문은 실제 입력에서 제외한다. 모든 서류가 모든 신청자에게 필요하다는 의미가 아니다.
- guide HOLD/changeReview에서 AVAILABLE/PARTIAL로 공개했다. source_closed=true, 신청일 12/1은 그대로이며 신규 준비 시작을 허용하지 않았다.
- 마지막 상태 revision13/version11, guide_review=PASS/change_review=false. PASS는 기존 안내 공개 게이트이며 감사 결과는 PARTIAL이다.
- 전체 모집 인원만 남김: PDF/HWPX 4쪽 표 머리글 780명, 행별 50+30+50+50+30=210명. LH 상세의 5개 행도 각각 같다. 형별 수치를 안내하고 총계는 임의 확정하지 않았다. 첫 신청 유형과 분리한 참고 안내 한 항목에만 연결했다.

## 게시·검증

기존 SourceReviewVerifier가 현재 추출 버전, 공식 상세 본문, 모든 첨부 SHA를 다시 검증한 후 SourceReviewPublicationService.apply/amend로 게시했다. 모델 설정이나 자동 검수의 종료 제외 규칙은 바꾸지 않았다. 실제 원문 검토는 이 대화의 GPT가 수행했으며 기관 승인이나 사람 검토로 기록하지 않았다.

Java Content/SourceReview/ApplicationPeriod 검증, 실제 프런트 질문 분기 22건·서류 선택 288건·PDF 위치 링크 89개·4개 탭 SSR 검사 통과. 추가로 외국인 배우자 서류 분기 8건을 검사했다. 보정본은 배우자 증명서 조건 2필드와 배점표 앞 쉬운 요약 한 문장만 변경했다. 최초 게시 원고·감사 기록을 보존했다.

- [초기 원고](../../../data/notices/jeungpyeong-source-review-20261201/initial-package.json)
- [최종 보정 원고](../../../data/notices/jeungpyeong-source-review-20261201/final-package.json)
- [게시 전후 및 원문 재검증](publication-verification.json)
- [질문·서류·일정 검사](qa-notes.md)
- [보정본 검사](qa-amendment-notes.md)
- [실제 브라우저 확인](browser-qa.md)

운영 앱 코드를 배포한 작업이 아니라 검수 데이터 게시다. 5173 DB로 복사하지 않았다. 접수 종료 후 첫 검토이므로 핵심 요약의 상세 선정표·서류 요약은 기존 사전 검수 제한에 따라 일반 안내로 표시되며, 확인한 전체 내용은 조건·제출서류·일정 탭에 공개됐다. 실제 계정에 새 준비 기록을 생성하지 않았고 실제 모바일 기기 QA는 수행하지 않았다.

## 일부 확인 필요 전체 목록

2026-12-02 00:01:15 KST 기준 기본 목록 87건 중 **26개 공고·35개 항목**, 변경 검토 중 0건. 개인 관심지역 제한 없이 기본 공개 목록 전체 페이지를 조회했다. 접수 중 9건, 예정 7건, 종료 28일 이내 7건, 일정 확인 필요 3건이다.

[공고별 전체 사유·공식 출처 92개](partial-notices.md), [조회 원본](partial-notices.json).

증평 외 25건은 운영 DB에 저장된 검수 이유를 조회한 목록이며 이번에 25건의 모든 원문을 재다운로드하거나 기관에 문의한 것은 아니다. 설명되는 이유는 현재 보류 중인 항목의 사유이지 백그라운드 검사가 실행 중이라는 뜻이 아니다.
