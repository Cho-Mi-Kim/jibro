import type { CSSProperties } from 'react';
import type { StationAccess } from './types';
import styles from './StationAccess.module.css';

interface Line {
    name: string;
    mark: string[];
    color: string;
    ink: string;
}

const line1: Line = {
    name: '1호선',
    mark: ['1'],
    color: '#0052a4',
    ink: '#fff',
};
const suinBundang: Line = {
    name: '수인분당선',
    mark: ['수인', '분당'],
    color: '#f5a200',
    ink: '#302000',
};
// Display aliases only: these never change the measured walking route.
const lines: Record<string, Line> = {
    수도권1호선: line1,
    '1호선': line1,
    수인분당선: suinBundang,
    '수인·분당선': suinBundang,
    경의중앙선: {
        name: '경의중앙선',
        mark: ['경의', '중앙'],
        color: '#77c4a3',
        ink: '#123c2b',
    },
    신림선: {
        name: '신림선',
        mark: ['신림'],
        color: '#6789ca',
        ink: '#101d35',
    },
    대전1호선: {
        name: '대전 1호선',
        mark: ['1'],
        color: '#007448',
        ink: '#fff',
    },
    부산4호선: {
        name: '부산 4호선',
        mark: ['4'],
        color: '#217dcb',
        ink: '#fff',
    },
};

export function StationBadge({ entry }: { entry: StationAccess }) {
    const parsed = /^(.*?)\[([^\]]+)\]$/.exec(entry.stationName);
    const name = parsed?.[1] || entry.stationName;
    const route = parsed?.[2];
    const line =
        route && Object.hasOwn(lines, route) ? lines[route] : undefined;
    // Reviewed Suwon interchange. Match both the station's line and housing city;
    // never infer interchange lines solely from an unqualified station name.
    // Source: docs/contracts/walking-station-access.md (station display section).
    const displayLines =
        name === '수원역' &&
        /^(?:경기도|경기) 수원시\s/.test(entry.address) &&
        (line === line1 || line === suinBundang)
            ? [line1, suinBundang]
            : line
              ? [line]
              : [];
    const label = [
        ...displayLines.map((item) => item.name),
        ...(route && !line ? [route] : []),
        name,
    ].join(' ');
    return (
        <span
            className={styles.stationBadge}
            style={
                {
                    '--station-color': displayLines[0]?.color ?? 'var(--line)',
                } as CSSProperties
            }
            role="img"
            aria-label={label}
            title={`${entry.housingName} · ${label} · 도보 ${entry.walkingMeters}m`}
        >
            {displayLines.map((item) => (
                <span
                    key={item.name}
                    className={
                        item.mark.length === 1 && /^\d$/.test(item.mark[0])
                            ? styles.numberMark
                            : styles.lineMark
                    }
                    style={{ backgroundColor: item.color, color: item.ink }}
                    aria-hidden="true"
                >
                    {item.mark.map((part) => (
                        <span key={part}>{part}</span>
                    ))}
                </span>
            ))}
            {route && !line && (
                <span className={styles.unknownLine} aria-hidden="true">
                    {route}
                </span>
            )}
            <strong className={styles.stationName} aria-hidden="true">
                {name}
            </strong>
        </span>
    );
}
