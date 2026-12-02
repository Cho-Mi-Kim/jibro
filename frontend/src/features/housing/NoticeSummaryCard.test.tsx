import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { NoticeSummaryCard } from './NoticeSummaryCard';

const scrollToCard = vi.fn();
vi.mock('./useNoticeDetailScroll', () => ({
    useNoticeDetailScroll: () => ({ cardRef: { current: null }, scrollToCard }),
}));

it('카드 본문과 펼치기·접기는 정렬하고 근거 링크는 따로 정렬하지 않는다', () => {
    render(
        <NoticeSummaryCard
            title="요약"
            rows={[{ text: '내용' }]}
            explanationLabel="근거 보기"
        >
            <p>펼친 본문</p>
            <a href="#source" onClick={(event) => event.preventDefault()}>
                근거
            </a>
        </NoticeSummaryCard>,
    );
    fireEvent.click(screen.getByText('내용'));
    expect(scrollToCard).toHaveBeenCalledTimes(1);
    const toggle = screen.getByLabelText('근거 보기');
    expect(toggle.closest('details')).toHaveAttribute('open');
    fireEvent.click(toggle);
    expect(toggle.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(toggle);
    expect(scrollToCard).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByText('근거'));
    expect(toggle.closest('details')).toHaveAttribute('open');
    expect(scrollToCard).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByText('펼친 본문'));
    expect(toggle.closest('details')).not.toHaveAttribute('open');
    const card = toggle.closest('section')!;
    fireEvent.click(card);
    expect(toggle.closest('details')).toHaveAttribute('open');
    fireEvent.click(card);
    expect(toggle.closest('details')).not.toHaveAttribute('open');
    expect(scrollToCard).toHaveBeenCalledTimes(6);
});

it('선택 가능한 미리보기도 같은 카드에서 보여주고 선택 동작은 설명을 펼치지 않는다', () => {
    scrollToCard.mockClear();
    render(
        <NoticeSummaryCard
            title="주택 요약"
            preview={
                <div>
                    <label htmlFor="housing">단지</label>
                    <select id="housing">
                        <option>단지 A</option>
                    </select>
                    <p>주택형·금액</p>
                </div>
            }
            explanationLabel="임대조건 근거 보기"
        >
            <p>공식 근거</p>
        </NoticeSummaryCard>,
    );
    const picker = screen.getByRole('combobox', { name: '단지' });
    expect(picker.closest('p')).toBeNull();
    fireEvent.click(picker);
    expect(scrollToCard).not.toHaveBeenCalled();
    const toggle = screen.getByLabelText('임대조건 근거 보기');
    expect(toggle.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('주택형·금액'));
    expect(toggle.closest('details')).toHaveAttribute('open');
    expect(scrollToCard).toHaveBeenCalledTimes(1);
});
