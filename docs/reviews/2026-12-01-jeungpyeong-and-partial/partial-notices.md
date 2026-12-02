# 현재 기본 목록의 일부 확인 필요 공고

조회: 2026-12-01T15:01:15.699861+00:00 (한국 시각 2026-12-02 00:01:15)

기본 목록 87건 중 **일부 확인 필요 26건, 항목 35개**입니다. 이번 GPT 검토 대상만 제한하지 않고 이전 공개 공고까지 포함했습니다.

운영 DB에 현재 저장된 검수 사유를 읽어 작성. 이번 집계에서 공식 원문을 새로 다운로드하거나 기관 확인을 수행하지 않았음. 표시 조건은 현재 코드의 기본 목록 필터를 SQL로 동일하게 적용했고, 짧은 제목은 실제 frontend noticeListTitle 함수를 실행함. 개인 관심지역 필터는 적용하지 않음.

| 상태 | 공고 | 확인 항목 |
|---|---:|---:|
| 접수 중 | 9 | 14 |
| 접수 예정 | 7 | 8 |
| 접수 종료 후 28일 이내 | 7 | 7 |
| 일정 확인 필요 | 3 | 6 |

저장 사유 분류: 공식 자료의 양식·기준·시점 누락 6개, 공식 자료 간 내용·범위 차이 28개, 표의 경계 범위 미정의 1개. 단순 파일 판독 실패만으로 남은 항목은 저장된 사유상 0개입니다. 누락된 공식 양식·기준을 자료 간 충돌과 구분했습니다.

## 적용한 목록 조건
- basic_review=PASS
- service_excluded=false
- local-sample 제외
- 공개 가능한 LH 정정 대체본이 있는 원공고 제외
- lifecycle_state=NORMAL
- 공식종료가 아니며 미정일정/접수종료전 또는 실제 종료일이 오늘~28일전
- guideState=AVAILABLE && reviewIssues nonempty
- 전체 페이지, 상태·지역·유형·검색어 제한 없음

## 공고별 전체 사유

### 1. [정정]수원당수 1, 2단지 행복주택 자격완화 동호지정 [선계약/후검증]

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `4788eb85-ca45-4713-b7a3-25032a4654b0`
- 안내 상태: `AVAILABLE` / revision 103 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/4788eb85-ca45-4713-b7a3-25032a4654b0)

**중복선정 확인서의 이번 모집용 양식 확인**

공고 12쪽은 예비입주자 중복선정 불가사항 확인서를 필수로 요구하지만 현재 필수·해당자 첨부 묶음에는 해당 양식이 없어요. 필수 제출 대상은 유지하고 LH 수원권지사에 양식만 요청해요. 11월 23일 다른 모집으로 적힌 별도 확약서는 사용하지 않고, 11월 18일 당수 모집으로 적힌 확약서를 연결했어요.

- 분류: 공식 자료의 양식·기준·시점 누락 / 영역: DOCUMENT / 항목 ID: `duplicate-form`
- 관련 서류: `duplicate`
- 근거: [공고문 12쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69617331#page=12&sha256=7d6c8da2fe97bf275a7bf2a04070e03c087c2314fe6983aba65c9fc1fc819c42) · 확인 2026-12-01
- 근거: [필수 제출서류 묶음](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69617327) · 확인 2026-12-01

공식 공고: [공고문 원문](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69617331)

### 2. 인천(남동구) 행복주택 자격완화 예비입주자

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `9a1ee6e4-2572-4ffe-9527-c063c366652b`
- 안내 상태: `AVAILABLE` / revision 8 / 확인 항목 2개
- [사이트 공고 상세](https://jibro.live/notices/9a1ee6e4-2572-4ffe-9527-c063c366652b)

**자녀에 따른 소득·자산 가산 범위 확인 필요**

본문20쪽은 입양자녀 소득·자산 상향 증빙을 요구하고31쪽은 태아·입양 가산의 입주 전 재확인을 안내하지만, 최신 PDF·HWPX에는 가산 대상 출생일·가산율·가산 후 한도표가 없어요. 기본 유형별 소득·자산과 태아 가구원 증빙은 확인됐어요. 자녀 가산을 이용하려는 경우의 적용 범위·한도만 LH에 확인해요.

- 분류: 공식 자료의 양식·기준·시점 누락 / 영역: CONDITION / 항목 ID: `child-uplift-scope`
- 관련 질문: `child-uplift`
- 관련 서류: `adoption`
- 근거: [공고문 20쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69446670#page=20&sha256=7be662946aa11ab8c2d9295431a3e2ac99dced180c6d668f5f740322ff85563a) · 확인 2026-12-01
- 근거: [공고문 31쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69446670#page=31&sha256=7be662946aa11ab8c2d9295431a3e2ac99dced180c6d668f5f740322ff85563a) · 확인 2026-12-01

**예비신혼 서약서의 혼인기간 문구 확인 필요**

최신 공고는 일반 혼인7년·완화10년을 구분하고 예비신혼은 입주 전 혼인을 증명하도록 해요. 그런데 현재 첨부 양식7은 총혼인7년 초과 시 무효라고 단정해요. 예비신혼의 기본 신청·세대구성 확인서는 필요하며, 재혼 등 혼인기간과 관련된 이 서약 문구의 적용 또는 수정 양식만 LH에 확인해요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `premarriage-form`
- 관련 서류: `premarried`
- 근거: [공고문 3쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69446670#page=3&sha256=7be662946aa11ab8c2d9295431a3e2ac99dced180c6d668f5f740322ff85563a) · 확인 2026-12-01
- 근거: [공고문 9쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69446670#page=9&sha256=7be662946aa11ab8c2d9295431a3e2ac99dced180c6d668f5f740322ff85563a) · 확인 2026-12-01
- 근거: [예비신혼 신청확인서 · 혼인관계 서약](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69446744) · 확인 2026-12-01

공식 공고: [공고문 원문](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69446670)

### 3. 충주연수2 영구임대 예비입주자

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `d29256ae-f5b2-4b04-a971-72b25f00ea6b`
- 안내 상태: `AVAILABLE` / revision 10 / 확인 항목 2개
- [사이트 공고 상세](https://jibro.live/notices/d29256ae-f5b2-4b04-a971-72b25f00ea6b)

**예비입주자 발표 연도 확인 필요**

공식 상세의 접수처 안내에는 2026.07.06, 같은 상세의 공급일정과 PDF/HWPX 10·13쪽에는 2027.07.06 10시 이후로 적혀 있습니다. 연도를 임의 선택하지 않으며 확인 전 발표일을 일정·캘린더·알림에 확정 등록하지 않습니다. 신청기간과 다른 준비는 계속 진행할 수 있습니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: SCHEDULE / 항목 ID: `CHUNGJU_RESULT_YEAR_CONFLICT`
- 근거: [LH 공식 상세 · 공급일정·접수처 안내](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020974&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026) · 확인 2026-11-08
- 근거: [공식 모집공고문 10쪽·13쪽](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69162258) · 확인 2026-11-08

**계속거주 점수를 매기는 지역**

11월 4일 기준 충주시 거주가 신청 조건입니다. 계속 거주한 기간은 1년 미만 22점부터 15년 이상 30점이고, 주민등록이 말소된 적이 있으면 재등록한 때부터 셉니다. LH와 관리소 배점표 모두 지역명이 ‘000’입니다. 배점에 쓰는 기간이 충주시 전체의 연속 거주기간인지만 거주지 행정복지센터에 확인하세요.

- 분류: 공식 자료의 양식·기준·시점 누락 / 영역: CONDITION / 항목 ID: `CHUNGJU_RESIDENCE_SCORE_REGION_MISSING`
- 관련 질문: `cj-residence-score-region`
- 관련 서류: `cj-score-residence-proof`
- 근거: [공식 모집공고문 2쪽·9쪽·11~12쪽](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69162258) · 확인 2026-11-17
- 근거: [충주시 · 연수주공2단지 거주기간 배점 안내](https://www.chungju.go.kr/welfare/sub.do?key=2098) · 확인 2026-11-17
- 근거: [충주연수2 관리소 · 11월 4일 모집 및 배점표](https://www.kohom.or.kr/web/mainComm/HM001002002.do?mode=view&p_idx=16071) · 확인 2026-11-17
- 근거: [별지1 공급신청서 · 최종 전입일 기재란](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69162258#page=26) · 확인 2026-11-17

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020974&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 4. 태백장성 국민임대 예비입주자 자격완화

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `c492f779-58e0-40b9-bac4-66830c698ff5`
- 안내 상태: `AVAILABLE` / revision 12 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/c492f779-58e0-40b9-bac4-66830c698ff5)

**대리신청 때 사용할 위임장 확인**

본인서명으로 위임하려면 신청자가 본인서명사실확인서와 같은 서명을 위임장에 하고, 수임인란에 대리인 이름을 적으세요. 신청자와 대리인의 신분증도 준비하세요. 첨부 위임장은 배우자 이외 신청용이고 인감란만 있습니다. 본문은 대리발급 인감증명서도 허용하지만 양식은 본인발급분을 요구합니다. 접수처에 확인할 점은 배우자가 대신 갈 때 필요한 서류, 대리발급 인감증명서 접수 여부, 서명을 쓸 때 인감란을 대신할 칸이나 별도 서식입니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `proxy_form_method`
- 관련 서류: `proxy_papers`
- 근거: [공고문 12쪽(PDF 6쪽) · 현장 대리신청 구비서류](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=68561929#page=6) · 확인 2026-11-17
- 근거: [현재 공식 첨부 ZIP · 위임장.hwp](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=68552636) · 확인 2026-11-17
- 근거: [공고문 부록 33쪽(PDF 17쪽) · 위임장 본인발급분·배우자 이외 문구](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=68561929#page=17) · 확인 2026-11-17

공식 공고: [LH 공식 모집공고 · 본문과 전체 첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020730&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 5. 삼척시·정선군 국민임대 예비입주자

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `65d673cf-5528-43fb-9f4e-82ca5357879b`
- 안내 상태: `AVAILABLE` / revision 11 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/65d673cf-5528-43fb-9f4e-82ca5357879b)

**삼척원조 최초 접수시각 표기 차이**

6/24 삼척원조 첫날은 14:00~15:00가 공통입니다. 1쪽은 14:00 시작, 5쪽은 13:30 시작으로 적혀 있어 13:30~14:00 접수순번만 확인이 필요합니다. 6/25 이후 평일은 10:00~12:00, 13:00~15:00입니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: SCHEDULE / 항목 ID: `first-day-time`
- 근거: [공고문 1쪽 · 최초 접수 14:00](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=67181881#page=1) · 확인 2026-11-17
- 근거: [공고문 5쪽 · 모집 일정 13:30](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=67181881#page=5) · 확인 2026-11-17
- 근거: [마이홈 · 삼척원조 최초 접수일](https://www.myhome.go.kr/hws/portal/sch/selectRsdtRcritNtcDetailView.do?pblancId=20460) · 확인 2026-11-17

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020090&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 6. [정정]남원노암단지 영구임대 자격완화 예비입주자

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `de920f26-fdcc-4beb-b26b-6a18d4f54f46`
- 안내 상태: `AVAILABLE` / revision 9 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/de920f26-fdcc-4beb-b26b-6a18d4f54f46)

**재계약 때 소득 150% 초과 1·2회의 할증**

이번 최초 입주 때는 소득·총자산을 보지 않고 자동차는 심사합니다. 재계약 때 소득 150%를 넘은 1·2회에 대해 본문 13쪽은 할증, 별지7과 남원시 신청서 양식은 할증 없음으로 적고 있습니다. 이 경우 실제 보증금·월세가 오르는지만 남원노암관리소(063-625-1939)에 확인하세요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `renewal-surcharge`
- 관련 질문: `renewal`
- 관련 서류: `relaxation-pledge`
- 근거: [정정 공고문 인쇄 13쪽 · 재계약 할증 설명](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69191063#page=7) · 확인 2026-11-17
- 근거: [정정 공고문 인쇄 36쪽 · 별지7 재계약 요건](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69191063#page=18) · 확인 2026-11-17
- 근거: [HWPX · 본문·별지7](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69191062) · 확인 2026-11-17
- 근거: [남원시 수정 변경 공고 · 별도 신청서 양식(별지7)](https://www.namwon.go.kr/board/post/download.do?boardUid=ff8080818ea1fec5018ea24137680031&postUid=9be51b0e9f7d088301a07a98b22857cb&atchFileUid=9be51b0e9f7d088301a07a98b24957ce) · 확인 2026-11-17
- 근거: [남원시 수정 변경 공고 · 모집공고문](https://www.namwon.go.kr/board/post/download.do?boardUid=ff8080818ea1fec5018ea24137680031&postUid=9be51b0e9f7d088301a07a98b22857cb&atchFileUid=9be51b0e9f7d088301a07a98b23957cd) · 확인 2026-11-17
- 근거: [남원노암관리소 · 9월 7일 영구임대 모집](https://www.kohom.or.kr/web/mainComm/HM001002002.do?mode=view&p_idx=15955) · 확인 2026-11-17

공식 공고: [LH 정정 공고 · 본문·첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020988&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 7. [정정]동해유성,태백철암장미 자격완화 예비입주자

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `db9f1ec3-d6aa-4453-8436-7d9cc0855a89`
- 안내 상태: `AVAILABLE` / revision 10 / 확인 항목 2개
- [사이트 공고 상세](https://jibro.live/notices/db9f1ec3-d6aa-4453-8436-7d9cc0855a89)

**공고 후 신청 전에 집을 사거나 판 경우**

신청일을 기준으로 자격을 보고 입주 때까지 유지하는 것이 본문의 기준입니다. 동해유성·태백철암장미는 공고에서 정한 주택 1호까지 무주택 예외를 적용합니다. 유의사항은 공고일부터 무주택을 요구합니다. 2월 2일 공고 후 신청 전에 집을 사거나 판 경우, 그 이력을 어느 날부터 보는지 LH에 확인하세요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `dh-history-conflict`
- 관련 질문: `dh-history`
- 근거: [공고문 2쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65499745#page=1) · 확인 2026-11-17
- 근거: [공고문 4쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65499745#page=2) · 확인 2026-11-17
- 근거: [공고문 14쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65499745#page=7) · 확인 2026-11-17
- 근거: [공고문 16쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65499745#page=8) · 확인 2026-11-17
- 근거: [LH 첨부 양식 6 · 완화 입주자 각서(재계약 기준)](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65499775) · 확인 2026-11-17

**대리신청 때 사용할 위임장 확인**

본인서명으로 위임하려면 신청자가 본인서명사실확인서와 같은 서명을 위임장에 하고, 수임인란에 대리인 이름을 적으세요. 신청자와 대리인의 신분증도 준비하세요. 첨부 위임장은 배우자 이외 신청용이고 인감란만 있습니다. 본문은 배우자도 대리인에 포함합니다. 접수처에 확인할 점은 배우자가 대신 갈 때도 이 양식을 내는지, 서명을 쓸 때 인감란을 대신할 칸이나 별도 서식입니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `dh-proxy-form-conflict`
- 관련 서류: `dh-proxy-form`
- 근거: [공고문 12쪽(PDF 6쪽) · 현장 대리신청 구비서류](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65499745#page=6) · 확인 2026-11-17
- 근거: [현재 공식 첨부 ZIP · 위임장.hwp](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65499775) · 확인 2026-11-17

공식 공고: [LH 공식 모집공고 · 현재 공고상태·본문 및 첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300019312&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 8. 태백궁전 국민임대 자격완화 예비입주자

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `e15cb019-012f-4edb-9bcd-c760885c49bf`
- 안내 상태: `AVAILABLE` / revision 10 / 확인 항목 3개
- [사이트 공고 상세](https://jibro.live/notices/e15cb019-012f-4edb-9bcd-c760885c49bf)

**공고 후 신청 전에 집을 사거나 판 경우**

신청일을 기준으로 자격을 보고 입주 때까지 유지하는 것이 본문의 기준입니다. 유의사항은 공고일부터 무주택을 요구합니다. 2월 2일 공고 후 신청 전에 집을 사거나 판 경우, 그 이력을 어느 날부터 보는지 LH에 확인하세요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `tg-history-conflict`
- 관련 질문: `tg-history`
- 근거: [공고문 2쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65464835#page=2) · 확인 2026-11-17
- 근거: [공고문 4쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65464835#page=4) · 확인 2026-11-17
- 근거: [공고문 14쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65464835#page=14) · 확인 2026-11-17
- 근거: [공고문 16쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65464835#page=16) · 확인 2026-11-17
- 근거: [LH 첨부 양식 6 · 완화 입주자 각서(재계약 기준)](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65465001) · 확인 2026-11-17

**대리신청 때 사용할 위임장 확인**

본인서명으로 위임하려면 신청자가 본인서명사실확인서와 같은 서명을 위임장에 하고, 수임인란에 대리인 이름을 적으세요. 신청자와 대리인의 신분증도 준비하세요. 첨부 위임장은 배우자 이외 신청용이고 인감란만 있습니다. 본문은 배우자도 대리인에 포함합니다. 접수처에 확인할 점은 배우자가 대신 갈 때도 이 양식을 내는지, 서명을 쓸 때 인감란을 대신할 칸이나 별도 서식입니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `tg-proxy-form-conflict`
- 관련 서류: `tg-proxy-form`
- 근거: [공고문 12쪽(PDF 12쪽) · 현장 대리신청 구비서류](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65464835#page=12) · 확인 2026-11-17
- 근거: [현재 공식 첨부 ZIP · 위임장.hwp](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65465001) · 확인 2026-11-17

**150% 표를 넘을 때 추가 가산 여부**

완화 소득표는 세대의 세전 월평균소득 기준으로 1인 5,397,246원 이하, 2인 8,215,505원 이하입니다. 다른 가구원 수는 6쪽 표를 보세요. 표를 넘는 경우에만 1·2인 가구 또는 출산자녀 가산을 150%에 더 적용하는지 LH에 확인하세요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `tg-income-addition-conflict`
- 관련 질문: `tg-income-addition`
- 근거: [공고문 1쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65464835#page=1) · 확인 2026-11-17
- 근거: [공고문 6쪽 · 상호 대조](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65464835#page=6) · 확인 2026-11-17

공식 공고: [LH 공식 모집공고 · 현재 공고상태·본문 및 첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300019307&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 9. 삼척도계·정선신동 국민임대 예비입주자 자격완화

- 상태: 접수 중 / 준비 안내 제공 · 일부 확인 필요
- ID: `67ba01ef-0fb8-4ac0-b855-adc061b1f8ee`
- 안내 상태: `AVAILABLE` / revision 10 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/67ba01ef-0fb8-4ac0-b855-adc061b1f8ee)

**대리신청 때 사용할 위임장 확인**

본인서명으로 위임하려면 신청자가 본인서명사실확인서와 같은 서명을 위임장에 하고, 수임인란에 대리인 이름을 적으세요. 신청자와 대리인의 신분증도 준비하세요. 첨부 위임장은 배우자 이외 신청용이고 인감란만 있습니다. 본문은 대리발급 인감증명서도 허용하지만 양식은 본인발급분을 요구합니다. 접수처에 확인할 점은 배우자가 대신 갈 때 필요한 서류, 대리발급 인감증명서 접수 여부, 서명을 쓸 때 인감란을 대신할 칸이나 별도 서식입니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `proxy_form_method`
- 관련 서류: `proxy_papers`
- 근거: [공고문 13쪽(PDF 7쪽) · 현장 대리신청 구비서류](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=68195754#page=7) · 확인 2026-11-17
- 근거: [현재 공식 첨부 ZIP · 위임장.hwp](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=68195774) · 확인 2026-11-17

공식 공고: [LH 공식 모집공고 · 본문과 전체 첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020581&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 10. 인천논현 LH16단지 (인천논현4 1블록) 창업지원주택 [인정업종 확대, 선착순동호지정, 선계약후검증](입주자모집공고일 : 2026.11.19.)

- 상태: 접수 예정 / 준비 안내 제공 · 일부 확인 필요
- ID: `7e24ebde-e0a4-4fe8-8ad1-ff267d1cee98`
- 안내 상태: `AVAILABLE` / revision 5 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/7e24ebde-e0a4-4fe8-8ad1-ff267d1cee98)

**예비창업자 주업종코드확인서 제출 시점 확인**

추천 신청서 양식은 예비창업자의 기업 현황·업종코드 공란을 허용하고 공고는 사업자등록증을 12월 30일까지 유예해요. 하지만 주업종코드확인서는 창업인 전원 제출로만 적혀 있어 예비창업자의 정확한 제출 시점은 LH 확인이 필요해요. 사업계획서와 사업자등록증 기한·다른 서류는 확인됐어요.

- 분류: 공식 자료의 양식·기준·시점 누락 / 영역: DOCUMENT / 항목 ID: `prebusiness-code-date`
- 관련 질문: `prebusiness`
- 관련 서류: `business-code`
- 근거: [공고문 8쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69503290#page=8&sha256=a0a66ae90dfd4d3b1defb52fb17f2ff692f9fd21c3c1727272b537e5eb28dc25) · 확인 2026-12-01
- 근거: [입주 추천 신청서 · 예비창업인 작성 안내](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69503838) · 확인 2026-12-01

공식 공고: [공고문 원문](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69503290)

### 11. 대구금호5 국민임대 자격완화 동호지정

- 상태: 접수 예정 / 준비 안내 제공 · 일부 확인 필요
- ID: `cbc84bbe-ade4-4d31-892d-913cf335af3e`
- 안내 상태: `AVAILABLE` / revision 5 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/cbc84bbe-ade4-4d31-892d-913cf335af3e)

**태아·입양 증빙 제출 대상 확인 필요**

이번 공고는 소득·총자산 기준을 배제하지만 제출서류표는 소득 가구원수·소득자산 가산 목적의 임신·입양 증빙을 남겨 두었어요. 자동차 출생가산도 별도로 제시되지 않아 이 목적의 증빙 제출 필요 여부만 LH에 확인해야 해요. 다른 공통·해당 서류와 일정은 확인됐어요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `child-document-scope`
- 관련 질문: `child-proof`
- 관련 서류: `pregnancy`, `adoption`
- 근거: [공고문 6쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69473645#page=6&sha256=37d131962b59ba79f0a5a7411e746841171bf8a471094b1ae7d70ba97983f3ed) · 확인 2026-12-01
- 근거: [공고문 11쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69473645#page=11&sha256=37d131962b59ba79f0a5a7411e746841171bf8a471094b1ae7d70ba97983f3ed) · 확인 2026-12-01

공식 공고: [공고문 원문](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69473645)

### 12. [선계약후검증]이천갈산3 국민임대 추가 모집

- 상태: 접수 예정 / 준비 안내 제공 · 일부 확인 필요
- ID: `987a184e-505d-4a94-9487-b8bd8e0a1c56`
- 안내 상태: `AVAILABLE` / revision 5 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/987a184e-505d-4a94-9487-b8bd8e0a1c56)

**서류·당첨자 선정 단계의 추첨 적용 범위 확인**

공고 2쪽은 경쟁 시 서류 대상자와 당첨자를 추첨한다고 안내해요. 8~12쪽은 순위→배점→추첨과 순위·배점에 따른 서류 대상자 선정을 안내해요. 어느 단계에 단순 추첨 또는 동점자 추첨이 적용되는지 LH 확인이 필요해요. 거주지·청약 순위와 소득·자산·서류·접수 일정은 확인해 안내해요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `selection-stage`
- 관련 질문: `selection`
- 근거: [공고문 2쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69567782#page=2&sha256=589ddba1119f063707e9090955522a112e309d58b7c71dd2c0dd61efcbe5c66f) · 확인 2026-12-01
- 근거: [공고문 9쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69567782#page=9&sha256=589ddba1119f063707e9090955522a112e309d58b7c71dd2c0dd61efcbe5c66f) · 확인 2026-12-01
- 근거: [공고문 12쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69567782#page=12&sha256=589ddba1119f063707e9090955522a112e309d58b7c71dd2c0dd61efcbe5c66f) · 확인 2026-12-01

공식 공고: [공고문 원문](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69567782)

### 13. 옹진백령 영구임대(마을정비형) 예비입주자

- 상태: 접수 예정 / 준비 안내 제공 · 일부 확인 필요
- ID: `33e9f845-e2c2-4f31-b981-9e9c5f537e05`
- 안내 상태: `AVAILABLE` / revision 4 / 확인 항목 2개
- [사이트 공고 상세](https://jibro.live/notices/33e9f845-e2c2-4f31-b981-9e9c5f537e05)

**자녀1명 자동차 한도 일부 확인 필요**

소득70% 적용 유형(보훈·북한이탈·1순위 장애인·시설 퇴소자), 3인 이상 가구, 출생 가산 자녀1명 조합만 해당해요. 공식 PDF·HWPX 5쪽 조합 표는 54,510,000원이나 다른 1자녀 행·예시는 49,960,000원으로 서로 달라요. 차량이 두 값 사이면 접수기관에 적용값을 확인해야 해요. 다른 조합 및 총자산 270,000,000원은 확인돼요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `car-child-one-conflict`
- 관련 질문: `car-child-conflict`
- 근거: [공고문 5쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69386326#page=5) · 확인 2026-12-01

**신청서 전입일 칸 표기 확인 필요**

마을정비형 공식 별표1 및 본문 PDF27쪽은 단지명이 옹진백령인데 전입일 칸이 정선군으로 적혀 있어요. 본문2·9쪽의 신청 지역과 거주 가점은 옹진군으로 확인돼요. 자격 자체는 확인됐지만 제출할 양식의 해당 칸 작성 방법·대체 양식은 백령면사무소에 확인해요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `application-form-residence-label`
- 관련 서류: `supply`
- 근거: [공고문 27쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69386326#page=27) · 확인 2026-12-01
- 근거: [별표1영구임대주택공급신청서(마을정비형).hwpx](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69386318) · 확인 2026-12-01

공식 공고: [공식 상세 본문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021055&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 14. 옹진백령 영구임대(공공실버) 예비입주자

- 상태: 접수 예정 / 준비 안내 제공 · 일부 확인 필요
- ID: `4e1d6d79-21c7-43b4-b119-5826332c02ef`
- 안내 상태: `AVAILABLE` / revision 4 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/4e1d6d79-21c7-43b4-b119-5826332c02ef)

**자녀1명 자동차 한도 일부 확인 필요**

소득70% 적용 유형(보훈·북한이탈·1순위 장애인·시설 퇴소자), 3인 이상 가구, 출생 가산 자녀1명 조합만 해당해요. 공식 PDF·HWPX 5쪽 조합 표는 54,510,000원이나 다른 1자녀 행·예시는 49,960,000원으로 서로 달라요. 차량이 두 값 사이면 접수기관에 적용값을 확인해야 해요. 다른 조합 및 총자산 270,000,000원은 확인돼요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `car-child-one-conflict`
- 관련 질문: `car-child-conflict`
- 근거: [공고문 5쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69386179#page=5) · 확인 2026-12-01

공식 공고: [공식 상세 본문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021054&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 15. [정정]대전 유성구(유성타워)·대덕구(주은반석) 국민임대(매입형)주택 자격완화 예비입주자

- 상태: 접수 예정 / 준비 안내 제공 · 일부 확인 필요
- ID: `8d2a925c-f8f4-4267-8cdc-ee217264b625`
- 안내 상태: `AVAILABLE` / revision 3 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/8d2a925c-f8f4-4267-8cdc-ee217264b625)

**거주기간 초본의 지역 표기 확인**

배점표는 대전광역시 계속거주기간을 평가하지만 초본 제출 대상에 공주시라고 적혀 있어요. 주소·세대주 변경자와 예비신혼 대표의 초본 제출은 확인됐어요. 대전 거주기간을 등본으로 확인할 수 없을 때 초본 제출 여부는 접수처에 확인해요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `residence-history-city`
- 관련 서류: `s1-file-54-8-0`
- 근거: [공고문 8쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69487722#page=8&sha256=246c9e046f42d701a9ac6759f7f68d50b38fd9e01edb9b41f7805b8b56136b93) · 확인 2026-12-01
- 근거: [공고문 16쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69487722#page=16&sha256=246c9e046f42d701a9ac6759f7f68d50b38fd9e01edb9b41f7805b8b56136b93) · 확인 2026-12-01

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021111&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 16. 영월주천 고령자복지주택 예비입주자

- 상태: 접수 예정 / 준비 안내 제공 · 일부 확인 필요
- ID: `fa6398ed-6af7-40b9-895f-6d24f326768c`
- 안내 상태: `AVAILABLE` / revision 4 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/fa6398ed-6af7-40b9-895f-6d24f326768c)

**출생일 경계 하루 확인 필요**

공고일은 2026.11.26이고 만65세 이상을 요구하지만 3쪽은 1961.11.27(포함) 이전 출생이라고 적고 있어 1961.11.27 출생자에 한해 적용 여부가 엇갈려요. 다른 생일 구간은 이 충돌과 무관해요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `age-boundary-date`
- 관련 질문: `age-boundary`
- 근거: [공고문 3쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69549848#page=3) · 확인 2026-12-01

공식 공고: [공식 상세 본문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021133&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 17. [부산] 2차 일반 매입임대

- 상태: 접수 종료 후 28일 이내 / 준비 안내 제공 · 일부 확인 필요
- ID: `836418b5-3936-4505-bea3-c23180f29e94`
- 안내 상태: `AVAILABLE` / revision 8 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/836418b5-3936-4505-bea3-c23180f29e94)

**공급지역 밖에 주소를 둔 신청자의 거주 요건**

공고일(10월 29일)에 공급지역 밖에 주민등록을 둔 신청자만 해당해요. 첨부 공고문 5쪽은 지역 밖에서도 신청할 수 있다고 하지만 LH 상세는 해당 지역 주민등록을 요구해요. 11월 16일 마감 공지에서도 이 차이를 설명하지 않아 부산동부권주거복지지사 확인이 필요해요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `residence-source-conflict`
- 관련 질문: `residence`
- 근거: [LH 공식 모집공고 · 본문 및 첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020972&ccrCnntSysDsCd=03&uppAisTpCd=13&aisTpCd=26&mi=1026) · 확인 2026-11-18
- 근거: [첨부PDF5쪽 · 거주지 무관 신청](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69155150#page=5) · 확인 2026-11-18
- 근거: [동일HWPX · 입주자 선정순위](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69155149) · 확인 2026-11-18

공식 공고: [LH 공식 모집공고 · 본문 및 첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020972&ccrCnntSysDsCd=03&uppAisTpCd=13&aisTpCd=26&mi=1026)

### 18. [정정] 광주하남1 영구임대 그린리모델링 예비입주자

- 상태: 접수 종료 후 28일 이내 / 준비 안내 제공 · 일부 확인 필요
- ID: `9d43c8c3-370f-49ce-b0b9-c3e402a8627f`
- 안내 상태: `AVAILABLE` / revision 9 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/9d43c8c3-370f-49ce-b0b9-c3e402a8627f)

**대학생용 나이 배점의29·39·49세 경계**

공식PDF9쪽 대학생용26A 표는26~29세 미만,30~39세 미만,40~49세 미만으로 표시하여29·39·49세의 적용 구간이 명확하지 않다. 범위를 임의로 이상/이하로 바꾸지 않고 해당 경계만 기관 확인 필요로 분리한다.

- 분류: 표의 경계 범위 미정의 / 영역: CONDITION / 항목 ID: `gwangju-hanam-green-student-age-boundary`
- 관련 질문: `student-age-points`
- 근거: [공고문 9쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69173002#page=9) · 확인 2026-11-21

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020979&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 19. 수원시 영구임대 예비입주자

- 상태: 접수 종료 후 28일 이내 / 준비 안내 제공 · 일부 확인 필요
- ID: `07b2fef1-44c1-45ab-a8d9-2e408f2e073c`
- 안내 상태: `AVAILABLE` / revision 13 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/07b2fef1-44c1-45ab-a8d9-2e408f2e073c)

**방문 접수 시간 확인 필요**

우만2동에서 11/23~25 점심 무렵 방문할 때만 확인해 주세요. LH 공고문은 12:00~13:00, 우만2동 공지는 13:00~14:00를 제외합니다. 첫날 09:00 시작과 마지막 날 18:00 마감은 주택관리공단에서 확인했습니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: SCHEDULE / 항목 ID: `visit-office-hours-uman2`
- 근거: [LH 모집공고문 10쪽 · 방문 접수](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69382093#page=10) · 확인 2026-11-17
- 근거: [팔달구 우만2동 · 수원우만3 방문 접수 안내](https://paldal.suwon.go.kr/bbsplus/view.asp?bd_gubn=18&code=tbl_bbs_sub200510&menuid=sub200510&no=MjIzOTUg&page=1) · 확인 2026-11-17
- 근거: [주택관리공단 수원우만3 · 신청접수일 및 첨부 공고문 10쪽](https://www.kohom.or.kr/web/mainComm/HM001002002.do?mode=view&p_idx=16087) · 확인 2026-11-17

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021050&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 20. 익산한스빌 국민임대 예비입주자 자격완화

- 상태: 접수 종료 후 28일 이내 / 준비 안내 제공 · 일부 확인 필요
- ID: `01c79a68-cc52-4c44-bec7-c142130c57af`
- 안내 상태: `AVAILABLE` / revision 13 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/01c79a68-cc52-4c44-bec7-c142130c57af)

**11월 모집에 서명할 확약서와 재계약 특약**

11월 4일 모집의 LH·관리소 첨부파일은 같습니다. 제출 대상인 완화 확인서는 32쪽에 있고, 10월 공고의 확약서와 문구·날짜가 그대로 같습니다. 서식에 적힌 10월 8일을 직접 고치지 말고, 11월 모집용으로 서명할 서식과 2쪽 재계약 기준이 32쪽 특약에 어떻게 적용되는지 관리소에 확인하세요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: DOCUMENT / 항목 ID: `IKSAN_WAIVER_FORM_NOTICE_DATE`
- 관련 서류: `nr-doc-waiver`
- 근거: [LH 모집공고 PDF 1쪽](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69296595#page=1) · 확인 2026-11-17
- 근거: [LH 모집공고 PDF 32쪽](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69296595#page=32) · 확인 2026-11-17
- 근거: [11월 공고 2쪽 · 재계약 처리 기준](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69296595#page=2) · 확인 2026-11-17
- 근거: [익산한스빌 관리소 · 11월 모집 첨부 서식](https://www.kohom.or.kr/web/mainComm/HM001002002.do?mode=view&p_idx=16073) · 확인 2026-11-17
- 근거: [익산한스빌 관리소 · 비교한 10월 모집 서식](https://www.kohom.or.kr/web/mainComm/HM001002002.do?mode=view&p_idx=16029) · 확인 2026-11-17

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021017&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 21. 원주명륜2 영구임대 예비입주자

- 상태: 접수 종료 후 28일 이내 / 준비 안내 제공 · 일부 확인 필요
- ID: `787ae41c-78bc-4d0f-8385-b90ed054e7a8`
- 안내 상태: `AVAILABLE` / revision 10 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/787ae41c-78bc-4d0f-8385-b90ed054e7a8)

**방문 접수 시간 확인 필요**

11/25~27 매일 09:00~10:00와 17:00~18:00 접수 여부는 주소지 행정복지센터에 확인해 주세요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: SCHEDULE / 항목 ID: `visit-office-hours-wonju`
- 근거: [LH 모집공고문 11쪽 · 방문 접수](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69382729#page=11) · 확인 2026-11-17
- 근거: [원주시청 · LH 강원지역본부 모집 안내](https://www.wonju.go.kr/www/selectBbsNttView.do?bbsNo=144&key=220&nttNo=495725) · 확인 2026-11-17
- 근거: [무실동 공지 · 첨부 모집공고문](https://www.wonju.go.kr/www/selectBbsNttView.do?bbsNo=1119&key=5251&nttNo=495648) · 확인 2026-11-17

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021051&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 22. 원주시 영구임대 예비입주자

- 상태: 접수 종료 후 28일 이내 / 준비 안내 제공 · 일부 확인 필요
- ID: `27c472ab-be04-411f-af47-31bdb7f082c3`
- 안내 상태: `AVAILABLE` / revision 13 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/27c472ab-be04-411f-af47-31bdb7f082c3)

**방문 접수 시간 확인 필요**

11/25~27 매일 09:00~10:00와 17:00~18:00 접수 여부는 주소지 행정복지센터에 확인해 주세요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: SCHEDULE / 항목 ID: `visit-office-hours-wonju`
- 근거: [LH 모집공고문 11쪽 · 방문 접수](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69288832#page=11) · 확인 2026-11-17
- 근거: [원주시청 · LH 강원지역본부 모집 안내](https://www.wonju.go.kr/www/selectBbsNttView.do?bbsNo=144&key=220&nttNo=495725) · 확인 2026-11-17
- 근거: [무실동 공지 · 첨부 모집공고문](https://www.wonju.go.kr/www/selectBbsNttView.do?bbsNo=1119&key=5251&nttNo=495648) · 확인 2026-11-17

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021011&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 23. [정정]증평군 송산5단지 국민임대 자격완화 예비입주자

- 상태: 접수 종료 후 28일 이내 / 준비 안내 제공 · 일부 확인 필요
- ID: `cd7a9252-620c-468f-9874-7dcbd8b6bbbb`
- 안내 상태: `AVAILABLE` / revision 13 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/cd7a9252-620c-468f-9874-7dcbd8b6bbbb)

**전체 모집 인원 합계 확인 필요**

PDF·HWPX 4쪽 표 머리글에는 780명으로 적혀 있지만 형별 행은 일반 29·37·46㎡ 각50명, 주거약자용 29·46㎡ 각30명으로 합하면210명이에요. LH 공식 상세 공급정보도 각 행과 같아요. 형별 모집 인원은 안내하되 전체 합계의 잘못된 표기는 기관 확인이 필요해요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `recruitment-total-header`
- 관련 질문: `recruitment-total`
- 근거: [공고문 4쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69473620#page=4&sha256=d7867deb9d6f25feb859f07cec452cda7a2fa9bede0cf5cb56e8ba2102f5c5d9) · 확인 2026-12-01
- 근거: [공식 상세 본문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021106&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026) · 확인 2026-12-01

공식 공고: [공식 상세 본문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021106&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 24. 군산시 국민임대 입주자 선착순 (경암부향 등 7개 단지)

- 상태: 일정 확인 필요 / 준비 안내 제공 · 일부 확인 필요
- ID: `551e2f60-fae9-4c3e-a282-76ad12ecfc72`
- 안내 상태: `AVAILABLE` / revision 7 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/551e2f60-fae9-4c3e-a282-76ad12ecfc72)

**보유주택 취득시점별 갱신 기준 확인**

공고 PDF 3쪽 및 확약서27쪽은 공고 전 취득 주택에 한해 1회 갱신을 허용하지만 6쪽은 최초 계약 전 취득 주택으로 기재합니다. 공고일부터 최초 계약 사이 취득한 주택의 갱신 가능 여부만 기관 확인이 필요합니다. 현재 신청의 지역·소형저가 완화 기준과 자동차·서류·상시접수는 확인된 안내를 제공합니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `renewal_acquisition_date`
- 관련 질문: `renewal`
- 근거: [공고 PDF 3쪽 · 갱신 기준](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=67837147#page=3) · 확인 2026-11-09
- 근거: [공고 PDF 6쪽 · 보유주택 완화 표](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=67837147#page=6) · 확인 2026-11-09
- 근거: [공고 PDF 27쪽 · 완화 확약서](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=67837147#page=27) · 확인 2026-11-09

공식 공고: [LH 공식 모집공고 · 본문과 전체 첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020453&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=07&mi=1026)

### 25. 김제검산1단지 영구임대 예비입주자(상시모집)

- 상태: 일정 확인 필요 / 준비 안내 제공 · 일부 확인 필요
- ID: `a99442a4-f4aa-4d9b-acfe-7e8c88b27cb4`
- 안내 상태: `AVAILABLE` / revision 9 / 확인 항목 4개
- [사이트 공고 상세](https://jibro.live/notices/a99442a4-f4aa-4d9b-acfe-7e8c88b27cb4)

**자격 판단 기준일 확인 필요**

1쪽은 2025.12.1. 공고일, 2쪽은 신청일 현재를 자격 판단 기준으로 적고 있어 기관 확인이 필요합니다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `reference-conflict`
- 관련 질문: `reference`
- 근거: [공고문 1쪽 · 자격 판단 기준일 확인 필요](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65965106#page=1) · 확인 2026-11-12
- 근거: [공고문 2쪽 · 자격 판단 기준일 확인 필요](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65965106#page=2) · 확인 2026-11-12

**거주기간 배점 적용 지역 확인 필요**

9쪽 배점표에 거주 지역명이 000으로 남아 있고 지자체 자체기준 확인이라고 기재되어 있습니다.

- 분류: 공식 자료의 양식·기준·시점 누락 / 영역: CONDITION / 항목 ID: `rank-place`
- 관련 질문: `rank`
- 근거: [공고문 9쪽 · 거주기간 배점 적용 지역 확인 필요](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65965106#page=9) · 확인 2026-11-12

**상시모집 시작 연도·현재 접수 여부 확인**

원공고는 거주지 주민센터에서 평일 09:30~17:30(12:00~13:00 제외), 모집 완료 시까지 접수한다고 안내합니다. 시작일은 LH 안내에 2025년 1월 1일, 마이홈 접수표에 2026년 1월 1일로 적혀 있습니다. 11월 13일에 마감한 건 관리사무소에서 받은 별도 자격완화 모집입니다. 상시모집의 정확한 시작일과 현재 접수 여부는 김제검산관리소(063-547-0719)에 확인하세요.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: SCHEDULE / 항목 ID: `open-period`
- 근거: [LH 공고문 10쪽 · 현장 접수 및 마감 조건](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65965106#page=10) · 확인 2026-11-16
- 근거: [마이홈 · 현장접수 일정과 신청기간 안내](https://www.myhome.go.kr/hws/portal/sch/selectRsdtRcritNtcDetailView.do?pblancId=19677) · 확인 2026-11-16
- 근거: [LH 상세 · 접수기간과 기타사항](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300019412&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026) · 확인 2026-11-16
- 근거: [김제시 황산면 · 별도 자격완화 모집 일정](https://www.gimje.go.kr/board/view.gimje?menuCd=DOM_000000104002000000&boardId=BBS_0000027&dataSid=375018) · 확인 2026-11-16
- 근거: [김제검산관리소 · 자격완화 모집 접수처와 마감일](https://www.kohom.or.kr/web/mainComm/HM001002002.do?mode=view&p_idx=16059) · 확인 2026-11-16

**자녀1명 자동차 가산 표·예문 금액 차이**

최신 재다운로드한 공식 첨부의4~5쪽 표는50,200,000원,5쪽 예문은41,830,000원. 해당 가산 적용액은 기관 확인이 필요하며 기본·2명 이상 자산표와 분리한다.

- 분류: 공식 자료 간 내용·범위 차이 / 영역: CONDITION / 항목 ID: `kimje-child-car-example-conflict`
- 관련 질문: `child-car-conflict`
- 근거: [공고문 5쪽 보기](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65965106#page=5) · 확인 2026-11-21

공식 공고: [LH 공식 공고 원문](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300019412&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)

### 26. 전주시(전주평화1,전주평화4) 영구임대 예비입주자

- 상태: 일정 확인 필요 / 준비 안내 제공 · 일부 확인 필요
- ID: `d5c5d9eb-059d-4680-a6c3-91aa3951a8e3`
- 안내 상태: `AVAILABLE` / revision 8 / 확인 항목 1개
- [사이트 공고 상세](https://jibro.live/notices/d5c5d9eb-059d-4680-a6c3-91aa3951a8e3)

**현재 적용 소득·자산 금액 확인**

공고1쪽은 상시모집 중 소득·자산 기준이 변경되면 변경된 기준으로 검증한다고 명시합니다. 첨부5~6쪽·28쪽은 종전 소득표와 총자산2억3,700만원·자동차4,563만원을 표기하고 있어 현재 적용 금액·시행일을 확정할 동일 모집의 후속 근거가 필요합니다. 다른 모집 공고의2026 금액은 이 공고에 임의 적용하지 않습니다. 전주시 거주지 관할 행정복지센터 또는 LH에 적용기준을 확인하세요. 신분별 자격·가구범위·준비 서류에는 확인된 원문을 제공합니다.

- 분류: 공식 자료의 양식·기준·시점 누락 / 영역: CONDITION / 항목 ID: `jeonju-current-monetary-standard`
- 관련 질문: `jeonju-permanent-income`, `jeonju-permanent-assets`
- 근거: [공고문 1쪽 · 상시모집 변경기준 적용](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65558441#page=1) · 확인 2026-11-09
- 근거: [공고문 5쪽 · 소득·자산 기준](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65558441#page=5) · 확인 2026-11-09
- 근거: [공고문 6쪽 · 2024년도 소득표](https://apply.lh.or.kr/lhapply/lhFile.do?fileid=65558441#page=6) · 확인 2026-11-09

공식 공고: [LH 공식 공고 · 본문과 전체 첨부 대조](https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300019241&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026)
