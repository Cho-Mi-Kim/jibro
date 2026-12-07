import styles from './RememberedAnswerNotice.module.css';

import type { useRememberedAnswer } from './useRememberedAnswer';

export function RememberedAnswerNotice({
    answer,
    failed,
    dismiss,
}: ReturnType<typeof useRememberedAnswer>) {
    if (failed)
        return (
            <p>
                이전 답변을 불러오지 못했어요. 직접 입력하면 계속할 수 있어요.
            </p>
        );
    if (answer === undefined) return null;
    return (
        <div className={styles.notice} role="status">
            <div>
                <strong>이전 답변을 불러왔어요</strong>
                <p>지금도 맞는지, 추가로 고를 항목은 없는지 확인해 주세요.</p>
            </div>
            <button type="button" onClick={dismiss}>
                직접 입력
            </button>
        </div>
    );
}
