# 외국인 배우자 서류 범위 정정 QA

- 초기 원고 SHA-256: `8fb1e9aa8a7593e3dfe26e948682ebed12000d0aa00d4ba97a0465a6848421d7`
- 별도 정정 원고 SHA-256: `55a0be272f7a454668800f2ae1991c245d4b6adbaaafd8ac1e52359f269946be`
- 초기 원고와 초기 검증 보고서는 보존했다.
- 정정은 `foreign-proof`의 `conditionQuestionId`와 `conditionAnswerValues` 두 필드에만 있다. 나머지 내용·숫자·근거·상태·일정은 동일하다.

원문 22쪽의 외국인등록사실증명서는 외국인 배우자가 있는 신청자가 대상이다. 정정 원고는 후속 질문 `foreign-registration`의 `YES`, `NO`에 연결한다. 외국인 가족만 있고 외국인 배우자가 없는 `FAMILY_ONLY`는 제외한다.

실행: `node .tools/qa/jeungpyeong-source-review-20261201/qa-amendment.cjs`

실제 프론트 서류 필요성·표시 함수로 8개 시나리오를 검사했고 실패가 없다.

- 외국인 배우자 등록 요건 YES/NO: 증명서 유지.
- 외국인 배우자 없이 다른 외국인 가족만 있음: 증명서 제외.
- 후속 질문 UNKNOWN 또는 미답변: 증명서 보수적 유지.
- 외국인 가족 없음 또는 세대분리 배우자만 있음: 제외.
- 외국인 가족 여부 자체가 미확인: 보수적 유지.
- 모든 시나리오에서 모집 인원 합계 안내는 입력 질문에서 제외된다.

검증 결과는 `qa-amendment-report.json`에 저장했다. 이 QA에서 원고·앱 코드·운영 DB를 변경하지 않았다. 운영의 새 추출 바인딩과 검증·게시는 root가 별도로 수행한다.

## 최종 바인딩·배점 요약 추가 점검

- 최종 파일: `package-amendment-bound.json`
- SHA-256: `c8762986042ff651af5e15cbe2085a15cdedcfc3bd73e63f3b6eea850161acd6`
- revision 12 / extraction `7614afd4-abc4-48f1-937e-7bdbc3488686`
- 내용 변경은 외국인 배우자 서류 조건 두 필드와 `general-points.reason`의 첫 안내 문장 추가뿐이다. 나머지 차이는 package ID·revision·extraction ID 및 최신 공식 상세 SHA 바인딩이다.
- 3개 공식 출처의 context는 이전 추출과 완전히 같고 모두 새 추출 SHA에 연결된다. 공식 상세 raw SHA만 달라졌고 PDF·HWPX 파일 SHA는 그대로다.

실제 `conditionOverview`의 접힌 요약:

- 이전: `| 항목 | 점수 |`
- 최종: `청약 납입 횟수와 자녀·혼인·육아지원 조건에 따라 가점을 받아요`

파이프 기호 없는 일반 문장으로 표시되며 기존 배점표·숫자·예외는 완전히 보존된다. 외국인 배우자 서류 8개 시나리오도 최종 원고로 다시 통과했다. 결과는 `qa-amendment-bound-report.json`에 별도 저장했고 초기 검증 보고서는 그대로다.
