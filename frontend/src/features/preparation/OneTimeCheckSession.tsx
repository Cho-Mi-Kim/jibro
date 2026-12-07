import { showQuestionEvidence } from '../housing/conditionOverview';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Answer, Notice } from '../housing/types';
import {
    answerableQuestions,
    questionKind,
    validSubmittedAnswer,
} from '../housing/questions';
import { PartialGuidanceNotice } from '../housing/ReviewIssues';
import { EvidenceLink } from '../housing/EvidenceLink';
import { Button, Card } from '../../shared/ui/ui';
import { handleDisclosureCardClick } from '../../shared/ui/handleDisclosureCardClick';
import { QuestionInput } from './QuestionInput';
import { QuestionPrompt } from './QuestionPrompt';
import { QuestionSteps } from './QuestionSteps';
import {
    oneTimeCheckApi,
    type OneTimeCheckResult as Result,
} from './oneTimeCheckApi';
import { OneTimeCheckResult } from './OneTimeCheckResult';
import styles from './OneTimeCheck.module.css';
import { answerConflictMessages } from '../housing/answerDependencies';
import { getQuestionStep } from './questionNavigation';
import { updateApplicantAnswer } from './applicantQuestion';
import { applicantInputQuestions } from '../housing/preparationApplicability';
import { useSession } from '../auth/useSession';
import { useRememberedAnswer } from './useRememberedAnswer';
import { RememberedAnswerNotice } from './RememberedAnswerNotice';

export function OneTimeCheckSession({ notice }: { notice: Notice }) {
    const { user } = useSession();
    return (
        <OneTimeQuestions
            key={`${user?.id ?? 'guest'}:${notice.id}:${notice.version}`}
            notice={notice}
        />
    );
}

function OneTimeQuestions({ notice }: { notice: Notice }) {
    const [answers, setAnswers] = useState<Record<string, Answer>>({});
    const [reuseEnabled, setReuseEnabled] = useState(true);
    const [questionId, setQuestionId] = useState<string | null>(null);
    function questionsFor(nextAnswers: Record<string, Answer>) {
        return answerableQuestions(
            applicantInputQuestions({ ...notice, answers: nextAnswers }),
            (notice.documentTemplates ?? []).flatMap((document) =>
                document.conditionQuestionId
                    ? [document.conditionQuestionId]
                    : [],
            ),
        );
    }
    const questions = questionsFor(answers);
    const step = getQuestionStep(
        { questions, answers },
        questionId ?? questions[0]?.id,
        notice.questions,
    );
    const [result, setResult] = useState<Result | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const request = useRef({ version: 0 });
    const busy = useRef(false);
    const question = questions[step];
    const remembered = useRememberedAnswer({
        question,
        questions: notice.questions,
        answers,
        scope: `${notice.id}:${notice.version}`,
        enabled: reuseEnabled,
    });
    const displayedAnswers =
        question && remembered.answer !== undefined
            ? { ...answers, [question.id]: remembered.answer }
            : answers;
    const clear = useCallback(() => {
        request.current.version++;
        busy.current = false;
        setAnswers({});
        setResult(null);
        setQuestionId(null);
        setError('');
        setPending(false);
        setReuseEnabled(false);
    }, []);
    useEffect(() => {
        const lifetime = request.current;
        function restore(event: PageTransitionEvent) {
            if (event.persisted) clear();
        }
        window.addEventListener('pagehide', clear);
        window.addEventListener('pageshow', restore);
        return () => {
            lifetime.version++;
            window.removeEventListener('pagehide', clear);
            window.removeEventListener('pageshow', restore);
        };
    }, [clear]);
    async function advance(next: Record<string, Answer>, automatic = false) {
        const question = questions[step];
        if (
            busy.current ||
            (question && !validSubmittedAnswer(question, next[question.id]))
        )
            return;
        if (
            automatic &&
            question &&
            answerConflictMessages(
                question,
                next[question.id],
                next,
                notice.questions,
            ).length
        )
            return;
        setAnswers(next);
        const nextQuestions = questionsFor(next);
        const currentIndex = nextQuestions.findIndex(
            (item) => item.id === question?.id,
        );
        if (currentIndex < nextQuestions.length - 1) {
            setQuestionId(nextQuestions[currentIndex + 1].id);
            return;
        }
        busy.current = true;
        setPending(true);
        setError('');
        const currentRequest = ++request.current.version;
        try {
            const evaluated = await oneTimeCheckApi.evaluate(
                notice.id,
                notice.version,
                next,
            );
            if (currentRequest === request.current.version)
                setResult(evaluated);
        } catch (failure) {
            if (currentRequest === request.current.version)
                setError(
                    failure instanceof Error
                        ? failure.message
                        : '확인하지 못했습니다. 다시 시도해 주세요.',
                );
        } finally {
            if (currentRequest === request.current.version) {
                busy.current = false;
                setPending(false);
            }
        }
    }
    return (
        <div className={styles.content} data-question-page>
            {!result && (
                <p>내 상황을 알려주시면 필요한 서류와 신청 준비를 안내해요.</p>
            )}
            <p className={styles.privacy}>
                계정에 저장하지 않아요. 확인을 위해 서버에서 잠시 처리하며,
                화면을 나가거나 새로고침하면 답변과 결과가 사라집니다.
            </p>
            {result ? (
                <OneTimeCheckResult
                    result={result}
                    templates={notice.documentTemplates}
                    schedules={notice.schedules}
                    guideState={notice.guideState}
                    onEdit={() => {
                        setQuestionId(
                            questions[
                                getQuestionStep(
                                    { questions, answers },
                                    undefined,
                                    notice.questions,
                                )
                            ]?.id ?? null,
                        );
                        setResult(null);
                    }}
                    onClear={clear}
                />
            ) : (
                <>
                    <PartialGuidanceNotice issues={notice.reviewIssues} />
                    {question && (
                        <QuestionSteps
                            questions={questions}
                            step={step}
                            answers={answers}
                            dependencyQuestions={notice.questions}
                        />
                    )}
                    <Card
                        onClick={
                            question ? handleDisclosureCardClick : undefined
                        }
                    >
                        {question ? (
                            <fieldset
                                className={styles.questions}
                                key={question.id}
                            >
                                <RememberedAnswerNotice {...remembered} />
                                <QuestionPrompt
                                    question={question}
                                    reviewIssues={notice.reviewIssues}
                                    answers={displayedAnswers}
                                    questions={notice.questions}
                                />
                                <QuestionInput
                                    question={question}
                                    answers={displayedAnswers}
                                    questions={notice.questions}
                                    value={displayedAnswers[question.id]}
                                    disabled={pending}
                                    onRepeatChoice={() =>
                                        void advance(displayedAnswers, true)
                                    }
                                    onChange={(value) => {
                                        const next = updateApplicantAnswer(
                                            notice.questions,
                                            answers,
                                            question.id,
                                            value,
                                        );
                                        setAnswers(next);
                                        if (questionKind(question) === 'SINGLE')
                                            void advance(next, true);
                                    }}
                                />
                                {showQuestionEvidence(question) && (
                                    <EvidenceLink
                                        evidence={question.evidence}
                                    />
                                )}
                            </fieldset>
                        ) : (
                            <p>이 공고의 공통 서류 안내를 확인할 수 있어요.</p>
                        )}
                        {error && <p role="alert">{error}</p>}
                        <div className={styles.actions}>
                            <Button
                                className="secondary"
                                disabled={!step || pending}
                                onClick={() =>
                                    setQuestionId(questions[step - 1].id)
                                }
                            >
                                이전
                            </Button>
                            <Button
                                disabled={
                                    pending ||
                                    (!!question &&
                                        !validSubmittedAnswer(
                                            question,
                                            displayedAnswers[question.id],
                                        ))
                                }
                                onClick={() => void advance(displayedAnswers)}
                            >
                                {pending
                                    ? '확인 중…'
                                    : step < questions.length - 1
                                      ? '다음'
                                      : '결과 확인'}
                            </Button>
                        </div>
                    </Card>
                </>
            )}
        </div>
    );
}
