import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Flame, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/contexts/I18nContext";
import { AdminPageHeader, ConfirmDialog } from "@/components/admin/AdminUI";
import { getAdminToken, getUserRole, type UserRole } from "@/lib/adminAuth";

interface BreakingItem {
  id: number;
  slug: string;
  category: string;
  status: string;
  breaking?: boolean | number;
  author_name: string;
  cover_image: string | null;
  title_en: string;
  summary_en: string;
  content_en: string;
  title_ps: string | null;
  summary_ps: string | null;
  content_ps: string | null;
  title_fa?: string | null;
  updated_at: string;
}

export default function BreakingNews() {
  const { formatDate } = useI18n();
  const [role, setRole] = useState<UserRole>(() => getUserRole() || "owner");
  const canEditOrDelete = role === "owner" || role === "chief_editor";

  const [items, setItems] = useState<BreakingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [headline, setHeadline] = useState("");
  const [editingItem, setEditingItem] = useState<BreakingItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<BreakingItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const syncRole = () => setRole(getUserRole() || "owner");
    window.addEventListener("buddhanews-admin-auth", syncRole);
    return () => window.removeEventListener("buddhanews-admin-auth", syncRole);
  }, []);

  const loadBreaking = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/articles");
      const data = (await res.json()) as {
        success?: boolean;
        articles?: BreakingItem[];
        error?: string;
      };
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load breaking news.");
      }
      const list = (data.articles ?? []).filter((a) => Boolean(a.breaking));
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load breaking news.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBreaking();
  }, [loadBreaking]);

  function startEdit(item: BreakingItem) {
    if (!canEditOrDelete) {
      toast.info("Only Owner or Chief Editor can edit breaking news.");
      return;
    }
    setEditingItem(item);
    setHeadline(item.title_en || item.title_ps || item.title_fa || "");
  }

  function cancelEdit() {
    setEditingItem(null);
    setHeadline("");
  }

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    const token = getAdminToken();
    if (!token) {
      toast.error("Please sign in first.");
      return;
    }

    const cleanHeadline = headline.trim();
    if (!cleanHeadline) {
      toast.error("Headline is required.");
      return;
    }

    setSaving(true);
    try {
      const isEdit = Boolean(editingItem);
      if (isEdit && !canEditOrDelete) {
        throw new Error("Only Owner or Chief Editor can edit breaking news.");
      }

      const defaultStatus = role === "reporter" ? "pending_approval" : "published";
      const slugBase =
        cleanHeadline
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "breaking";
      const slug = isEdit && editingItem?.slug ? editingItem.slug : `${slugBase}-${Date.now().toString(36)}`;

      const payload = {
        slug,
        title_en: cleanHeadline,
        title_ps: cleanHeadline,
        title_fa: cleanHeadline,
        summary_en: cleanHeadline,
        summary_ps: cleanHeadline,
        summary_fa: cleanHeadline,
        content_en: cleanHeadline,
        content_ps: cleanHeadline,
        content_fa: cleanHeadline,
        category: editingItem?.category || "world",
        status: isEdit ? editingItem?.status || "published" : defaultStatus,
        author_name: editingItem?.author_name || "Buddha Newsroom",
        cover_image: editingItem?.cover_image || null,
        breaking: true,
      };

      const url = isEdit && editingItem ? `/api/articles/${editingItem.id}` : "/api/articles";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || data.success === false) {
        throw new Error(data.error || `Failed to ${isEdit ? "update" : "publish"} breaking news.`);
      }

      toast.success(isEdit ? "Breaking headline updated." : "Breaking news published.");
      setEditingItem(null);
      setHeadline("");
      await loadBreaking();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save breaking news.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const token = getAdminToken();
    if (!token) {
      toast.error("Please sign in first.");
      return;
    }
    if (!canEditOrDelete) {
      toast.info("Only Owner or Chief Editor can delete breaking news.");
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(`/api/articles/${deleteTarget.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || data.success === false) {
        throw new Error(data.error || "Failed to delete breaking news.");
      }
      toast.success("Breaking news removed.");
      setDeleteTarget(null);
      await loadBreaking();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete breaking news.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Breaking News"
        subtitle="Type a breaking headline and publish."
      />

      <form
        onSubmit={handlePublish}
        className="rounded-lg border border-line bg-card p-4"
      >
        <label
          htmlFor="breaking-headline-input"
          className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-muted-foreground"
        >
          {editingItem ? "Edit Headline" : "Headline"}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="breaking-headline-input"
            type="text"
            required
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Write breaking headline..."
            className="flex-1 rounded border border-line bg-background px-3 py-2 text-sm text-foreground focus:border-brand focus:outline-none"
          />
          {editingItem && (
            <button
              type="button"
              onClick={cancelEdit}
              disabled={saving}
              className="rounded border border-line bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving || !headline.trim()}
            className="rounded bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-brand-foreground hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Publishing..." : "Publish"}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="rounded-lg border border-line bg-card p-8 text-center text-sm text-muted-foreground">
          Loading breaking news...
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-line bg-card p-8 text-center">
          <Flame className="mx-auto mb-2 h-6 w-6 text-brand" />
          <p className="text-sm font-medium text-foreground">No active breaking news.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-card">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-muted/40 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Headline</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => {
                const displayTitle = item.title_en || item.title_ps || item.title_fa || "Breaking News";
                return (
                  <tr key={item.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-semibold text-foreground">{displayTitle}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {item.updated_at ? formatDate(item.updated_at) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          disabled={!canEditOrDelete}
                          className="inline-flex items-center gap-1 rounded border border-line bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          disabled={!canEditOrDelete}
                          className="inline-flex items-center gap-1 rounded border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive hover:bg-destructive/20 disabled:opacity-40"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete breaking news?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title_en || deleteTarget.title_ps || "this breaking item"}"?`
            : ""
        }
        confirmLabel={deleting ? "Deleting..." : "Delete"}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
