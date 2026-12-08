import { always, eventually } from '@antithesishq/bombadil';
import { actions, extract, registerCustomAction } from '@antithesishq/bombadil/browser';
export { noUncaughtExceptions, noUnhandledPromiseRejections, noHttpErrorCodes } from '@antithesishq/bombadil/browser/defaults/properties';

const guide = extract(({ document }) => {
    const topics = [...document.querySelectorAll('nav[aria-label="가이드 주제"] button')];
    const path = document.location.pathname;
    const publicLinks = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')]
        .filter((link) => link.origin === document.location.origin &&
            /^\/(guide|notices(?:\/[a-f0-9-]{36})?)$/.test(link.pathname) && link.pathname !== path)
        .map((link) => link.pathname);
    return {
        links: path.startsWith('/jibro/') || (path === '/guide' && !document.querySelector('details[name="guide-questions"]')) ? [] : [...new Set(publicLinks)],
        noticeToggle: path === '/notices' && Boolean(document.querySelector('button[aria-expanded][aria-label="준비 검증 공고"]')),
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
const openPublicLink = registerCustomAction('openPublicLink', (document, _window, path: string) => {
    const link = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].find(
        (item) => item.origin === document.location.origin && item.pathname === path,
    );
    link?.click();
});
const showNotice = registerCustomAction('showFixtureNotice', (document) => {
    document.querySelector<HTMLElement>('button[aria-expanded][aria-label="준비 검증 공고"]')?.click();
});
export const explore = actions(() => [
    'Wait',
    ...(guide.current.topics && !guide.current.questions ? [] : guide.current.links.map((path) => openPublicLink(path))),
    ...(guide.current.noticeToggle ? [showNotice()] : []),
    ...Array.from({ length: guide.current.topics }, (_, i) => select('topic', i)),
    ...Array.from({ length: guide.current.questions }, (_, i) => select('question', i)),
]);
