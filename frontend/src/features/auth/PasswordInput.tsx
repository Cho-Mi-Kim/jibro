import { useId, useState, type InputHTMLAttributes } from 'react';
import s from './LoginControls.module.css';

export function PasswordInput({
    label,
    ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: string }) {
    const id = useId();
    const [visible, setVisible] = useState(false);
    return (
        <div className={s.field}>
            <label htmlFor={id}>{label}</label>
            <div className={s.password}>
                <input
                    {...props}
                    id={id}
                    type={visible ? 'text' : 'password'}
                />
                <button
                    type="button"
                    aria-label={label + (visible ? ' 숨기기' : ' 보기')}
                    aria-pressed={visible}
                    aria-controls={id}
                    onClick={() => setVisible(!visible)}
                >
                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        aria-hidden="true"
                    >
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                        {visible && <path d="m3 3 18 18" />}
                    </svg>
                </button>
            </div>
        </div>
    );
}
