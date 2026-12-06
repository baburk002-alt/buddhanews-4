import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/contexts/I18nContext";
import { AdminPageHeader, ConfirmDialog, StatusBadge } from "@/components/admin/AdminUI";
import { getAdminToken, getUserRole, type UserRole } from "@/lib/adminAuth";

type LangTab = "en" | "ps" | "fa";

interface D1Article {
  id: number;
  slug: string;
  category: string;
  subcategory: string | null;
  status: string;
  breaking?: boolean | number;
  author_name: string;
  author_avatar?: string | null;
  author_location?: string | null;
  author_bio?: string | null;
  bio_en?: string | null;
  bio_ps?: string | null;
  bio_fa?: string | null;
  cover_image: string | null;
  video_url?: string | null;
  views: number;
  title_en: string;
  summary_en: string;
  content_en: string;
  title_ps: string | null;
  summary_ps: string | null;
  content_ps: string | null;
  title_fa: string | null;
  summary_fa: string | null;
  content_fa: string | null;
  updated_at: string;
}

type StatusFilter = "all" | "draft" | "pending_approval" | "published" | "archived";

const EMPTY_FORM = {
  title_en: "",
  summary_en: "",
  content_en: "",
  bio_en: "",
  title_ps: "",
  summary_ps: "",
  content_ps: "",
  bio_ps: "",
  title_fa: "",
  summary_fa: "",
  content_fa: "",
  bio_fa: "",
  category: "world",
  status: "published",
  breaking: false,
  author_name: "Buddha Newsroom",
  author_location: "",
  author_avatar: "",
  author_bio: "",
  cover_image: "",
  video_url: "",
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("د فایل لوستلو کې ستونزه راغله."));
    reader.readAsDataURL(file);
  });
}

export default function Articles() {
  const { formatDate, locale } = useI18n();
  const [role, setRole] = useState<UserRole>(() => getUserRole() || "owner");
  const isReporter = role === "reporter";

  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [articles, setArticles] = useState<D1Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<D1Article | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<D1Article | null>(null);
  const [activeLang, setActiveLang] = useState<LangTab>("en");
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const syncRole = () => setRole(getUserRole() || "owner");
    window.addEventListener("buddhanews-admin-auth", syncRole);
    return () => window.removeEventListener("buddhanews-admin-auth", syncRole);
  }, []);

  useEffect(() => {
    if (locale === "ps" || locale === "fa" || locale === "en") {
      setActiveLang(locale);
    }
  }, [locale]);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/articles?${params.toString()}`);
      const data = (await res.json()) as {
        success?: boolean;
        articles?: D1Article[];
        error?: string;
      };

      if (!res.ok || !data.success) {
        throw new Error(data.error || "د خبرونو په راوستلو کې ستونزه راغله.");
      }

      setArticles(data.articles ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "د خبرونو په راوستلو کې ستونزه راغله.");
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  function openCreateModal() {
    setEditingArticle(null);
    setActiveLang(locale === "ps" || locale === "fa" ? locale : "en");
    setForm({
      ...EMPTY_FORM,
      status: isReporter ? "pending_approval" : "published",
    });
    setEditorOpen(true);
  }

  function openEditModal(article: D1Article) {
    if (isReporter) {
      toast.info("خبریالان یوازې نوی راپور لېږلی شي؛ سمونه او تصویب د Chief Editor په واک کې دي.");
      return;
    }
    setEditingArticle(article);
    setActiveLang(locale === "ps" || locale === "fa" ? locale : "en");
    setForm({
      title_en: article.title_en || "",
      summary_en: article.summary_en || "",
      content_en: article.content_en || "",
      bio_en: article.bio_en || article.author_bio || "",
      title_ps: article.title_ps || "",
      summary_ps: article.summary_ps || "",
      content_ps: article.content_ps || "",
      bio_ps: article.bio_ps || "",
      title_fa: article.title_fa || "",
      summary_fa: article.summary_fa || "",
      content_fa: article.content_fa || "",
      bio_fa: article.bio_fa || "",
      category: article.category || "world",
      status: article.status || "published",
      breaking: Boolean(article.breaking),
      author_name: article.author_name || "Buddha Newsroom",
      author_location: article.author_location || "",
      author_avatar: article.author_avatar || "",
      author_bio: article.author_bio || "",
      cover_image: article.cover_image || "",
      video_url: article.video_url || "",
    });
    setEditorOpen(true);
  }

  async function handleFileSelect(
    e: React.ChangeEvent<HTMLInputElement>,
    field: "author_avatar" | "cover_image" | "video_url",
    maxBytes: number
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > maxBytes) {
      toast.error("د فایل اندازه له ټاکلي حد څخه زیاته ده.");
      e.target.value = "";
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm(prev => ({ ...prev, [field]: dataUrl }));
      toast.success("فایل انتخاب او د بدلولو/اپلوډ لپاره چمتو شو.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "فایل ونه لوستل شو.");
    }
  }

  async function handleApprovePublish(article: D1Article) {
    const token = getAdminToken();
    if (!token) {
      toast.error("مهرباني وکړئ لومړی ننوځئ.");
      return;
    }
    try {
      const res = await fetch(`/api/articles/${article.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: "published" }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) {
        throw new Error(data.error || "د خبر په تصویب کې ستونزه راغله.");
      }
      toast.success("راپور تصویب او خپور شو.");
      await loadArticles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "د خبر په تصویب کې ستونزه راغله.");
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const token = getAdminToken();
    if (!token) {
      toast.error("مهرباني وکړئ لومړی د ننوتلو پټ کوډ ورکړئ.");
      return;
    }

    const titleEn = form.title_en.trim() || form.title_ps.trim() || form.title_fa.trim();
    const contentEn = form.content_en.trim() || form.content_ps.trim() || form.content_fa.trim();
    if (!titleEn || !contentEn) {
      toast.error("سرلیک او متن حتمي دي.");
      return;
    }

    const activeBio =
      (activeLang === "ps"
        ? form.bio_ps
        : activeLang === "fa"
          ? form.bio_fa
          : form.bio_en
      ).trim() ||
      form.author_bio.trim() ||
      form.bio_en.trim() ||
      form.bio_ps.trim() ||
      form.bio_fa.trim() ||
      null;

    setSaving(true);
    try {
      const payload = {
        ...form,
        status: isReporter ? "pending_approval" : form.status,
        title_en: titleEn,
        summary_en:
          form.summary_en.trim() || form.summary_ps.trim() || form.summary_fa.trim() || titleEn,
        content_en: contentEn,
        bio_en: form.bio_en.trim() || null,
        title_ps: form.title_ps.trim() || null,
        summary_ps: form.summary_ps.trim() || null,
        content_ps: form.content_ps.trim() || null,
        bio_ps: form.bio_ps.trim() || null,
        title_fa: form.title_fa.trim() || null,
        summary_fa: form.summary_fa.trim() || null,
        content_fa: form.content_fa.trim() || null,
        bio_fa: form.bio_fa.trim() || null,
        author_name: form.author_name.trim() || "Buddha Newsroom",
        author_location: form.author_location.trim() || null,
        author_avatar: form.author_avatar.trim() || null,
        author_bio: activeBio,
        cover_image: form.cover_image.trim() || "/og-fallback.svg",
        video_url: form.video_url.trim() || null,
      };

      const isEdit = Boolean(editingArticle);
      const url = isEdit ? `/api/articles/${editingArticle!.id}` : "/api/articles";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { success?: boolean; error?: string; message?: string };
      if (!res.ok || !data.success) {
        throw new Error(data.error || "د خبر په خوندي کولو کې ستونزه راغله.");
      }

      toast.success(
        isReporter
          ? "راپور واستول شو؛ د Chief Editor له تصویب وروسته به خپور شي."
          : data.message || (isEdit ? "خبر تازه شو." : "نوی خبر اضافه شو.")
      );
      setEditorOpen(false);
      setEditingArticle(null);
      setForm(EMPTY_FORM);
      await loadArticles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "د خبر په خوندي کولو کې ستونزه راغله.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const token = getAdminToken();
    if (!token) {
      toast.error("مهرباني وکړئ لومړی ننوځئ.");
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(`/api/articles/${deleteTarget.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = (await res.json()) as { success?: boolean; error?: string; message?: string };
      if (!res.ok || !data.success) {
        throw new Error(data.error || "د خبر په لرې کولو کې ستونزه راغله.");
      }

      toast.success(data.message || "خبر لرې شو.");
      setDeleteTarget(null);
      await loadArticles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "د خبر په لرې کولو کې ستونزه راغله.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={isReporter ? "Submit Report (Reporter)" : "Stories & Approvals (D1)"}
        description={
          isReporter
            ? "Submit your report, area, photo/video, and biography. Chief Editor or Owner will review and approve before publishing."
            : role === "chief_editor"
              ? "Chief Editor: write, edit, approve/publish reports, or delete stories."
              : "Owner: full control over stories, approvals, and newsroom workflow."
        }
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-ink px-3.5 py-2 text-xs font-extrabold text-paper hover:bg-brand hover:text-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {isReporter ? "Submit New Report" : "+ Add story"}
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["pending_approval", "Pending"],
              ["published", "Published"],
              ["draft", "Drafts"],
              ["archived", "Archived"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatus(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                status === key
                  ? "bg-ink text-paper"
                  : "border border-line bg-card text-foreground hover:bg-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search stories..."
            className="h-9 w-full rounded-md border border-line bg-card pl-8 pr-3 text-xs text-foreground"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-line bg-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line bg-muted/50 text-[0.68rem] font-extrabold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Story</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Reporter</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  Loading stories...
                </td>
              </tr>
            ) : articles.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  No stories found.
                </td>
              </tr>
            ) : (
              articles.map(article => (
                <tr key={article.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-semibold text-foreground">
                    <div className="line-clamp-1">{article.title_en || article.title_ps || article.title_fa}</div>
                    {article.title_ps && (
                      <div dir="rtl" className="line-clamp-1 text-[0.7rem] text-muted-foreground">
                        {article.title_ps}
                      </div>
                    )}
                    {article.title_fa && (
                      <div dir="rtl" className="line-clamp-1 text-[0.7rem] text-muted-foreground">
                        {article.title_fa}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 capitalize text-muted-foreground">{article.category}</td>
                  <td className="px-4 py-3 text-muted-foreground">{article.author_name}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={article.status} />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDate(article.updated_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {!isReporter && article.status !== "published" && (
                        <button
                          type="button"
                          onClick={() => void handleApprovePublish(article)}
                          title="Approve & Publish"
                          className="inline-flex items-center gap-1 rounded border border-emerald-600/30 bg-emerald-600/10 px-2 py-1 text-[0.7rem] font-bold text-emerald-700 hover:bg-emerald-600/20"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Publish
                        </button>
                      )}
                      {!isReporter && (
                        <button
                          type="button"
                          onClick={() => openEditModal(article)}
                          title="Edit"
                          className="rounded border border-line bg-background p-1.5 text-foreground hover:bg-muted"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {!isReporter && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(article)}
                          title="Delete"
                          className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-display text-lg font-bold text-foreground">
                {isReporter
                  ? "Submit Report for Approval"
                  : editingArticle
                    ? "Edit Story (D1)"
                    : "Add New Story (D1)"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
              {/* د ژبو د انتخاب درې جلا ټبونه */}
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-muted/40 p-2">
                <span className="px-1 font-bold text-muted-foreground">ژبه غوره کړئ:</span>
                <button
                  type="button"
                  onClick={() => setActiveLang("en")}
                  className={`rounded-md px-3 py-1.5 font-bold transition ${
                    activeLang === "en"
                      ? "bg-ink text-paper"
                      : "bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLang("ps")}
                  className={`rounded-md px-3 py-1.5 font-bold transition ${
                    activeLang === "ps"
                      ? "bg-ink text-paper"
                      : "bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  پښتو
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLang("fa")}
                  className={`rounded-md px-3 py-1.5 font-bold transition ${
                    activeLang === "fa"
                      ? "bg-ink text-paper"
                      : "bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  دري
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-foreground">Category</label>
                  <select
                    value={form.category}
                    onChange={e => setForm({ ...form, category: e.target.value })}
                    className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                  >
                    <option value="afghanistan">Afghanistan</option>
                    <option value="world">World</option>
                    <option value="business">Business</option>
                    <option value="sports">Sports</option>
                    <option value="art-culture">Art & Culture</option>
                    <option value="opinions">Opinions</option>
                    <option value="special-events">Special Events</option>
                    <option value="videos">Videos</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-foreground">Status</label>
                  {isReporter ? (
                    <input
                      type="text"
                      readOnly
                      value="pending_approval (needs Chief Editor)"
                      className="h-10 w-full rounded-md border border-line bg-muted px-3 text-muted-foreground"
                    />
                  ) : (
                    <select
                      value={form.status}
                      onChange={e => setForm({ ...form, status: e.target.value })}
                      className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                    >
                      <option value="published">published</option>
                      <option value="pending_approval">pending_approval</option>
                      <option value="draft">draft</option>
                      <option value="archived">archived</option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-bold text-foreground">Reporter Name</label>
                  <input
                    type="text"
                    value={form.author_name}
                    onChange={e => setForm({ ...form, author_name: e.target.value })}
                    className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-foreground">Reporter Area / Location</label>
                  <input
                    type="text"
                    value={form.author_location}
                    onChange={e => setForm({ ...form, author_location: e.target.value })}
                    placeholder="e.g. Kabul, Kandahar, Herat"
                    className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                  />
                </div>

                {/* د خبریال عکس اپلوډ او بدلول */}
                <div>
                  <label className="mb-1 block font-bold text-foreground">
                    Reporter Photo (Upload or Replace)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={form.author_avatar}
                      onChange={e => setForm({ ...form, author_avatar: e.target.value })}
                      placeholder="https://... or upload photo"
                      className="h-10 flex-1 rounded-md border border-line bg-background px-3 text-foreground"
                    />
                    <label className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-md border border-line bg-muted px-3 font-bold text-foreground hover:bg-muted/80">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{form.author_avatar ? "Replace" : "Upload"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={e => void handleFileSelect(e, "author_avatar", 5 * 1024 * 1024)}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* د راپور/ساحې پوښ عکس او ویډیو اپلوډ/بدلول */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-foreground">
                    Report / Area Cover Image (Upload or Replace)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={form.cover_image}
                      onChange={e => setForm({ ...form, cover_image: e.target.value })}
                      placeholder="https://... or upload image"
                      className="h-10 flex-1 rounded-md border border-line bg-background px-3 text-foreground"
                    />
                    <label className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-md border border-line bg-muted px-3 font-bold text-foreground hover:bg-muted/80">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{form.cover_image ? "Replace" : "Upload"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={e => void handleFileSelect(e, "cover_image", 5 * 1024 * 1024)}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-foreground">
                    Report Video (Upload or Replace)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={form.video_url}
                      onChange={e => setForm({ ...form, video_url: e.target.value })}
                      placeholder="Video URL or upload video"
                      className="h-10 flex-1 rounded-md border border-line bg-background px-3 text-foreground"
                    />
                    <label className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-md border border-line bg-muted px-3 font-bold text-foreground hover:bg-muted/80">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{form.video_url ? "Replace" : "Upload"}</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm"
                        className="hidden"
                        onChange={e => void handleFileSelect(e, "video_url", 25 * 1024 * 1024)}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* د غوره شوې ژبې مطابق بیوګرافي او متن */}
              {activeLang === "en" && (
                <div className="space-y-3 rounded-lg border border-line p-3">
                  <div>
                    <label className="mb-1 block font-bold text-foreground">
                      Reporter Biography (English)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.bio_en}
                      onChange={e => setForm({ ...form, bio_en: e.target.value, author_bio: e.target.value })}
                      placeholder="Who is this reporter and what do they cover? (English)"
                      className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">Title (English)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.title_en}
                      onChange={e => setForm({ ...form, title_en: e.target.value })}
                      placeholder="Headline in English..."
                      className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">Summary (English)</label>
                    <textarea
                      rows={2}
                      dir="ltr"
                      value={form.summary_en}
                      onChange={e => setForm({ ...form, summary_en: e.target.value })}
                      placeholder="Short summary..."
                      className="w-full rounded-md border border-line bg-background p-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">Content (English)</label>
                    <textarea
                      rows={5}
                      dir="ltr"
                      value={form.content_en}
                      onChange={e => setForm({ ...form, content_en: e.target.value })}
                      placeholder="Full report body..."
                      className="w-full rounded-md border border-line bg-background p-3 text-foreground"
                    />
                  </div>
                </div>
              )}

              {activeLang === "ps" && (
                <div dir="rtl" className="space-y-3 rounded-lg border border-line p-3">
                  <div>
                    <label className="mb-1 block font-bold text-foreground">
                      د خبریال بیوګرافي (پښتو)
                    </label>
                    <input
                      type="text"
                      value={form.bio_ps}
                      onChange={e => setForm({ ...form, bio_ps: e.target.value, author_bio: e.target.value })}
                      placeholder="خبریال څوک دی او کومې برخې پوښي؟ (پښتو)"
                      className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">سرلیک (پښتو)</label>
                    <input
                      type="text"
                      value={form.title_ps}
                      onChange={e => setForm({ ...form, title_ps: e.target.value })}
                      placeholder="پښتو سرلیک..."
                      className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">لنډیز (پښتو)</label>
                    <textarea
                      rows={2}
                      value={form.summary_ps}
                      onChange={e => setForm({ ...form, summary_ps: e.target.value })}
                      placeholder="د راپور پښتو لنډیز..."
                      className="w-full rounded-md border border-line bg-background p-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">متن (پښتو)</label>
                    <textarea
                      rows={5}
                      value={form.content_ps}
                      onChange={e => setForm({ ...form, content_ps: e.target.value })}
                      placeholder="د راپور پښتو متن..."
                      className="w-full rounded-md border border-line bg-background p-3 text-foreground"
                    />
                  </div>
                </div>
              )}

              {activeLang === "fa" && (
                <div dir="rtl" className="space-y-3 rounded-lg border border-line p-3">
                  <div>
                    <label className="mb-1 block font-bold text-foreground">
                      بیوگرافی خبرنگار (دري)
                    </label>
                    <input
                      type="text"
                      value={form.bio_fa}
                      onChange={e => setForm({ ...form, bio_fa: e.target.value, author_bio: e.target.value })}
                      placeholder="خبرنگار کیست و چه بخش‌هایی را پوشش می‌دهد؟ (دري)"
                      className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">عنوان (دري)</label>
                    <input
                      type="text"
                      value={form.title_fa}
                      onChange={e => setForm({ ...form, title_fa: e.target.value })}
                      placeholder="عنوان دري..."
                      className="h-10 w-full rounded-md border border-line bg-background px-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">خلاصه (دري)</label>
                    <textarea
                      rows={2}
                      value={form.summary_fa}
                      onChange={e => setForm({ ...form, summary_fa: e.target.value })}
                      placeholder="خلاصه گزارش به دري..."
                      className="w-full rounded-md border border-line bg-background p-3 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-foreground">متن گزارش (دري)</label>
                    <textarea
                      rows={5}
                      value={form.content_fa}
                      onChange={e => setForm({ ...form, content_fa: e.target.value })}
                      placeholder="متن کامل گزارش به دري..."
                      className="w-full rounded-md border border-line bg-background p-3 text-foreground"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-md border border-line bg-background px-4 py-2 font-bold text-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-ink px-4 py-2 font-extrabold text-paper hover:bg-brand hover:text-ink disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : isReporter
                      ? "Submit for Approval"
                      : editingArticle
                        ? "Save Changes"
                        : "Publish Story"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={open => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete story from D1?"
        description={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.title_en || deleteTarget.title_ps || deleteTarget.title_fa || "this story"}"?`
            : ""
        }
        confirmLabel={deleting ? "Deleting..." : "Delete"}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
