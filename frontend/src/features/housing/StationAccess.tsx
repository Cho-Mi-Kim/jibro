import { useEffect, useState } from 'react';
import type { StationAccess as Access } from './types';
import styles from './StationAccess.module.css';
import { StationBadge } from './StationBadge';

export function StationAccess({
    entries,
    compact = false,
    expanded = false,
}: {
    entries?: Access[];
    compact?: boolean;
    expanded?: boolean;
}) {
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const expires = (entries ?? [])
            .map((item) => Date.parse(item.expiresAt))
            .filter((value) => value > now);
        if (!expires.length) return;
        const timer = window.setTimeout(
            () => setNow(Date.now()),
            Math.max(0, Math.min(...expires) - Date.now()) + 10,
        );
        return () => window.clearTimeout(timer);
    }, [entries, now]);
    const valid = (entries ?? []).filter(
        (item) =>
            item.walkingMeters > 0 &&
            item.walkingMeters < 1000 &&
            Date.parse(item.expiresAt) > now,
    );
    if (!valid.length) return null;
    if (compact)
        return (
            <div
                className={styles.badges}
                role="group"
                aria-label="역세권 안내"
            >
                {[
                    ...new Map(
                        valid.map((item) => [item.stationName, item]),
                    ).values(),
                ].map((item) => (
                    <div className={styles.stationRow} key={item.stationName}>
                        <StationBadge entry={item} />
                        <span
                            className={styles.distanceMotion}
                            data-open={expanded}
                            aria-hidden={!expanded}
                        >
                            <span className={styles.distanceClip}>
                                <span className={styles.distance}>
                                    도보 {item.walkingMeters}m
                                </span>
                            </span>
                        </span>
                    </div>
                ))}
            </div>
        );
    return (
        <section className={styles.detail} aria-label="역세권 안내">
            <ul>
                {valid.map((item) => (
                    <li key={item.address}>
                        <StationBadge entry={item} />
                        <span className={styles.distance}>
                            도보 {item.walkingMeters}m
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
