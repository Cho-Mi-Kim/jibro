# 내 준비 저장과 일회성 확인의 상태 전이

내 준비에서 명시적으로 저장하면 해당 계정의 답변만 바뀐다. 일회성 화면은 저장한 답변을 제안할 수 있고, 사용자가 직접 입력하면 그 값이 우선한다. 화면을 나가거나 계정을 바꾼 뒤 도착하는 이전 응답은 현재 입력, 평가 결과, 대기 상태를 바꿀 수 없다. 같은 계정으로 돌아와도 새 세션이다.

## 모델과 실제 화면

- `Full.cfg`는 계정 2개, 입력값 2개, 미입력 상태로 시작한다. `Preparation.tla`의 각 단계는 값 입력, 명시적 저장, 일회성 평가 요청·완료, 화면 이탈·복원 또는 계정 전환 중 하나다. 현재 세션의 조회·평가와 과거 세션에서 임의로 고른 응답 하나가 겹칠 수 있다. TLC는 이 범위에서 새 상태가 없어질 때까지 순서를 탐색한다.
- 명세에서 입력값 하나는 한 질문의 유효한 답변을 대표한다. 저장은 성공한 쓰기 한 번을 나타낸다. 브라우저 복원은 이탈에 이어 빈 일회성 화면을 여는 두 단계다. `Finish`는 성공하면 결과로, 실패하면 같은 답변을 가진 입력 화면으로 돌아간다.
- `Chart.cfg`는 화면을 읽기 쉽게 그리기 위해 입력값을 하나로 줄이고 두 계정의 이름을 맞바꾼 상태를 합친다. pstack은 같은 화면 안의 입력 수정, 답변 조회 완료, 폐기된 응답 도착을 화살표에서 생략한다. 전체 검사는 두 입력값과 두 계정을 각각 구분한다.
- [React 화면 검사](../../frontend/src/pages/RememberedAnswerFlow.test.tsx)는 이전 답변 조회와 일회성 평가에 대해 두 응답의 도착 순서와 이전 응답의 성공·실패를 조합한다. 계정 A→B, A→B→A, 이탈·재진입을 공통으로 검사하고 평가는 페이지 복원도 검사한다. 실제 브라우저와 DB의 저장·비저장은 [준비 검증 경로](../../.agents/skills/verify-jibro/features/README.md)에서 확인한다.

## 재현

저장소 루트에서 Java 17, 저장소의 Node 버전, Python 3을 사용한다. Windows 로컬 환경은 먼저 `. ./scripts/Use-DevEnvironment.ps1`로 연다. 프로젝트에 pstack의 statechart가 설치되어 있으면 다음을 실행한다.

```sh
python scripts/verify_preparation_model.py
```

새 체크아웃에서는 CI와 동일한 pstack 소스를 지정할 수 있다.

```sh
git clone --filter=blob:none --no-checkout https://github.com/cursor/plugins.git .tools/pstack
git -C .tools/pstack sparse-checkout set pstack/skills/statechart
git -C .tools/pstack checkout dc596cc050ee187d0a3d67360e764e4c8238f543
python scripts/verify_preparation_model.py --statechart .tools/pstack/pstack/skills/statechart
```

검사기는 pstack과 같은 TLC 1.7.4 JAR의 SHA-256을 확인한다. 실제 저장값과 사용자가 명시적으로 확정한 계정별 답변이 일치해야 한다. 임시 모델에 결함을 하나씩 넣어 일회성 평가 또는 편집 화면 이탈이 저장값을 쓰면 `OnlyExplicitSave`, 이전 평가가 같은 계정의 새 결과를 열면 `StaleIsInert`가 실패하는지 확인한다. 각 실행의 `full.txt`, 반례 경로 3개, `chart/report.md`, `chart/chart.mmd`는 `.tools/verification/preparation-model/run-*/`에 남는다. PR checks의 `preparation-state-model` 아티팩트에서도 내려받을 수 있다. [pstack 원본](https://github.com/cursor/plugins/tree/dc596cc050ee187d0a3d67360e764e4c8238f543/pstack/skills/statechart)

화면 단독 검사는 `frontend`에서 `npm exec -- vitest run src/pages/RememberedAnswerFlow.test.tsx`로 실행한다.
