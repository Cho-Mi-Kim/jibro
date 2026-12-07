import { call, clearToken, setToken } from '../../shared/api/transport';
import { noticeRegionQuery } from './noticeRegions';
import { withReviewedConditions } from './reviewedConditionPresentation';
import type {
    Answer,
    Collection,
    DocumentState,
    GuidePageData,
    Notice,
    NoticeListItem,
    Page,
    Preparation,
    PreparationListItem,
    Review,
    User,
} from './types';
export const api = {
    meta: () =>
        call<{
            sampleData: boolean;
            trialAvailable?: boolean;
            trialNoticeId?: string;
        }>('/meta'),
    providers: () => call<string[]>('/auth/providers'),
    notices: (query: string) =>
        call<Page<NoticeListItem>>('/notices?' + noticeRegionQuery(query)),
    filters: () =>
        call<{ regions: string[]; types: string[] }>('/notices/filters'),
    notice: (id: string) =>
        call<Notice>('/notices/' + encodeURIComponent(id)).then(
            withReviewedConditions,
        ),
    me: () => call<User>('/users/me'),
    startTrial: async () => {
        const result = await call<{ accessToken: string; user: User }>(
            '/auth/trial',
            'POST',
        );
        setToken(result.accessToken);
        return result.user;
    },
    login: async (email: string, password: string, keepSignedIn = false) => {
        const result = await call<{ accessToken: string; user: User }>(
            '/auth/login',
            'POST',
            { email, password, keepSignedIn },
        );
        setToken(result.accessToken);
        return result.user;
    },
    signup: (name: string, email: string, password: string) =>
        call<void>('/auth/signup', 'POST', { name, email, password }),
    logout: async () => {
        await call('/auth/logout', 'POST');
        clearToken();
    },
    preparations: () => call<PreparationListItem[]>('/preparations'),
    answerMemory: () =>
        call<import('./applicantAnswerMemory').ApplicantAnswerHistory[]>(
            '/preparations/answer-memory',
        ),
    preparation: (id: string) =>
        call<Preparation>('/preparations/' + encodeURIComponent(id)).then(
            withReviewedConditions,
        ),
    start: (noticeId: string, version: number) =>
        call<Preparation>('/preparations', 'POST', { noticeId, version }),
    refreshPreparation: (id: string, revision: number, version: number) =>
        call<Preparation>('/preparations/' + id + '/refresh', 'POST', {
            revision,
            version,
        }),
    answers: (
        id: string,
        revision: number,
        answers: Record<string, Answer>,
        answeredQuestionId?: string,
    ) =>
        call<Preparation>('/preparations/' + id + '/answers', 'PUT', {
            revision,
            answers,
            answeredQuestionId,
        }),
    document: (
        id: string,
        documentId: string,
        revision: number,
        state: DocumentState,
        note: string,
    ) =>
        call<Preparation>(
            '/preparations/' + id + '/documents/' + documentId,
            'PATCH',
            { revision, state, note },
        ),
    followUp: (
        id: string,
        revision: number,
        record: import('./types').FollowUpRecord,
    ) =>
        call<Preparation>('/preparations/' + id + '/follow-up', 'PUT', {
            revision,
            ...record,
        }),
    schedule: (
        id: string,
        scheduleId: string,
        revision: number,
        recorded: boolean,
    ) =>
        call<Preparation>(
            '/preparations/' + id + '/schedules/' + scheduleId,
            'PATCH',
            { revision, recorded },
        ),
    guides: (query: string) => call<GuidePageData>('/guides?' + query),
    reviews: () => call<Review[]>('/admin/reviews'),
    review: (
        id: string,
        review: Pick<Review, 'basic' | 'guide' | 'reason' | 'revision'>,
    ) => call<Review>('/admin/reviews/' + id, 'PATCH', review),
    collections: () => call<Collection[]>('/admin/collections'),
    collect: (startPage = 1) =>
        call<Collection>('/admin/collections?startPage=' + startPage, 'POST'),
    draft: (id: string) => call<unknown>('/admin/reviews/' + id + '/draft'),
    saveDraft: (id: string, revision: number, draft: unknown) =>
        call<Review>('/admin/reviews/' + id + '/draft', 'PUT', {
            revision,
            draft,
        }),
};
