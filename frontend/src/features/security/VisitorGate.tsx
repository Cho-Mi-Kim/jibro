import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { call, demoMode } from '../../shared/api/transport';
import { visitorVerificationRequiredEvent } from '../../shared/api/client';
import { Icon } from '../../shared/ui/Icon';
import { Button } from '../../shared/ui/ui';
import { TurnstileWidget } from './TurnstileWidget';
import styles from './VisitorGate.module.css';

type Status = { enabled: boolean; verified: boolean; siteKey: string };

export function VisitorGate({ children }: { children: ReactNode }) {
    const [admitted, setAdmitted] = useState(demoMode);
    const [status, setStatus] = useState<Status>();
    const [challenge, setChallenge] = useState(!demoMode);
    const [message, setMessage] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const submittedToken = useRef<string | undefined>(undefined);
    const checking = useRef(!demoMode);
    const failed = useCallback((code: string) => {
        if (pending.current) return;
        const detail = /^\d{6}$/.test(code) ? ` (오류 ${code})` : '';
        if (
            code === 'expired' ||
            code === 'timeout' ||
            code === '110600' ||
            code === '110620'
        ) {
            setMessage(
                '확인 시간이 지나 새 인증을 준비하고 있어요. 계속 멈춰 있으면 다시 시도해 주세요.' +
                    detail,
            );
        } else if (code === 'load-failed' || code === '200500') {
            setMessage(
                'Cloudflare 확인 화면에 연결하지 못했어요. 연결 상태나 이 사이트의 콘텐츠 차단 설정을 확인하고 다시 시도해 주세요.' +
                    detail,
            );
        } else if (code === '200100') {
            setMessage(
                '기기의 날짜·시간이 자동으로 설정되어 있는지 확인하고 새로고침해 주세요.' +
                    detail,
            );
        } else {
            setMessage(
                '사람 확인을 완료하지 못했어요. 다시 시도해 주세요.' + detail,
            );
        }
    }, []);
    const verify = useCallback((token: string) => {
        if (pending.current || submittedToken.current === token) return;
        submittedToken.current = token;
        pending.current = true;
        setBusy(true);
        setMessage('확인 결과를 서버에 전달하고 있어요.');
        void call('/security/visitor', 'POST', { token })
            .then(() => {
                // Confirm the HttpOnly pass was accepted; blocked cookies must not loop.
                return call<Status>('/security/visitor');
            })
            .then((result) => {
                if (!result.verified)
                    throw new Error('쿠키를 허용한 뒤 다시 시도해 주세요.');
                setAdmitted(true);
                checking.current = false;
                setChallenge(false);
                setMessage('');
            })
            .catch((error) => {
                setMessage(
                    error instanceof Error
                        ? error.message
                        : '다시 시도해 주세요.',
                );
            })
            .finally(() => {
                pending.current = false;
                setBusy(false);
            });
    }, []);
    const retry = () => {
        if (pending.current) return;
        // A previous POST may have succeeded even when its response was lost.
        // Check the pass before creating a new widget or consuming another token.
        setStatus(undefined);
        setMessage('');
        submittedToken.current = undefined;
        setAttempt((value) => value + 1);
    };
    useEffect(() => {
        if (demoMode) return;
        let active = true;
        void call<Status>('/security/visitor')
            .then((result) => {
                if (!active) return;
                setStatus(result);
                setMessage('');
                if (result.verified) {
                    setAdmitted(true);
                    checking.current = false;
                    setChallenge(false);
                }
            })
            .catch(() => {
                if (active)
                    setMessage(
                        '사이트 보안 설정을 불러오지 못했어요. 다시 시도해 주세요.',
                    );
            });
        return () => {
            active = false;
        };
    }, [attempt]);
    useEffect(() => {
        const requireCheck = () => {
            if (checking.current) return;
            checking.current = true;
            setChallenge(true);
            setStatus(undefined);
            setMessage('');
            submittedToken.current = undefined;
            setAttempt((value) => value + 1);
        };
        window.addEventListener(visitorVerificationRequiredEvent, requireCheck);
        return () =>
            window.removeEventListener(
                visitorVerificationRequiredEvent,
                requireCheck,
            );
    }, []);
    return (
        <>
            {admitted && <div hidden={challenge}>{children}</div>}
            {challenge && (
                <main className={styles.page}>
                    <section
                        className={styles.card}
                        aria-labelledby="visitor-title"
                    >
                        <div className={styles.brand}>
                            <Icon name="home" />
                            <strong>집으로</strong>
                        </div>
                        <h1 id="visitor-title">
                            안전한 접속을 확인하고 있어요
                        </h1>
                        <p>
                            아래의 사람 확인을 완료하면 바로 이어서 이용할 수
                            있어요.
                        </p>
                        {status?.enabled && (
                            <TurnstileWidget
                                key={attempt}
                                siteKey={status.siteKey}
                                onToken={verify}
                                onError={failed}
                            />
                        )}
                        <p role="status" className={styles.status}>
                            {message ||
                                (!status && '보안 확인을 준비하고 있어요.')}
                        </p>
                        {message && !busy && (
                            <Button className="secondary" onClick={retry}>
                                다시 시도
                            </Button>
                        )}
                        <a href="/privacy">개인정보처리방침</a>
                    </section>
                </main>
            )}
        </>
    );
}
