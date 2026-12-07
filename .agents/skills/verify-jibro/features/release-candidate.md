# 릴리스 후보에서 공고를 찾아 준비 재개하기

## 확인 경로

1. 검증용 계정 B로 가구원 수 4를 저장하고 내 준비 목록으로 간다.
2. 주 메뉴에서 공고를 연다. 존재하지 않는 제목을 검색해 실제 목록 API의 빈 응답과 빈 화면을 확인한다. 이어서 ‘준비 검증 공고’를 검색하면 목록 API가 검증 공고 ID 한 건을 반환하고 같은 제목의 카드가 보인다.
3. 카드를 펼쳐 ‘공고 자세히 보기’를 누른다. 상세 주소의 공고 ID와 새로고침 후 표시되는 제목을 확인한다.
4. ‘준비 이어하기’를 누른다. 생성 당시의 준비 ID와 같고, 검색하기 전후 DB의 준비 및 이력 전체가 같아야 한다. 360px와 390px에서 각각 실행한다.

## ZIP 재현

검사에는 Python 3.11 이상, 저장소의 Node, Java 17, 프런트 의존성, Playwright가 사용할 브라우저, 루프백의 `jibro_test` DB가 필요하다. Windows에서는 저장소 루트에서 `. ./scripts/Use-DevEnvironment.ps1`을 실행한다. GitHub의 `deployment-package` 또는 `failed-candidate-for-reproduction` 아티팩트를 풀면 커밋값을 파일명으로 가진 배포 ZIP이 나온다. 워크플로와 같은 리비전에서 다음을 실행한다.

```sh
python scripts/ops/verify_release_candidate.py <배포-ZIP-경로> --expect-head <매니페스트의-커밋>
```

검사기는 ZIP 파일 목록과 SHA-256을 확인하고 매번 새 임시 디렉터리에 푼다. 그 안의 프로덕션 웹 파일을 루프백 정적 서버에 올리고 같은 ZIP의 Spring JAR과 임시 DB 스키마로 실제 브라우저 검사를 수행한다. 배포용 Nginx·TLS 설정은 CI의 기존 `edge-security` 작업이 별도로 검사한다.

로컬 실행 기록은 `.tools/verification/release-candidate-*/`에 남는다. CI의 `release-candidate-evidence`에는 ZIP 해시와 재실행 명령(`release-candidate.json`), 브라우저별 검색·재개 결과와 DB 판정(`result.json`), 화면 캡처가 있다. 실패하면 `stage`, `result.json`의 `active.width`·`active.action`과 `failure.png`를 확인한 뒤 같은 ZIP으로 재현한다. ZIP 검증 단계에서 중단된 경우에는 브라우저 기록이 생성되기 전이다.
