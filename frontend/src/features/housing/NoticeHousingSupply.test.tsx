import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NoticeHousingSupply } from './NoticeHousingSupply';
import type { NoticeHousingSupplyData } from './noticeHousingSupplyApi';

const dialogMethods = Object.fromEntries(
    ['showModal', 'close'].map((name) => [
        name,
        Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name),
    ]),
);
beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
        configurable: true,
        value: function (this: HTMLDialogElement) {
            this.open = true;
            this.querySelector<HTMLButtonElement>('button')?.focus();
        },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
        configurable: true,
        value: function (this: HTMLDialogElement) {
            this.open = false;
            this.dispatchEvent(new Event('close'));
        },
    });
});
afterEach(() => {
    for (const [name, descriptor] of Object.entries(dialogMethods)) {
        if (descriptor)
            Object.defineProperty(
                HTMLDialogElement.prototype,
                name,
                descriptor,
            );
        else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    }
});

const data: NoticeHousingSupplyData = {
    noticeId: 'test-supply',
    checkedAt: '2026-12-02T10:00:00+09:00',
    state: 'AVAILABLE',
    sourceUrl:
        'https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=123',
    units: [
        {
            id: 'a-young',
            housingName: '확인한 단지 A',
            housingType: '14형(청년)',
            exclusiveAreaM2: 14.55,
            deposit: '52,200,000원',
            monthlyRent: '183,000원',
            floorPlanUrl:
                'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=1234',
        },
        {
            id: 'a-newlywed',
            housingName: '확인한 단지 A',
            housingType: '36형(신혼부부)',
            exclusiveAreaM2: 36.45,
            deposit: '60,000,000원',
            monthlyRent: '240,000원',
            floorPlanUrl:
                'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=5678',
        },
        {
            id: 'b',
            housingName: '확인한 단지 B',
            housingType: '29형(일반)',
            exclusiveAreaM2: 29.9,
            deposit: null,
            monthlyRent: '소득에 따라 100,000~150,000원',
            floorPlanUrl: null,
        },
    ],
};

describe('주택형·임대조건', () => {
    it('도면·면적·가격은 바로 보이고 원문과 확인일은 공통 카드 펼침 안에 둔다', async () => {
        const user = userEvent.setup();
        render(<NoticeHousingSupply data={data} />);
        const toggle = screen.getByLabelText('임대조건 원문과 확인일 보기');
        expect(toggle.closest('details')).not.toHaveAttribute('open');
        expect(screen.getByText('14.55㎡')).toBeVisible();
        expect(screen.getByText('5,220만 원')).toBeVisible();
        expect(screen.getByText('확인 2026-12-02')).not.toBeVisible();
        expect(screen.getByText('임대조건 원문 보기')).not.toBeVisible();
        expect(
            screen.queryByText('공고의 기본 임대조건'),
        ).not.toBeInTheDocument();
        await user.click(
            screen.getByRole('heading', { name: '주택형·임대조건' }),
        );
        expect(toggle.closest('details')).toHaveAttribute('open');
        expect(
            screen.getByRole('link', { name: '임대조건 원문 보기' }),
        ).toHaveAttribute('href', data.sourceUrl);
        expect(screen.getByText('확인 2026-12-02')).toBeVisible();
        await user.click(toggle);
        expect(screen.getByText('확인 2026-12-02')).not.toBeVisible();
    });
    it('접힌 카드에서도 단지·주택형 선택과 평면도 확대는 원문 영역을 열지 않는다', async () => {
        const user = userEvent.setup();
        render(<NoticeHousingSupply data={data} />);
        const disclosure = screen
            .getByLabelText('임대조건 원문과 확인일 보기')
            .closest('details');
        const picker = screen.getByRole('combobox', { name: '단지 선택' });
        await user.selectOptions(picker, '확인한 단지 B');
        expect(disclosure).not.toHaveAttribute('open');
        await user.selectOptions(picker, '확인한 단지 A');
        await user.click(
            screen.getByRole('button', { name: '36형(신혼부부)' }),
        );
        expect(disclosure).not.toHaveAttribute('open');
        await user.click(
            screen.getByRole('button', {
                name: /36형\(신혼부부\) 평면도 크게 보기/,
            }),
        );
        expect(screen.getByRole('dialog')).toBeVisible();
        expect(disclosure).not.toHaveAttribute('open');
        await user.click(screen.getByRole('button', { name: '평면도 닫기' }));
    });
    it('공식 이미지를 다운로드 대신 확대창에서 열고 100~300%로 확대·축소한다', async () => {
        const user = userEvent.setup();
        render(<NoticeHousingSupply data={data} />);
        await user.click(
            screen.getByRole('button', {
                name: /14형\(청년\) 평면도 크게 보기/,
            }),
        );
        const dialog = screen.getByRole('dialog', {
            name: '확인한 단지 A 14형(청년) 평면도',
        });
        const image = within(dialog).getByRole('img');
        expect(image).toHaveAttribute('src', data.units[0].floorPlanUrl);
        expect(image).toHaveStyle({ width: '100%' });
        expect(
            within(dialog).getByRole('button', { name: '평면도 축소' }),
        ).toBeDisabled();
        for (let count = 0; count < 4; count++)
            await user.click(
                within(dialog).getByRole('button', { name: '평면도 확대' }),
            );
        expect(image).toHaveStyle({ width: '300%' });
        expect(
            within(dialog).getByRole('button', { name: '평면도 확대' }),
        ).toBeDisabled();
        await user.click(
            within(dialog).getByRole('button', { name: '평면도 축소' }),
        );
        expect(image).toHaveStyle({ width: '250%' });
        await user.click(
            within(dialog).getByRole('button', { name: '화면에 맞추기' }),
        );
        expect(image).toHaveStyle({ width: '100%' });
        expect(
            within(dialog).getByRole('link', { name: '원본 파일' }),
        ).toHaveAttribute('href', data.units[0].floorPlanUrl);
        await user.click(
            within(dialog).getByRole('button', { name: '평면도 닫기' }),
        );
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    it('닫기와 Escape 취소 후 이전 버튼과 스크롤 잠금을 복원한다', async () => {
        const user = userEvent.setup();
        render(<NoticeHousingSupply data={data} />);
        const trigger = screen.getByRole('button', {
            name: /14형\(청년\) 평면도 크게 보기/,
        });
        const previousOverflow = document.documentElement.style.overflow;
        await user.click(trigger);
        expect(document.documentElement.style.overflow).toBe('hidden');
        fireEvent(
            screen.getByRole('dialog'),
            new Event('cancel', { cancelable: true }),
        );
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
        expect(document.documentElement.style.overflow).toBe(previousOverflow);
    });
    it('처음에는 공식 평면도가 있는 주택형을 보여주고 도면 없는 단지도 선택할 수 있다', async () => {
        render(
            <NoticeHousingSupply
                data={{
                    ...data,
                    units: [data.units[2], ...data.units.slice(0, 2)],
                }}
            />,
        );
        expect(screen.getByRole('img')).toHaveAttribute(
            'src',
            data.units[0].floorPlanUrl,
        );
        await userEvent.selectOptions(
            screen.getByLabelText('단지 선택'),
            data.units[2].housingName,
        );
        expect(screen.getByText('등록된 평면도 없음')).toBeVisible();
    });
    it('공식 확인일은 한국 시간으로 표시한다', () => {
        render(
            <NoticeHousingSupply
                data={{ ...data, checkedAt: '2026-12-01T16:00:00Z' }}
            />,
        );
        expect(screen.getByText('확인 2026-12-02')).toBeInTheDocument();
    });
    it('주택형과 실제 전용면적의 제곱미터 값을 구분하고 정확한 비용을 함께 보여준다', async () => {
        render(<NoticeHousingSupply data={data} />);
        expect(screen.getByText('14.55㎡')).toBeInTheDocument();
        expect(screen.queryByText('약 4.4평')).not.toBeInTheDocument();
        expect(screen.queryByText('14평')).not.toBeInTheDocument();
        expect(screen.getByText('5,220만 원')).toBeInTheDocument();
        expect(screen.getByText('18.3만 원')).toBeInTheDocument();
        expect(
            screen.getByRole('img', {
                name: '확인한 단지 A 14형(청년) 공식 평면도',
            }),
        ).toHaveAttribute('src', data.units[0].floorPlanUrl);
        await userEvent.click(
            screen.getByLabelText('임대조건 원문과 확인일 보기'),
        );
        expect(
            screen.getByRole('link', { name: '임대조건 원문 보기' }),
        ).toHaveAttribute('href', data.sourceUrl);
    });

    it('주택형 선택 시 해당 대상의 이미지·면적·가격을 함께 전환한다', async () => {
        const user = userEvent.setup();
        render(<NoticeHousingSupply data={data} />);
        await user.click(
            screen.getByRole('button', { name: '36형(신혼부부)' }),
        );
        expect(screen.getByText('36.45㎡')).toBeInTheDocument();
        expect(screen.getByText('6,000만 원')).toBeInTheDocument();
        expect(screen.getByText('24만 원')).toBeInTheDocument();
        expect(screen.getByRole('img')).toHaveAttribute(
            'src',
            data.units[1].floorPlanUrl,
        );
        expect(screen.queryByText('5,220만 원')).not.toBeInTheDocument();
    });

    it('단지 변경 시 이전 단지의 주택형·금액을 남기지 않는다', async () => {
        const user = userEvent.setup();
        render(<NoticeHousingSupply data={data} />);
        await user.selectOptions(
            screen.getByRole('combobox', { name: '단지 선택' }),
            '확인한 단지 B',
        );
        expect(screen.getByText('29형(일반)')).toBeInTheDocument();
        expect(screen.getByText('등록된 평면도 없음')).toBeInTheDocument();
        expect(screen.getByText('공식 공고에서 확인')).toBeInTheDocument();
        expect(
            screen.getByText('소득에 따라 100,000~150,000원'),
        ).toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
        expect(screen.queryByText('5,220만 원')).not.toBeInTheDocument();
    });

    it('대상별 주택형이 많으면 전체 명칭을 보존한 선택창에서 금액·면적·근거를 함께 바꾼다', async () => {
        const user = userEvent.setup();
        const units = Array.from({ length: 13 }, (_, index) => ({
            ...data.units[0],
            id: `variant-${index}`,
            housingType: `26A · 대학생·소득 없는 청년 ${index + 1}`,
            exclusiveAreaM2: 26 + index / 100,
            deposit: `${10000000 + index * 10000}원`,
            monthlyRent: `${100000 + index * 10000}원`,
            priceEvidence: {
                label: `공고문 ${index + 1}쪽 · 임대조건`,
                url: `https://apply.lh.or.kr/lhapply/lhFile.do?fileid=987654321#page=${index + 1}`,
                checkedAt: '2026-12-01',
            },
        }));
        render(<NoticeHousingSupply data={{ ...data, units }} />);
        const picker = screen.getByRole('combobox', {
            name: '주택형·공급 대상 선택',
        });
        expect(within(picker).getAllByRole('option')).toHaveLength(13);
        expect(
            screen.queryByRole('group', { name: '주택형·공급 대상 선택' }),
        ).not.toBeInTheDocument();
        await user.selectOptions(picker, units[12].id);
        expect(
            screen.getByRole('heading', { name: units[12].housingType }),
        ).toBeVisible();
        expect(screen.getByText('26.12㎡')).toBeVisible();
        expect(screen.getByText('1,012만 원')).toBeVisible();
        expect(screen.getByText('22만 원')).toBeVisible();
        const toggle = screen.getByLabelText('임대조건 원문과 확인일 보기');
        expect(toggle.closest('details')).not.toHaveAttribute('open');
        await user.click(toggle);
        expect(
            screen.getByRole('link', { name: '공고문 13쪽 · 임대조건' }),
        ).toHaveAttribute('href', '/pdf-viewer.html?file=987654321&page=13');
    });

    it('그림 로딩 실패는 공식 평면도 링크로 복구하고 다른 형의 그림은 표시한다', async () => {
        const user = userEvent.setup();
        render(<NoticeHousingSupply data={data} />);
        fireEvent.error(screen.getByRole('img'));
        expect(
            screen.getByText('평면도를 불러오지 못했어요'),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: '공식 평면도 열기' }),
        ).toHaveAttribute('href', data.units[0].floorPlanUrl);
        await user.click(
            screen.getByRole('button', { name: '36형(신혼부부)' }),
        );
        expect(screen.getByRole('img')).toHaveAttribute(
            'src',
            data.units[1].floorPlanUrl,
        );
    });

    it('비용의 1원 단위를 보존하고 미확인과 0원을 구분한다', () => {
        render(
            <NoticeHousingSupply
                data={{
                    ...data,
                    units: [
                        {
                            ...data.units[0],
                            deposit: '5,220,045원',
                            monthlyRent: '0원',
                        },
                    ],
                }}
            />,
        );
        expect(screen.getByText('522.0045만 원')).toBeInTheDocument();
        expect(screen.getByText('0원')).toBeInTheDocument();
    });

    it('첨부에서 확인한 금액은 그 PDF 쪽과 확인일로 연결한다', async () => {
        render(
            <NoticeHousingSupply
                data={{
                    ...data,
                    units: [
                        {
                            ...data.units[0],
                            priceEvidence: {
                                label: '공고문 3쪽 · 임대조건',
                                url: 'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=987654321#page=3',
                                checkedAt: '2026-12-01',
                            },
                        },
                    ],
                }}
            />,
        );
        expect(screen.getByText('확인 2026-12-01')).not.toBeVisible();
        await userEvent.click(
            screen.getByLabelText('임대조건 원문과 확인일 보기'),
        );
        expect(
            screen.getByRole('link', { name: '공고문 3쪽 · 임대조건' }),
        ).toHaveAttribute('href', '/pdf-viewer.html?file=987654321&page=3');
        expect(screen.getByText('확인 2026-12-01')).toBeInTheDocument();
        expect(screen.queryByText('확인 2026-12-02')).not.toBeInTheDocument();
        expect(
            screen.queryByRole('link', { name: '임대조건 원문 보기' }),
        ).not.toBeInTheDocument();
    });

    it.each([
        'https://other.test/image.png',
        'javascript:alert(1)',
        'https://apply.lh.or.kr/unknown.jpg',
    ])(
        '공식 평면도 경로가 아니면 외부 이미지를 요청하지 않는다: %s',
        (floorPlanUrl) => {
            render(
                <NoticeHousingSupply
                    data={{
                        ...data,
                        units: [{ ...data.units[0], floorPlanUrl }],
                    }}
                />,
            );
            expect(screen.queryByRole('img')).not.toBeInTheDocument();
            expect(screen.getByText('등록된 평면도 없음')).toBeInTheDocument();
        },
    );

    it.each(['PENDING', 'UNAVAILABLE'] as const)(
        '미확인 자료는 가격과 도면으로 공개하지 않는다: %s',
        (state) => {
            render(<NoticeHousingSupply data={{ ...data, state }} />);
            expect(
                screen.queryByRole('heading', { name: '주택형·임대조건' }),
            ).not.toBeInTheDocument();
        },
    );
});
