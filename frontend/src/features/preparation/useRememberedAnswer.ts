import { useEffect, useState } from 'react';
import { useSession } from '../auth/useSession';
import { api } from '../housing/api';
import type { Answer, Question } from '../housing/types';
import {
    rememberedApplicantAnswer,
    type ApplicantAnswerHistory,
} from '../housing/applicantAnswerMemory';

export function useRememberedAnswer({
    question,
    questions,
    answers,
    scope,
    preparationId,
    enabled = true,
}: {
    question?: Question;
    questions: readonly Question[];
    answers: Readonly<Record<string, Answer>>;
    scope: string;
    preparationId?: string;
    enabled?: boolean;
}) {
    const { user } = useSession();
    const owner = user?.id;
    const key = `${owner ?? ''}:${scope}`;
    const [loaded, setLoaded] = useState<{
        key: string;
        history: ApplicantAnswerHistory[];
        failed?: boolean;
    }>();
    const [dismissed, setDismissed] = useState<{ key: string; ids: string[] }>({
        key: '',
        ids: [],
    });
    useEffect(() => {
        if (!owner || !enabled) return;
        let active = true;
        void api
            .answerMemory()
            .then((history) => {
                if (active) setLoaded({ key, history });
            })
            .catch(() => {
                if (active) setLoaded({ key, history: [], failed: true });
            });
        return () => {
            active = false;
        };
    }, [owner, key, enabled]);
    const answer =
        enabled &&
        owner &&
        loaded?.key === key &&
        question &&
        !(dismissed.key === key && dismissed.ids.includes(question.id))
            ? rememberedApplicantAnswer(
                  question,
                  questions,
                  answers,
                  loaded.history,
                  preparationId,
              )
            : undefined;
    return {
        answer,
        failed: !!owner && loaded?.key === key && loaded.failed,
        dismiss: () =>
            question &&
            setDismissed((old) => ({
                key,
                ids: [...(old.key === key ? old.ids : []), question.id],
            })),
    };
}
