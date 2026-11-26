"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/client";

const LETTERS = "ABCDEFGH";

export function QuizForm({ attemptId, questions, action }: { attemptId: string; questions: { text: string; options: string[] }[]; action: (fd: FormData) => Promise<void> }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const done = Object.keys(answers).length;
  return (
    <form
      action={action}
      className="mt-6 space-y-4"
      onSubmit={(e) => {
        if (done < questions.length && !confirm(`You have answered ${done} of ${questions.length} questions. Submit anyway?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="attemptId" value={attemptId} />
      {questions.map((q, i) => (
        <fieldset key={i} className="card p-5">
          <legend className="sr-only">Question {i + 1}</legend>
          <p className="font-medium text-slate-900">
            {i + 1}. {q.text}
          </p>
          <div className="mt-3 space-y-2">
            {q.options.map((o, pos) => (
              <label
                key={pos}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-sm transition ${
                  answers[i] === pos ? "border-brand-500 bg-brand-50 text-brand-900" : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <input type="radio" name={`q${i}`} value={pos} className="mt-0.5 accent-brand-600" onChange={() => setAnswers((a) => ({ ...a, [i]: pos }))} />
                <span>
                  <span className="font-semibold">{LETTERS[pos]}.</span> {o}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <span className="text-sm text-slate-600">
          Answered <b>{done}</b> of {questions.length}
        </span>
        <SubmitButton pendingText="Marking…">Submit answers</SubmitButton>
      </div>
    </form>
  );
}
