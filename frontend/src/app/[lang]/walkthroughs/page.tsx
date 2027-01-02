import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { choicePath, CountedFilter, parseSlugs } from "@/components/articles/CountedFilter";
import { PlatformIcon } from "@/components/articles/FilterIcon";
import { shortPlatform } from "@/lib/platforms";
import { Pagination } from "@/components/articles/Pagination";
import { ListSearch } from "@/components/search/ListSearch";
import { Thinking } from "@/components/thinking/Thinking";
import { Typed } from "@/components/typed/Typed";
import { PageViewCounter } from "@/components/PageViewCounter";
import { walkthroughLabels } from "@/components/walkthroughs/WalkthroughCard";
import { WalkthroughComingSoon } from "@/components/walkthroughs/WalkthroughComingSoon";
import { WalkthroughList, WalkthroughsUnavailable } from "@/components/walkthroughs/WalkthroughList";
import styles from "@/components/articles/articles.module.css";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { loadUpcomingWalkthroughs, loadWalkthroughs } from "@/lib/content";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { FIRST_WITH_UPCOMING, parseSearch, withParams } from "@/lib/search";

const PAGE = /^[1-9]\d{0,3}$/;

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/walkthroughs">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const site = await getSiteConfig();
  const heading = getMessages(lang).walkthroughs.heading;
  const base = baseMetadata(site, lang, getMessages(lang).home.tagline);

  // Filtered and later pages are their own canonical pages; the fallback notice is not.
  const query = await searchParams;
  const canonicalQuery = new URLSearchParams();
  // One address per choice of platforms, in alphabetical order (as the filter's links).
  const platforms = parseSlugs(query.platform);
  if (platforms && platforms.length > 0) canonicalQuery.set("platform", [...platforms].sort().join(","));
  if (typeof query.page === "string" && PAGE.test(query.page) && query.page !== "1") canonicalQuery.set("page", query.page);
  const qs = canonicalQuery.toString();
  const canonical = `/${lang}/walkthroughs${qs ? `?${qs}` : ""}`;

  // A search is for the reader who made it, not for the search engines.
  const searching = typeof query.q === "string" && parseSearch(query.q) !== undefined;

  return {
    ...base,
    ...(searching ? { robots: { index: false, follow: true } } : {}),
    title: heading,
    alternates: qs
      ? pageAlternates(site, canonical, {}, undefined)
      : pageAlternates(site, canonical, samePathInEveryLanguage("/walkthroughs"), "/walkthroughs"),
    openGraph: { ...base.openGraph, url: canonical, title: heading },
  };
}

export default async function WalkthroughsPage({ params, searchParams }: PageProps<"/[lang]/walkthroughs">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const messages = getMessages(lang);

  return (
    <div className={styles.page}>
      <PageViewCounter path={`/${lang}/walkthroughs`} />
      <Typed as="h1" className={styles.pageTitle} text={messages.walkthroughs.heading} />
      <p className={styles.intro}>{messages.walkthroughs.intro}</p>
      <Suspense fallback={<Thinking label={messages.articles.thinking} />}>
        <Walkthroughs lang={lang} messages={messages} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Walkthroughs({
  lang,
  messages,
  searchParams,
}: {
  lang: Locale;
  messages: Messages;
  searchParams: PageProps<"/[lang]/walkthroughs">["searchParams"];
}) {
  const query = await searchParams;
  const platforms = parseSlugs(query.platform);
  const q = parseSearch(query.q);
  const pageParam = typeof query.page === "string" ? query.page : undefined;
  if (q === null) notFound();
  if (platforms === null || (pageParam !== undefined && !PAGE.test(pageParam))) notFound();
  const platform = platforms.length > 0 ? [...platforms].sort().join(",") : undefined;
  const page = pageParam ? Number(pageParam) : 1;
  const labels = walkthroughLabels(messages);

  // The next scheduled walkthroughs open the whole list (no filter, no search) as its first
  // card: the first page then holds one fewer, and each later page starts one sooner,
  // so every page shows 12 cards.
  const whole = platform === undefined && q === undefined;
  const upcoming = whole ? await loadUpcomingWalkthroughs(lang) : null;
  const soon = upcoming?.kind === "ok" ? upcoming.data : [];
  const result = await loadWalkthroughs(lang, { platform, q, first: soon.length > 0 ? FIRST_WITH_UPCOMING : undefined, page });
  if (result.kind === "not-found") notFound();
  if (result.kind === "error") return <WalkthroughsUnavailable labels={labels} />;
  if (page > result.data.lastPage && page > 1) notFound();

  // The search stays on as the filter and the pages change.
  const path = (slugs: readonly string[]) => withParams(choicePath(`/${lang}/walkthroughs`, "platform", slugs), { q });
  const href = (target: number) => withParams(path(platforms), { page: target > 1 ? target : undefined });
  const search = messages.search;
  const found = result.data;

  return (
    <>
      {query.unavailable === "walkthrough" && (
        <p className={styles.fallback} role="status">
          {labels.notInLanguage}
        </p>
      )}
      <ListSearch
        action={path(platforms)}
        q={q}
        clearHref={q !== undefined || platforms.length > 0 ? `/${lang}/walkthroughs` : undefined}
        labels={search}
      />
      {/* One platform alone filters nothing. */}
      {result.data.platforms.length > 1 && (
        <CountedFilter
          choices={result.data.platforms}
          total={result.data.published}
          current={platforms}
          path={path}
          labels={{ filter: labels.filterLabel, all: labels.allPlatforms }}
          icon={(slug) => <PlatformIcon slug={slug} />}
          label={({ name }) => {
            // As on the cards: "PS2", the full name on hover and for screen readers.
            const short = shortPlatform(name);
            return short === name ? name : <abbr title={name} aria-label={name}>{short}</abbr>;
          }}
        />
      )}
      {q !== undefined && found.items.length === 0 ? (
        <p className={styles.notice} role="status">
          {search.noResults.replace("{q}", q)}
        </p>
      ) : (
        <WalkthroughList
          walkthroughs={result.data.items}
          lang={lang}
          labels={labels}
          upcoming={
            page === 1 && soon.length > 0 ? (
              <WalkthroughComingSoon items={soon} lang={lang} labels={labels} upcomingLabels={messages.upcoming} headingLevel={2} />
            ) : undefined
          }
        />
      )}
      <Pagination page={result.data.page} lastPage={result.data.lastPage} href={href} labels={messages.articles} />
    </>
  );
}
