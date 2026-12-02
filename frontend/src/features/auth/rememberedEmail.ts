const key = 'jibro.remembered-email';

// Only the identifier is stored. Passwords and credentials never enter localStorage.
export function readRememberedEmail() {
    try {
        return localStorage.getItem(key) ?? '';
    } catch {
        return '';
    }
}

export function rememberEmail(email: string, remember: boolean) {
    try {
        if (remember) localStorage.setItem(key, email.trim());
        else localStorage.removeItem(key);
    } catch {
        /* Storage may be disabled; authentication still works. */
    }
}
