import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../../shared/ui/ui';
import { ReviewIssues } from './ReviewIssues';
import type { Notice } from './types';
import styles from './NoticeReviewIssuesDialog.module.css';

/** Mounted once per detail visit; tab changes and background refreshes retain dismissal. */
export function NoticeReviewIssuesDialog({
    notice,
    loading,
    onDismiss,
}: {
    notice?: Notice;
    loading: boolean;
    onDismiss: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const [dismissed, setDismissed] = useState(false);
    const eligible =
        !loading &&
        notice?.guideState === 'AVAILABLE' &&
        !!notice.reviewIssues?.length;

    useEffect(() => {
        const element = dialog.current;
        if (!eligible || dismissed || !element) return;
        let active = true;
        let unlock: (() => void) | undefined;
        const observer = new MutationObserver(tryOpen);
        function tryOpen() {
            if (
                !active ||
                !element?.isConnected ||
                element.open ||
                document.querySelector('dialog[open]')
            )
                return;
            element.showModal();
            observer.disconnect();
            const root = document.documentElement;
            const overflow = root.style.getPropertyValue('overflow');
            const priority = root.style.getPropertyPriority('overflow');
            root.style.setProperty('overflow', 'hidden');
            // The detail has its own scroll host. Do not change its overflow,
            // which is also used to choose the saved-position scroll target.
            const blockBackgroundScroll = (event: WheelEvent | TouchEvent) => {
                if (
                    event.target instanceof Node &&
                    element.contains(event.target)
                )
                    return;
                if ('ctrlKey' in event && event.ctrlKey) return;
                if ('touches' in event && event.touches.length > 1) return;
                event.preventDefault();
            };
            document.addEventListener('wheel', blockBackgroundScroll, {
                passive: false,
            });
            document.addEventListener('touchmove', blockBackgroundScroll, {
                passive: false,
            });
            unlock = () => {
                root.style.setProperty('overflow', overflow, priority);
                document.removeEventListener('wheel', blockBackgroundScroll);
                document.removeEventListener(
                    'touchmove',
                    blockBackgroundScroll,
                );
            };
        }
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['open'],
        });
        // Let other entry dialogs (such as region onboarding) open first.
        queueMicrotask(tryOpen);
        return () => {
            active = false;
            observer.disconnect();
            unlock?.();
        };
    }, [eligible, dismissed]);

    if (!eligible || dismissed) return null;
    return (
        <dialog
            ref={dialog}
            className={styles.dialog}
            aria-labelledby={titleId}
            onClose={() => {
                setDismissed(true);
                onDismiss();
            }}
            onCancel={(event) => {
                event.preventDefault();
                dialog.current?.close();
            }}
        >
            <header className={styles.header}>
                <h2 id={titleId}>확인이 필요한 항목이 있어요</h2>
                <button
                    type="button"
                    className={styles.close}
                    aria-label="닫기"
                    onClick={() => dialog.current?.close()}
                >
                    <span aria-hidden="true">×</span>
                </button>
            </header>
            <div className={styles.body}>
                <ReviewIssues issues={notice!.reviewIssues!} concise />
            </div>
            <footer className={styles.footer}>
                <Button onClick={() => dialog.current?.close()}>
                    확인 후 상세 보기
                </Button>
            </footer>
        </dialog>
    );
}
