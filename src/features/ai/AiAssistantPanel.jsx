import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import { useAskAdvice } from '../../hooks/useAi.js'
import { useSkillIndex } from '../../hooks/useSkills.js'
import { AI_QUESTION_MAX } from '../../lib/validation.js'
import { ApiError } from '../../lib/errors.js'
import { Button, Skeleton } from '../../components/ui.jsx'
import { cx } from '../../lib/cx.js'
import { SkillChip } from '../../components/SkillChip.jsx'

const PRESETS = [
  'What should I learn next?',
  'What skills am I missing?',
  'Give me a learning path from Java to Microservices.',
]

/** answer is Markdown; rehype-sanitize strips anything the model should not be emitting. */
function Answer({ markdown }) {
  return (
    <div
      className={cx(
        'prose-sm max-w-none space-y-3 text-sm leading-relaxed text-ink-200',
        '[&_a]:text-brand-300 [&_a]:underline [&_code]:rounded [&_code]:bg-ink-800 [&_code]:px-1',
        '[&_h1]:text-base [&_h1]:font-semibold [&_h1]:text-ink-50',
        '[&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-ink-50',
        '[&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-ink-50',
        '[&_li]:ml-5 [&_ol]:list-decimal [&_strong]:text-ink-50 [&_ul]:list-disc',
      )}
    >
      <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{markdown}</ReactMarkdown>
    </div>
  )
}

function LoadingAnswer() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-11/12" />
      <Skeleton className="h-3 w-9/12" />
      <Skeleton className="h-3 w-10/12" />
      <p className="pt-1 text-xs text-ink-500">
        The assistant reads your graph before answering. This usually takes a few seconds.
      </p>
    </div>
  )
}

export function AiAssistantPanel({ className }) {
  const [question, setQuestion] = useState('')
  const [lastAsked, setLastAsked] = useState(null)
  const { index } = useSkillIndex()
  const advice = useAskAdvice()

  const ask = (text) => {
    const trimmed = text.trim()
    if (!trimmed || advice.isPending) return
    setLastAsked(trimmed)
    advice.mutate(trimmed.slice(0, AI_QUESTION_MAX))
  }

  const onSubmit = (event) => {
    event.preventDefault()
    ask(question)
  }

  // 503 AI_UNAVAILABLE is the model call failing. Only this panel is affected; the rest of
  // the app keeps working, so the retry lives here rather than in a global toast.
  const isAiDown = advice.error instanceof ApiError && advice.error.isAiUnavailable

  return (
    <section className={cx('card', className)} aria-labelledby="ai-panel-heading">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-900/60 text-brand-200">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2zm6 12l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z" />
          </svg>
        </span>
        <div>
          <h2 id="ai-panel-heading" className="text-base font-semibold text-ink-50">
            Ask the assistant
          </h2>
          <p className="text-xs text-ink-400">Answers are grounded in your skill graph.</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              setQuestion(preset)
              ask(preset)
            }}
            disabled={advice.isPending}
            className="rounded-full border border-ink-700 bg-ink-800/60 px-3 py-1.5 text-xs text-ink-200 transition-colors hover:border-brand-600 hover:text-brand-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {preset}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="space-y-2">
        <label htmlFor="ai-question" className="sr-only">
          Your question
        </label>
        <textarea
          id="ai-question"
          rows={3}
          className="input resize-y"
          placeholder="Ask anything about your path, e.g. why Spring Boot before REST APIs?"
          maxLength={AI_QUESTION_MAX}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) onSubmit(event)
          }}
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-ink-500">
            {question.length}/{AI_QUESTION_MAX}
          </span>
          <Button type="submit" loading={advice.isPending} disabled={!question.trim()}>
            {advice.isPending ? 'Thinking' : 'Ask'}
          </Button>
        </div>
      </form>

      <div className="mt-5 border-t border-ink-800 pt-5">
        {advice.isPending ? (
          <LoadingAnswer />
        ) : advice.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-red-900/70 bg-red-950/40 p-4 text-sm text-red-200"
          >
            <p>
              {isAiDown
                ? 'The assistant is temporarily unavailable. Everything else on this page still works.'
                : advice.error?.message || 'The assistant could not answer that.'}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => lastAsked && ask(lastAsked)}
            >
              Retry
            </Button>
          </div>
        ) : advice.data ? (
          <div className="space-y-5">
            {lastAsked ? (
              <p className="text-xs italic text-ink-500">You asked: {lastAsked}</p>
            ) : null}

            <Answer markdown={advice.data.answer} />

            {advice.data.recommendedSkills.length ? (
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Recommended next
                </h3>
                <ul className="flex flex-wrap gap-2">
                  {advice.data.recommendedSkills.map((name) => (
                    <li key={name}>
                      {/* Names, not ids - resolved through the cached catalogue. */}
                      <SkillChip
                        name={name}
                        skillId={index.get(name.trim().toLowerCase())?.id ?? null}
                        tone="brand"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {advice.data.reasoning.length ? (
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Why
                </h3>
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink-300">
                  {advice.data.reasoning.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-ink-500">
            Pick a starter question above, or write your own. The assistant sees your current skills
            and your target role.
          </p>
        )}
      </div>
    </section>
  )
}
