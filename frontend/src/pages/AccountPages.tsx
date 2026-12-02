import { TrialEntry } from '../features/auth/TrialEntry';
import { useSessionEntry } from '../features/auth/useSessionEntry';
import { socialLogin } from '../features/auth/socialLogin';
import { SocialLogo } from '../shared/ui/SocialLogo';
import { bindClasses } from '../shared/styles/classes';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '../features/auth/useSession';
import { api } from '../features/housing/api';
import { demoMode } from '../shared/api/transport';
import { pagesDemo } from '../shared/api/environment';
import { Button, Card, Heading, State } from '../shared/ui/ui';
import authClasses from '../features/auth/Auth.module.css';
import { PasswordInput } from '../features/auth/PasswordInput';
import {
    readRememberedEmail,
    rememberEmail,
} from '../features/auth/rememberedEmail';
import loginControls from '../features/auth/LoginControls.module.css';

const cx = bindClasses(authClasses);

export function LoginPage({ signup = false }: { signup?: boolean }) {
    const providers = useQuery({
        queryKey: ['auth', 'providers'],
        queryFn: api.providers,
        enabled: !demoMode,
    });
    const [params] = useSearchParams();
    const [error, setError] = useState('');
    const [savedEmail] = useState(readRememberedEmail);
    const [rememberId, setRememberId] = useState(Boolean(savedEmail));
    const [keepSignedIn, setKeepSignedIn] = useState(false);
    const returnTo = socialLogin.returnTo(params);
    const mutation = useSessionEntry(returnTo, signup);
    function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const name = String(form.get('name') ?? '');
        const email = String(form.get('email') ?? '');
        const password = String(form.get('password') ?? '');
        setError('');
        if (signup && (name.trim().length < 2 || password.length < 10)) {
            setError('이름은 2자 이상, 비밀번호는 10자 이상 입력해 주세요.');
            return;
        }
        if (signup && password !== String(form.get('confirmPassword') ?? '')) {
            setError('비밀번호 확인이 일치하지 않습니다.');
            return;
        }
        mutation.mutate(
            { name, email, password, keepSignedIn: !signup && keepSignedIn },
            {
                onSuccess: () => {
                    if (!signup) rememberEmail(email, rememberId);
                },
            },
        );
    }
    return (
        <div className={cx('auth-page')}>
            {params.get('oauthError') && (
                <p role="alert">
                    {params.get('oauthError') === 'account'
                        ? '소셜 계정을 연결하지 못했습니다. 이메일 동의 또는 기존 계정 가입 여부를 확인해 주세요.'
                        : '소셜 인증을 완료하지 못했습니다. 다시 시도하고, 문제가 반복되면 관리자에게 문의해 주세요.'}
                </p>
            )}
            <Heading
                title={pagesDemo ? '시연 시작' : signup ? '회원가입' : '로그인'}
            >
                {pagesDemo
                    ? '가입 없이 가상 사용자로 준비 과정을 체험하세요.'
                    : '내 준비를 저장하고 다음에 이어가세요.'}
            </Heading>
            {!pagesDemo && (
                <Card>
                    <form onSubmit={submit}>
                        {signup && (
                            <label>
                                이름
                                <input
                                    name="name"
                                    autoComplete="name"
                                    required
                                    minLength={2}
                                    maxLength={30}
                                />
                            </label>
                        )}
                        <label>
                            이메일
                            <input
                                name="email"
                                type="email"
                                autoComplete="email"
                                defaultValue={signup ? '' : savedEmail}
                                required
                            />
                        </label>
                        <PasswordInput
                            label="비밀번호"
                            name="password"
                            autoComplete={
                                signup ? 'new-password' : 'current-password'
                            }
                            required
                            minLength={signup ? 10 : 1}
                            maxLength={72}
                        />
                        {signup && (
                            <PasswordInput
                                label="비밀번호 확인"
                                name="confirmPassword"
                                autoComplete="new-password"
                                required
                            />
                        )}
                        {!signup && (
                            <div className={loginControls.options}>
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={rememberId}
                                        onChange={(event) => {
                                            setRememberId(event.target.checked);
                                            if (!event.target.checked)
                                                rememberEmail('', false);
                                        }}
                                    />
                                    아이디 저장
                                </label>
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={keepSignedIn}
                                        onChange={(event) =>
                                            setKeepSignedIn(
                                                event.target.checked,
                                            )
                                        }
                                    />
                                    로그인 유지
                                </label>
                            </div>
                        )}
                        {(error || mutation.error) && (
                            <p role="alert">
                                {error || mutation.error?.message}
                            </p>
                        )}
                        <Button disabled={mutation.isPending}>
                            {mutation.isPending
                                ? '처리 중…'
                                : signup
                                  ? '가입 후 로그인'
                                  : '로그인'}
                        </Button>
                    </form>
                    {!demoMode && (
                        <div className={cx('social-login')}>
                            <p className={cx('social-divider')}>
                                또는 다른 계정으로
                            </p>
                            <div className={cx('social-buttons')}>
                                <button
                                    type="button"
                                    className={cx(
                                        'social-button social-google',
                                    )}
                                    disabled={
                                        !providers.data?.includes('google')
                                    }
                                    onClick={() =>
                                        socialLogin.start(
                                            'google',
                                            returnTo,
                                            !signup && keepSignedIn,
                                        )
                                    }
                                >
                                    <SocialLogo provider="google" />
                                    <span>Google로 계속하기</span>
                                </button>
                                <button
                                    type="button"
                                    className={cx('social-button social-kakao')}
                                    disabled={
                                        !providers.data?.includes('kakao')
                                    }
                                    onClick={() =>
                                        socialLogin.start(
                                            'kakao',
                                            returnTo,
                                            !signup && keepSignedIn,
                                        )
                                    }
                                >
                                    <SocialLogo provider="kakao" />
                                    <span>카카오로 계속하기</span>
                                </button>
                            </div>
                            <TrialEntry
                                onStart={() => mutation.mutate('trial')}
                                pending={mutation.isPending}
                            />
                            <State
                                error={providers.error}
                                retry={() => void providers.refetch()}
                            />
                        </div>
                    )}
                </Card>
            )}
            {!pagesDemo && (
                <div className={cx('auth-actions')}>
                    <Link
                        to={
                            (signup ? '/login' : '/signup') +
                            '?returnTo=' +
                            encodeURIComponent(returnTo)
                        }
                    >
                        {signup ? '이미 계정이 있어요' : '이메일로 회원가입'}
                    </Link>
                    <Link to="/recovery">비밀번호 재설정</Link>
                </div>
            )}
            {demoMode ? (
                <Card>
                    <p>
                        화면 테스트용 시연입니다. 실제 로그인이나 서버 저장은
                        하지 않습니다. 새로고침하면 시연 계정과 준비 기록이
                        초기화됩니다.
                    </p>
                    {mutation.error && (
                        <p role="alert">{mutation.error.message}</p>
                    )}
                    <Button
                        disabled={mutation.isPending}
                        onClick={() =>
                            mutation.mutate({
                                name: '시연',
                                email: 'demo@example.invalid',
                                password: 'demo-only-password',
                            })
                        }
                    >
                        시연 사용자로 보기
                    </Button>
                    <Button
                        disabled={mutation.isPending}
                        className={cx('secondary')}
                        onClick={() =>
                            mutation.mutate({
                                name: '시연',
                                email: 'admin@demo.local',
                                password: 'demo-only-password',
                            })
                        }
                    >
                        시연 관리자로 보기
                    </Button>
                </Card>
            ) : null}
        </div>
    );
}
export function CallbackPage() {
    const { user, loading, error } = useSession();
    const navigate = useNavigate();
    const [returnTo] = useState(socialLogin.savedReturnTo);
    useEffect(() => {
        if (user) {
            socialLogin.clearReturnTo();
            navigate(returnTo, { replace: true });
        }
    }, [user, navigate, returnTo]);
    return (
        <>
            <Heading title="로그인 확인" />
            <State loading={loading} error={error} />
            {!loading && !user && (
                <Card>
                    <p>로그인을 완료하지 못했습니다. 다시 시도해 주세요.</p>
                    <Link
                        to={'/login?returnTo=' + encodeURIComponent(returnTo)}
                    >
                        로그인으로 돌아가기
                    </Link>
                </Card>
            )}
        </>
    );
}
