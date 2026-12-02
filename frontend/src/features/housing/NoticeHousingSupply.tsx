import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../../shared/ui/Icon';
import { OfficialLink } from '../../shared/ui/OfficialLink';
import { resolveFloorPlan } from './reviewedFloorPlan';
import { EvidenceLink } from './EvidenceLink';
import { NoticeSummaryCard } from './NoticeSummaryCard';
import type {
    HousingSupplyUnit,
    NoticeHousingSupplyData,
} from './noticeHousingSupplyApi';
import styles from './NoticeHousingSupply.module.css';

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 });

/** Only a complete, unqualified won amount can be converted to man-won. */
function rentAmount(value: string | null) {
    if (!value) return '공식 공고에서 확인';
    const exact = value.trim().match(/^(\d+|\d{1,3}(?:,\d{3})+)\s*원$/);
    if (!exact) return value;
    const won = Number(exact[1].replaceAll(',', ''));
    if (!Number.isSafeInteger(won) || won < 10_000) return value;
    return `${number.format(won / 10_000)}만 원`;
}

function FloorPlanViewer({
    url,
    originalUrl,
    title,
    onClose,
}: {
    url: string;
    originalUrl: string;
    title: string;
    onClose: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const viewport = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const [zoom, setZoom] = useState(100);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const element = dialog.current;
        if (!element) return;
        const previousFocus = document.activeElement;
        const root = document.documentElement;
        const overflow = root.style.getPropertyValue('overflow');
        const priority = root.style.getPropertyPriority('overflow');
        element.showModal();
        root.style.setProperty('overflow', 'hidden');
        const blockBackgroundScroll = (event: WheelEvent | TouchEvent) => {
            if (
                event.target instanceof Node &&
                viewport.current?.contains(event.target)
            )
                return;
            if ('ctrlKey' in event && event.ctrlKey) return;
            if ('touches' in event && event.touches.length > 1) return;
            event.preventDefault();
        };
        document.addEventListener('wheel', blockBackgroundScroll, {
            passive: false,
        });
        document.addEventListener('touchmove', blockBackgroundScroll, {
            passive: false,
        });
        return () => {
            root.style.setProperty('overflow', overflow, priority);
            document.removeEventListener('wheel', blockBackgroundScroll);
            document.removeEventListener('touchmove', blockBackgroundScroll);
            if (
                previousFocus instanceof HTMLElement &&
                previousFocus.isConnected
            )
                previousFocus.focus({ preventScroll: true });
        };
    }, []);
    return (
        <dialog
            ref={dialog}
            className={styles.viewer}
            aria-labelledby={titleId}
            onClose={onClose}
            onCancel={(event) => {
                event.preventDefault();
                dialog.current?.close();
            }}
        >
            <header className={styles.viewerHeader}>
                <h2 id={titleId}>{title} 평면도</h2>
                <button
                    type="button"
                    aria-label="평면도 닫기"
                    onClick={() => dialog.current?.close()}
                >
                    <span aria-hidden="true">×</span>
                </button>
            </header>
            <div className={styles.viewerTools}>
                <div role="group" aria-label="평면도 확대·축소">
                    <button
                        type="button"
                        aria-label="평면도 축소"
                        disabled={zoom === 100}
                        onClick={() =>
                            setZoom((value) => Math.max(100, value - 50))
                        }
                    >
                        −
                    </button>
                    <output aria-label="확대 비율">{zoom}%</output>
                    <button
                        type="button"
                        aria-label="평면도 확대"
                        disabled={zoom === 300}
                        onClick={() =>
                            setZoom((value) => Math.min(300, value + 50))
                        }
                    >
                        +
                    </button>
                </div>
                <button type="button" onClick={() => setZoom(100)}>
                    화면에 맞추기
                </button>
            </div>
            <div
                ref={viewport}
                className={styles.viewerBody}
                tabIndex={0}
                aria-label="확대 평면도 스크롤 영역"
            >
                {failed ? (
                    <p className={styles.viewerError}>
                        평면도를 불러오지 못했어요. 아래 원본 파일을 열어 확인해
                        주세요.
                    </p>
                ) : (
                    <img
                        src={url}
                        alt={`${title} 공식 평면도 확대`}
                        style={{ width: `${zoom}%` }}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setFailed(true)}
                    />
                )}
            </div>
            <footer className={styles.viewerFooter}>
                <OfficialLink url={originalUrl} className={styles.sourceLink}>
                    원본 파일
                </OfficialLink>
            </footer>
        </dialog>
    );
}

function FloorPlan({ unit }: { unit: HousingSupplyUnit }) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const [viewerOpen, setViewerOpen] = useState(false);
    const source = resolveFloorPlan(unit);
    const url = source?.imageUrl ?? null;
    const failed = url !== null && failedUrl === url;
    return (
        <div className={styles.plan}>
            {url && !failed ? (
                <button
                    type="button"
                    className={styles.planLink}
                    aria-label={`${unit.housingName} ${unit.housingType} 평면도 크게 보기`}
                    aria-haspopup="dialog"
                    onClick={() => setViewerOpen(true)}
                >
                    <img
                        src={url}
                        alt={`${unit.housingName} ${unit.housingType} 공식 평면도`}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setFailedUrl(url)}
                    />
                    <span className={styles.enlarge}>
                        평면도 크게 보기 <Icon name="search" />
                    </span>
                </button>
            ) : (
                <div className={styles.noPlan}>
                    <Icon name="home" />
                    <span>
                        {failed
                            ? '평면도를 불러오지 못했어요'
                            : '등록된 평면도 없음'}
                    </span>
                    {failed && (
                        <OfficialLink
                            url={source?.originalUrl ?? null}
                            className={styles.sourceLink}
                        >
                            공식 평면도 열기
                        </OfficialLink>
                    )}
                </div>
            )}
            {viewerOpen && url && source && (
                <FloorPlanViewer
                    url={url}
                    originalUrl={source.originalUrl}
                    title={`${unit.housingName} ${unit.housingType}`}
                    onClose={() => setViewerOpen(false)}
                />
            )}
        </div>
    );
}

function SupplyPicker({
    label,
    value,
    options,
    onChange,
    icon,
}: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    icon: 'building' | 'home';
}) {
    const id = useId();
    return (
        <div className={styles.housingPicker}>
            <label htmlFor={id} className={styles.srOnly}>
                {label}
            </label>
            <Icon name={icon} className={styles.pickerIcon} />
            <select
                id={id}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            <Icon name="down" className={styles.pickerArrow} />
        </div>
    );
}

export function NoticeHousingSupply({
    data,
}: {
    data: NoticeHousingSupplyData;
}) {
    const [selection, setSelection] = useState<string | null>(null);
    if (data.state !== 'AVAILABLE' || data.units.length === 0) return null;

    const selected =
        data.units.find((unit) => unit.id === selection) ??
        data.units.find((unit) => resolveFloorPlan(unit)) ??
        data.units[0];
    const housingNames = [
        ...new Set(data.units.map((unit) => unit.housingName)),
    ];
    const units = data.units.filter(
        (unit) => unit.housingName === selected.housingName,
    );
    const area = selected.exclusiveAreaM2;
    const areaKnown = Number.isFinite(area) && area > 0;
    const checkedInstant = data.checkedAt ? new Date(data.checkedAt) : null;
    const checkedDate =
        checkedInstant && Number.isFinite(checkedInstant.getTime())
            ? new Intl.DateTimeFormat('en-CA', {
                  timeZone: 'Asia/Seoul',
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
              }).format(checkedInstant)
            : null;

    return (
        <NoticeSummaryCard
            title="주택형·임대조건"
            explanationLabel="임대조건 원문과 확인일 보기"
            preview={
                <div className={styles.preview}>
                    {housingNames.length > 1 ? (
                        <SupplyPicker
                            label="단지 선택"
                            icon="building"
                            value={selected.housingName}
                            options={housingNames.map((name) => ({
                                value: name,
                                label: name,
                            }))}
                            onChange={(name) => {
                                const first = data.units.find(
                                    (unit) => unit.housingName === name,
                                );
                                if (first) setSelection(first.id);
                            }}
                        />
                    ) : (
                        <p className={styles.housingName}>
                            {selected.housingName}
                        </p>
                    )}

                    {units.length > 4 ? (
                        <SupplyPicker
                            label="주택형·공급 대상 선택"
                            icon="home"
                            value={selected.id}
                            options={units.map((unit) => ({
                                value: unit.id,
                                label: unit.housingType,
                            }))}
                            onChange={setSelection}
                        />
                    ) : units.length > 1 ? (
                        <div
                            className={styles.types}
                            role="group"
                            aria-label="주택형·공급 대상 선택"
                        >
                            {units.map((unit) => (
                                <button
                                    type="button"
                                    key={unit.id}
                                    aria-pressed={unit.id === selected.id}
                                    onClick={() => setSelection(unit.id)}
                                >
                                    {unit.housingType}
                                </button>
                            ))}
                        </div>
                    ) : null}

                    <div className={styles.content}>
                        <FloorPlan key={selected.id} unit={selected} />
                        <div
                            className={styles.facts}
                            aria-live="polite"
                            aria-atomic="true"
                        >
                            <div className={styles.unitHeading}>
                                <h3>{selected.housingType}</h3>
                                <p className={styles.area}>
                                    <span className={styles.srOnly}>
                                        전용면적{' '}
                                    </span>
                                    {areaKnown ? (
                                        <strong>{number.format(area)}㎡</strong>
                                    ) : (
                                        '공식 공고에서 확인'
                                    )}
                                </p>
                            </div>
                            <dl>
                                <div className={styles.price}>
                                    <dt>보증금</dt>
                                    <dd>{rentAmount(selected.deposit)}</dd>
                                </div>
                                <div className={styles.price}>
                                    <dt>월 임대료</dt>
                                    <dd>{rentAmount(selected.monthlyRent)}</dd>
                                </div>
                            </dl>
                        </div>
                    </div>
                </div>
            }
        >
            <footer className={styles.footer}>
                {selected.priceEvidence?.url ? (
                    <EvidenceLink evidence={selected.priceEvidence} />
                ) : (
                    <>
                        <OfficialLink
                            url={data.sourceUrl}
                            className={styles.sourceLink}
                        >
                            임대조건 원문 보기
                        </OfficialLink>
                        {checkedDate && <span>확인 {checkedDate}</span>}
                    </>
                )}
            </footer>
        </NoticeSummaryCard>
    );
}
