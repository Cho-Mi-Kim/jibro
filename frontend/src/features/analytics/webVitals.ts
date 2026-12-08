import { onCLS, onINP, onLCP, type Metric } from 'web-vitals';

const bounds = {
    LCP: [500, 1000, 1500, 2000, 2500, 3000, 4000, 6000, 10000],
    INP: [50, 100, 150, 200, 300, 500, 800, 1000, 2000],
    CLS: [10, 50, 100, 150, 250, 500, 1000],
};

type Vital = keyof typeof bounds;

export function observeWebVitals(send: (name: string, bucket: string) => void) {
    const seen = new Set<string>();
    const report = ({ name, value, id }: Metric) => {
        if (
            !(name in bounds) ||
            !Number.isFinite(value) ||
            value < 0 ||
            seen.has(id)
        )
            return;
        const limits = bounds[name as Vital];
        const scaled = name === 'CLS' ? value * 1000 : value;
        const upper = limits.find((limit) => scaled <= limit);
        seen.add(id);
        send(
            'jibro_' + name.toLowerCase(),
            upper === undefined ? 'gt_' + limits.at(-1) : 'le_' + upper,
        );
    };
    onCLS(report);
    onINP(report);
    onLCP(report);
}
