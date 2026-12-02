import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../auth/useSession';
import { preferredRegionOptions } from '../housing/noticeRegions';
import type { User } from '../housing/types';
import { Button } from '../../shared/ui/ui';
import { memberApi } from './memberApi';
import { AlertSettingsControl } from './AlertSettingsControl';
import s from './RegionSettings.module.css';

function useRegionSave(userId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: memberApi.regions,
        onSuccess: (saved) => {
            // An in-flight response from a signed-out account must not restore its session.
            if (client.getQueryData<User>(['session'])?.id === userId)
                client.setQueryData(['session'], saved);
            void client.invalidateQueries({ queryKey: ['alerts', userId] });
        },
    });
}

function RegionChoices({
    selected,
    change,
}: {
    selected: string[];
    change: (regions: string[]) => void;
}) {
    return (
        <fieldset className={s.choices}>
            <legend>관심 지역 · 여러 곳 선택 가능</legend>
            {preferredRegionOptions.map((region) => (
                <label key={region}>
                    <input
                        type="checkbox"
                        checked={selected.includes(region)}
                        onChange={() =>
                            change(
                                selected.includes(region)
                                    ? selected.filter((item) => item !== region)
                                    : [...selected, region],
                            )
                        }
                    />
                    {region}
                </label>
            ))}
        </fieldset>
    );
}

function RegionEditor({ user }: { user: User }) {
    const [regions, setRegions] = useState(user.preferredRegions ?? []);
    const save = useRegionSave(user.id);
    return (
        <section className={s.panel} aria-labelledby="region-settings-heading">
            <h2 id="region-settings-heading">관심 지역</h2>
            <p>선택한 지역과 전국 모집 공고를 기본으로 보여드려요.</p>
            <p className={s.hint}>선택하지 않으면 모든 지역의 공고가 보여요.</p>
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    save.mutate({ regions });
                }}
            >
                <RegionChoices selected={regions} change={setRegions} />
                <div className={s.actions}>
                    <Button
                        type="button"
                        className="secondary"
                        disabled={save.isPending}
                        onClick={() => setRegions([])}
                    >
                        선택 해제
                    </Button>
                    <Button disabled={save.isPending}>
                        {save.isPending ? '저장 중…' : '관심 지역 저장'}
                    </Button>
                </div>
            </form>
            {save.error && <p role="alert">{save.error.message}</p>}
            {save.isSuccess && <p role="status">관심 지역을 저장했어요.</p>}
            <p className={s.hint}>
                알림을 켜면 저장한 관심 지역과 전국 모집의 새 공고를 알려드려요.
            </p>
            <AlertSettingsControl>새 공고 알림 설정</AlertSettingsControl>
        </section>
    );
}

export function RegionSettings() {
    const { user } = useSession();
    return user && !user.trial ? (
        <RegionEditor key={user.id} user={user} />
    ) : null;
}

function RegionPrompt({ user }: { user: User }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [choosing, setChoosing] = useState(false);
    const [regions, setRegions] = useState(user.preferredRegions ?? []);
    const [enableNewNoticeAlerts, setEnableNewNoticeAlerts] = useState(false);
    const save = useRegionSave(user.id);
    useEffect(() => {
        const element = dialog.current!;
        element.showModal();
        return () => element.close();
    }, []);
    return (
        <dialog
            ref={dialog}
            className={s.dialog}
            aria-labelledby="region-prompt-heading"
            aria-describedby="region-prompt-description"
            onCancel={(event) => {
                event.preventDefault();
                if (!save.isPending) save.mutate({ regions: [] });
            }}
        >
            <h2 id="region-prompt-heading">관심 지역을 설정할까요?</h2>
            <p id="region-prompt-description">
                관심 지역의 공고를 모아볼 수 있어요. 나중에 계정 설정에서 바꿀
                수 있어요.
            </p>
            {choosing && (
                <>
                    <p className={s.hint}>전국 모집 공고도 함께 보여드려요.</p>
                    <RegionChoices selected={regions} change={setRegions} />
                    <div className={s.alertChoice}>
                        <label>
                            <input
                                type="checkbox"
                                checked={enableNewNoticeAlerts}
                                disabled={save.isPending}
                                onChange={(event) =>
                                    setEnableNewNoticeAlerts(
                                        event.target.checked,
                                    )
                                }
                                aria-describedby="region-alert-description"
                            />
                            새 공고 알림 받기
                        </label>
                        <p id="region-alert-description">
                            관심 지역과 전국 모집의 새 공고를 알림함에서
                            알려드려요.
                        </p>
                        <p>
                            이메일·기기 알림은 나중에 알림 설정에서 켤 수
                            있어요.
                        </p>
                    </div>
                </>
            )}
            {save.error && <p role="alert">{save.error.message}</p>}
            <div className={s.actions}>
                <Button
                    type="button"
                    className="secondary"
                    disabled={save.isPending}
                    onClick={() => save.mutate({ regions: [] })}
                >
                    나중에 할게요
                </Button>
                <Button
                    type="button"
                    disabled={
                        save.isPending || (choosing && regions.length === 0)
                    }
                    onClick={() =>
                        choosing
                            ? save.mutate({ regions, enableNewNoticeAlerts })
                            : setChoosing(true)
                    }
                >
                    {save.isPending
                        ? '저장 중…'
                        : choosing
                          ? enableNewNoticeAlerts
                              ? '지역·알림 함께 저장'
                              : '선택한 지역 저장'
                          : '관심 지역 설정'}
                </Button>
            </div>
        </dialog>
    );
}

export function RegionOnboarding() {
    const { user } = useSession();
    const { pathname } = useLocation();
    if (
        !user?.regionPromptPending ||
        user.trial ||
        ['/login', '/signup', '/auth/callback', '/settings'].includes(pathname)
    )
        return null;
    return <RegionPrompt key={user.id} user={user} />;
}
