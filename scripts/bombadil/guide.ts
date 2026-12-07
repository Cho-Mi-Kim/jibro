import { always, eventually } from '@antithesishq/bombadil';
import { actions, extract, registerCustomAction } from '@antithesishq/bombadil/browser';
export { noUncaughtExceptions, noUnhandledPromiseRejections, noHttpErrorCodes } from '@antithesishq/bombadil/browser/defaults/properties';

const guide = extract(({ document }) => {
    const topics = [...document.querySelectorAll('nav[aria-label="가이드 주제"] button')];
    return {
        topics: topics.length,
        active: topics.filter((button) => button.getAttribute('aria-pressed') === 'true').length,
        expanded: document.querySelectorAll('details[name="guide-questions"][open]').length,
        questions: document.querySelectorAll('details[name="guide-questions"] summary').length,
    };
});

export const guideLoads = eventually(() => guide.current.topics > 0 && guide.current.questions > 0).within(20, 'seconds');
export const oneSelectedTopic = always(() => guide.current.active <= 1);
export const oneExpandedAnswer = always(() => guide.current.expanded <= 1);

const select = registerCustomAction('selectGuideControl', (document, _window, kind: string, index: number) => {
    const selector = kind === 'topic' ? 'nav[aria-label="가이드 주제"] button' : 'details[name="guide-questions"] summary';
    document.querySelectorAll<HTMLElement>(selector)[index]?.click();
});
export const explore = actions(() => [
    'Wait',
    ...Array.from({ length: guide.current.topics }, (_, i) => select('topic', i)),
    ...Array.from({ length: guide.current.questions }, (_, i) => select('question', i)),
]);
