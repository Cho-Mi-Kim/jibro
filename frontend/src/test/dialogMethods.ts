import { beforeEach } from 'vitest';

export function mockDialogMethods(focusButton = false) {
    beforeEach(() => {
        const dialog = HTMLDialogElement.prototype;
        const methods = ['showModal', 'close'] as const;
        const originals = methods.map((name) =>
            Object.getOwnPropertyDescriptor(dialog, name),
        );
        Object.defineProperties(dialog, {
            showModal: {
                configurable: true,
                writable: true,
                value(this: HTMLDialogElement) {
                    this.open = true;
                    if (focusButton) this.querySelector('button')?.focus();
                },
            },
            close: {
                configurable: true,
                writable: true,
                value(this: HTMLDialogElement) {
                    this.open = false;
                    this.dispatchEvent(new Event('close'));
                },
            },
        });
        return () => {
            for (const [index, name] of methods.entries()) {
                const original = originals[index];
                if (original) Object.defineProperty(dialog, name, original);
                else Reflect.deleteProperty(dialog, name);
            }
        };
    });
}
