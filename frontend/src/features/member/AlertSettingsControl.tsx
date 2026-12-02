import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../auth/useSession';
import { Icon } from '../../shared/ui/Icon';
import { Button, State } from '../../shared/ui/ui';
import { DeliveryChannels } from './DeliveryChannels';
import { memberApi, type Settings } from './memberApi';
import s from './Controls.module.css';

export function AlertSettingsControl({
    children,
    className,
}: { children?: ReactNode; className?: string } = {}) {
    const { user, loading } = useSession();
    const location = useLocation();
    const returnTo = location.pathname + location.search + location.hash;
    const dialog = useRef<HTMLDialogElement>(null);
    const [open, setOpen] = useState(false);
    return (
        <>
            <button
                type="button"
                aria-label="알림 설정"
                aria-haspopup="dialog"
                className={className ?? (children ? s.link : s.settingsTrigger)}
                onClick={() => {
                    setOpen(true);
                    dialog.current?.showModal();
                }}
            >
                {children ?? <Icon name="settings" />}
            </button>
            {createPortal(
                <dialog
                    ref={dialog}
                    aria-labelledby="alert-settings-title"
                    className={s.settingsDialog}
                    onClose={() => setOpen(false)}
                >
                    <header>
                        <h2 id="alert-settings-title">알림 설정</h2>
                        <button
                            type="button"
                            aria-label="닫기"
                            onClick={() => dialog.current?.close()}
                        >
                            ×
                        </button>
                    </header>
                    {open &&
                        (loading ? (
                            <State loading />
                        ) : user ? (
                            <SettingsContent
                                close={() => dialog.current?.close()}
                            />
                        ) : (
                            <>
                                <p>로그인이 필요합니다.</p>
                                <Link
                                    className={`${s.link} ${s.loginLink}`}
                                    to={
                                        '/login?returnTo=' +
                                        encodeURIComponent(returnTo)
                                    }
                                    onClick={() => dialog.current?.close()}
                                >
                                    로그인
                                </Link>
                            </>
                        ))}
                </dialog>,
                document.body,
            )}
        </>
    );
}

function SettingsContent({ close }: { close: () => void }) {
    const { user } = useSession();
    const client = useQueryClient();
    const queryKey = ['alerts', user?.id];
    const inbox = useQuery({ queryKey, queryFn: memberApi.inbox });
    const save = useMutation({
        mutationFn: memberApi.configure,
        onSuccess: () => client.invalidateQueries({ queryKey }),
    });
    return (
        <>
            <State
                loading={inbox.isPending}
                error={inbox.error}
                retry={() => void inbox.refetch()}
            />
            {inbox.data && (
                <>
                    <Preferences
                        settings={inbox.data.settings}
                        pending={save.isPending}
                        save={(value) => save.mutate(value)}
                    />
                    {!user?.trial && (
                        <p>
                            {user?.preferredRegions?.length
                                ? `${user.preferredRegions.join('·')} 및 전국 모집의 새 공고도 알려드려요.`
                                : '관심 지역을 설정하면 해당 지역과 전국 모집의 새 공고도 알려드려요.'}{' '}
                            <Link to="/settings" onClick={close}>
                                관심 지역 설정
                            </Link>
                        </p>
                    )}
                    {save.error && <p role="alert">{save.error.message}</p>}
                    {save.isSuccess && (
                        <p role="status">알림 설정을 저장했습니다.</p>
                    )}
                    {!user?.trial && <DeliveryChannels />}
                </>
            )}
        </>
    );
}
function Preferences({
    settings,
    save,
    pending,
}: {
    settings: Settings;
    save: (v: Settings) => void;
    pending: boolean;
}) {
    const [value, setValue] = useState(settings);
    return (
        <form
            className={s.alertPreferences}
            onSubmit={(e) => {
                e.preventDefault();
                save(value);
            }}
        >
            <label className={s.choice}>
                <input
                    type="checkbox"
                    checked={value.enabled}
                    onChange={(e) =>
                        setValue({ ...value, enabled: e.target.checked })
                    }
                />
                공고 알림 받기
            </label>
            <p>
                새 공고와 준비·관심 공고의 변경 사항, 다가오는 일정을 알림함에서
                확인해요.
            </p>
            <label className={s.field}>
                일정 사전 알림
                <select
                    value={value.leadDays}
                    onChange={(e) =>
                        setValue({ ...value, leadDays: Number(e.target.value) })
                    }
                >
                    {[1, 3, 7].map((n) => (
                        <option key={n} value={n}>
                            {n}일 전부터
                        </option>
                    ))}
                </select>
            </label>
            <Button disabled={pending}>
                {pending ? '저장 중…' : '알림 설정 저장'}
            </Button>
        </form>
    );
}
