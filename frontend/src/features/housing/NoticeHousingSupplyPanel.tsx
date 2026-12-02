import { NoticeHousingSupply } from './NoticeHousingSupply';
import type { NoticeHousingSupplyState } from './useNoticeHousingSupply';
import styles from './NoticeDetail.module.css';

export function NoticeHousingSupplyPanel({
    information,
}: {
    information?: NoticeHousingSupplyState;
}) {
    if (!information) return null;
    if (information.data?.state === 'AVAILABLE')
        return (
            <NoticeHousingSupply
                key={information.data.noticeId}
                data={information.data}
            />
        );
    if (information.failed)
        return (
            <section
                className={styles.contentCard}
                aria-label="주택형·임대조건"
            >
                <p>주택형·임대조건을 불러오지 못했어요.</p>
                <button type="button" onClick={information.retry}>
                    다시 불러오기
                </button>
            </section>
        );
    if (information.loading || information.data?.state === 'PENDING')
        return (
            <section
                className={styles.contentCard}
                aria-label="주택형·임대조건"
            >
                <p role="status">공식 주택형·임대조건을 확인하고 있어요.</p>
            </section>
        );
    return null;
}
