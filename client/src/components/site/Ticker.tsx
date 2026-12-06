import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useI18n } from "@/contexts/I18nContext";
import { articlePath, articleTitle } from "@/lib/news";
import { trpc } from "@/lib/trpc";

interface ApiBreakingArticle {
  id: number | string;
  slug: string;
  category?: string;
  subcategory?: string | null;
  status?: string;
  breaking?: boolean | number;
  title_en?: string;
  title_ps?: string | null;
  title_fa?: string | null;
  summary_en?: string;
  summary_ps?: string | null;
  summary_fa?: string | null;
  content_en?: string;
  content_ps?: string | null;
  content_fa?: string | null;
  author_name?: string;
  cover_image?: string | null;
  created_at?: string;
  updated_at?: string;
}

export function Ticker() {
  const { t, locale } = useI18n();
  const { data } = trpc.articles.list.useQuery({ limit: 20 }, { staleTime: 10_000 });
  const [liveBreaking, setLiveBreaking] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    async function fetchBreaking() {
      try {
        const res = await fetch("/api/articles?status=published");
        if (!res.ok) return;
        const json = (await res.json()) as { success?: boolean; articles?: ApiBreakingArticle[] };
        if (!active || !json.success || !Array.isArray(json.articles)) return;
        const mapped = json.articles
          .filter((a) => Boolean(a.breaking) && (a.status === "published" || !a.status))
          .map((a) => ({
            id: a.id,
            slug: a.slug,
            category: a.category || "world",
            subcategory: a.subcategory ?? null,
            breaking: true,
            titleEn: a.title_en || a.title_ps || a.title_fa || "Breaking News",
            titlePs: a.title_ps ?? null,
            titleFa: a.title_fa ?? null,
            summaryEn: a.summary_en || a.title_en || "",
            summaryPs: a.summary_ps ?? null,
            summaryFa: a.summary_fa ?? null,
            contentEn: a.content_en || "",
            contentPs: a.content_ps ?? null,
            contentFa: a.content_fa ?? null,
            authorName: a.author_name || "Buddha Newsroom",
            coverImage: a.cover_image || "/og-fallback.svg",
            publishedAt: a.created_at || new Date().toISOString(),
            updatedAt: a.updated_at || new Date().toISOString(),
          }));
        setLiveBreaking(mapped);
      } catch {
        // ignore network errors in ticker
      }
    }
    void fetchBreaking();
    const timer = window.setInterval(() => void fetchBreaking(), 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const trpcList = Array.isArray(data) ? data : [];
  const trpcBreaking = trpcList.filter((article: any) => Boolean(article.breaking));

  const combinedBreaking = [...liveBreaking];
  for (const item of trpcBreaking) {
    if (!combinedBreaking.some((existing) => String(existing.slug) === String(item.slug) || String(existing.id) === String(item.id))) {
      combinedBreaking.push(item);
    }
  }

  const fallbackItems = trpcList.slice(0, 5);
  const items = (combinedBreaking.length > 0 ? combinedBreaking : fallbackItems).slice(0, 6);
  if (items.length === 0) return null;

  const rollingItems = items.length > 1 ? [...items, ...items] : items;

  return (
    <div
      className="marquee relative overflow-hidden border-b border-[#2a333d] bg-[#151a20] text-[#f6f1e8]"
      aria-label={t("breaking")}
    >
      <div className="container-news flex items-center gap-0">
        <span className="z-10 flex shrink-0 items-center gap-2 bg-brand px-3 py-2 text-[0.65rem] font-extrabold uppercase tracking-[0.16em] text-brand-foreground">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-brand-foreground" aria-hidden="true" />
          {t("breaking")}
        </span>
        <div className="min-w-0 flex-1 overflow-hidden py-2" tabIndex={0} role="region" aria-label={t("breaking")}>
          <div className="marquee-track flex w-max items-center gap-8 px-3">
            {rollingItems.filter(Boolean).map((article: any, idx: number) => {
    const safeArticle = {
      ...article,
      id: article?.id ?? idx,
      slug: article?.slug || "breaking",
      translations: (() => {
    const base = Array.isArray(article?.translations) ? article.translations : [];
    const enTitle = article?.titleEn || article?.title_en || article?.title || "";
    const psTitle = article?.titlePs || article?.title_ps || enTitle || "";
    const faTitle = article?.titleFa || article?.title_fa || enTitle || "";
    const mapByLocale = new Map(base.map((t: any) => [t?.locale, t]));
    const ensureEntry = (loc: string, titleVal: string) => {
      const existing = mapByLocale.get(loc);
      if (existing && existing.title) return existing;
      if (!titleVal) return existing;
      return { locale: loc, title: titleVal, slug: existing?.slug || article?.slug || "breaking" };
    };
    const merged = [
      ensureEntry("en", enTitle),
      ensureEntry("ps", psTitle),
      ensureEntry("fa", faTitle),
    ].filter(Boolean);
    return merged.length > 0 ? merged : base;
  })(),
      category: article?.category || "world",
      titleEn: article?.titleEn || article?.title_en || "Breaking News",
      titlePs: article?.titlePs || article?.title_ps || article?.titleEn || article?.title_en || "عاجل خبر",
      titleFa: article?.titleFa || article?.title_fa || article?.titleEn || article?.title_en || "خبر فوری",
    };
    return (
              <Link
                key={`${article.id}-${idx}`}
                href={articlePath(locale, { ...article, slug: article?.slug || "breaking" })}
                className="flex shrink-0 items-center gap-3 whitespace-nowrap text-[0.78rem] font-semibold text-[#fffdf8] transition-colors hover:text-[#f0b24f]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
                <span>{(() => {
    const rawTitle = articleTitle(safeArticle, locale);
    if (rawTitle && rawTitle !== "Untitled story") return rawTitle;
    if (locale === "ps") return safeArticle.titlePs || safeArticle.title_ps || safeArticle.titleEn || safeArticle.title_en || "عاجل خبر";
    if (locale === "fa") return safeArticle.titleFa || safeArticle.title_fa || safeArticle.titleEn || safeArticle.title_en || "خبر فوری";
    return safeArticle.titleEn || safeArticle.title_en || safeArticle.titlePs || safeArticle.title_ps || "Breaking News";
  })()}</span>
              </Link>
    );
  })}
          </div>
        </div>
      </div>
    </div>
  );
}
