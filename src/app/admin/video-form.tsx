import { asc, eq, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { saveVideo } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/client";
import { ChoiceField, Field } from "@/components/forms";
import { listLabels } from "@/lib/lists";

type V = typeof t.videos.$inferSelect;

export async function VideoForm({ v, chapterId }: { v?: V; chapterId?: number }) {
  const chapters = await db
    .select({ id: t.chapters.id, number: t.chapters.number, title: t.chapters.title, code: t.courses.code, name: t.courses.name })
    .from(t.chapters)
    .innerJoin(t.courses, eq(t.courses.id, t.chapters.courseId))
    .where(isNull(t.chapters.deletedAt))
    .orderBy(asc(t.courses.code), asc(t.chapters.number));
  const preset = chapters.find((c) => c.id === (v?.chapterId ?? chapterId));
  const cats = await listLabels("video_category", v?.category);
  const defaultCat = v?.category ?? (preset && cats.includes(preset.name) ? preset.name : "");
  return (
    <ActionForm action={saveVideo} className="space-y-4">
      {v && <input type="hidden" name="id" value={v.id} />}
      <Field name="youtube" label="YouTube link" required defaultValue={v ? `https://youtu.be/${v.youtubeId}` : ""} placeholder="https://youtu.be/…" />
      <Field name="title" label="Title" required defaultValue={v?.title ?? (preset ? `${preset.code} Chapter ${preset.number}: ${preset.title}` : "")} />
      <div>
        <label className="label" htmlFor="description">
          Description
        </label>
        <textarea id="description" name="description" rows={2} className="input" defaultValue={v?.description ?? ""} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="chapterId">
            Chapter (optional)
          </label>
          <select id="chapterId" name="chapterId" className="input" defaultValue={preset?.id ?? ""}>
            <option value="">Not linked to a chapter</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · Ch {c.number}: {c.title}
              </option>
            ))}
          </select>
        </div>
        <ChoiceField name="category" label="Category" options={cats} defaultValue={defaultCat} required placeholder="e.g. Principles of Electronics" />
      </div>
      <Field
        name="downloadUrl"
        label="Download link (optional)"
        defaultValue={v?.downloadUrl ?? ""}
        placeholder="https://drive.google.com/… link to the MP4 file"
      />
      <p className="-mt-2 text-xs text-slate-500">YouTube does not allow downloads. To let students download this lecture, upload the video file to Google Drive or Dropbox and paste its share link here.</p>
      <Field name="sortOrder" label="Order within category" type="number" defaultValue={v?.sortOrder ?? 0} />
      <SubmitButton pendingText="Saving…">{v ? "Save video" : "Add video"}</SubmitButton>
    </ActionForm>
  );
}
