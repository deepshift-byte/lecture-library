import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { startQuiz, submitQuiz } from "@/app/actions/student";
import { SubmitButton } from "@/components/client";
import { QuizForm } from "./quiz-form";
import { pct } from "@/lib/util";

export const dynamic = "force-dynamic";
export const metadata = { title: "Quiz" };

const LETTERS = "ABCDEFGH";

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireStudent();
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [a] = await db
    .select()
    .from(t.quizAttempts)
    .where(and(eq(t.quizAttempts.id, id), eq(t.quizAttempts.studentId, s.id)));
  if (!a) notFound();
  const [ch] = await db
    .select({ id: t.chapters.id, number: t.chapters.number, title: t.chapters.title, code: t.courses.code })
    .from(t.chapters)
    .innerJoin(t.courses, eq(t.courses.id, t.chapters.courseId))
    .where(eq(t.chapters.id, a.chapterId));
  const qs = await db
    .select()
    .from(t.questions)
    .where(sql`${t.questions.id} in ${a.items.map((i) => i.q)}`);
  const byId = new Map(qs.map((q) => [q.id, q]));
  const items = a.items.filter((i) => byId.has(i.q));
  const heading = (
    <>
      <Link href={`/learn/chapters/${ch.id}`} className="text-sm text-brand-600 hover:underline">
        ← {ch.code} · Chapter {ch.number}
      </Link>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Quiz: {ch.title}</h1>
    </>
  );

  if (!a.submittedAt) {
    const view = items.map((it) => {
      const q = byId.get(it.q)!;
      return { text: q.text, options: it.order.map((o) => q.options[o]) };
    });
    return (
      <div className="mx-auto max-w-3xl">
        {heading}
        <p className="mt-1 text-sm text-slate-500">{view.length} questions. Choose one answer for each, then submit to see your result.</p>
        <QuizForm attemptId={a.id} questions={view} action={submitQuiz} />
      </div>
    );
  }

  const score = a.score ?? 0;
  const p = pct(score, a.total);
  const verdict = p >= 80 ? "Excellent work!" : p >= 70 ? "Well done." : p >= 50 ? "Good effort. Review the notes and try again." : "Keep going. Read the chapter notes, then retake the quiz.";
  return (
    <div className="mx-auto max-w-3xl">
      {heading}
      <div className={`card mt-6 p-6 text-center ${p >= 70 ? "border-emerald-200" : p >= 50 ? "border-amber-200" : "border-red-200"}`}>
        <div className="text-5xl font-extrabold tabular-nums text-slate-900">{p}%</div>
        <div className="mt-1 text-slate-600">
          {score} correct out of {a.total}
        </div>
        <div className="mt-2 font-semibold text-slate-800">{verdict}</div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <form action={startQuiz}>
            <input type="hidden" name="chapterId" value={ch.id} />
            <SubmitButton pendingText="Preparing…">
              <RotateCcw className="h-4 w-4" /> Retake with new questions
            </SubmitButton>
          </form>
          <Link href={`/learn/chapters/${ch.id}`} className="btn-secondary">
            Back to chapter
          </Link>
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-bold text-slate-900">Review your answers</h2>
      <ol className="space-y-4">
        {items.map((it, i) => {
          const q = byId.get(it.q)!;
          const right = it.chosen === q.answerIndex;
          return (
            <li key={i} className={`card p-5 ${right ? "border-emerald-200" : "border-red-200"}`}>
              <div className="flex gap-2">
                {right ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
                <p className="font-medium text-slate-900">
                  {i + 1}. {q.text}
                </p>
              </div>
              <ul className="mt-3 space-y-1.5 pl-7 text-sm">
                {it.order.map((o, pos) => {
                  const isAns = o === q.answerIndex;
                  const isChosen = o === it.chosen;
                  return (
                    <li
                      key={o}
                      className={`rounded-lg px-3 py-1.5 ${isAns ? "bg-emerald-50 font-semibold text-emerald-800" : isChosen ? "bg-red-50 text-red-800 line-through" : "text-slate-600"}`}
                    >
                      {LETTERS[pos]}. {q.options[o]}
                      {isAns && " ✓"}
                      {isChosen && !isAns && " (your answer)"}
                    </li>
                  );
                })}
              </ul>
              {it.chosen === null && <p className="mt-2 pl-7 text-xs font-semibold text-red-700">Not answered</p>}
              {q.explanation && <p className="mt-3 rounded-lg bg-slate-50 p-3 pl-7 text-sm text-slate-600">{q.explanation}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
