export const title = '내 준비 저장과 일회성 조건 확인';
export function state(v) {
  return { home: '화면 밖', preparation: '내 준비 입력', once: '일회성 입력', waiting: '평가 응답 대기', result: '일회성 결과' }[v.page];
}
export function step(action, from, to) {
  if (action === 'Finish') return to.page === 'result' ? '평가 성공' : '평가 실패 후 재시도';
  return { Enter: '화면 열기', Leave: '화면 이탈', Save: '내 준비 저장', Submit: '결과 확인', Switch: '계정 전환', EditResult: '답변 수정', ResumeEmpty: '빈 화면 복원' }[action] ?? action;
}
