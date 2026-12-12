import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getInstitutionalPage, institutionalPath, type InstitutionalPageKey } from "@/content/pages";
import type { Block, Inline, Section } from "@/content/pages/types";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { PageViewCounter } from "./PageViewCounter";
import styles from "./InstitutionalPage.module.css";

export async function institutionalMetadata(lang: string, key: InstitutionalPageKey): Promise<Metadata> {
  if (!isLocale(lang)) return {};
  const site = await getSiteConfig();
  const page = getInstitutionalPage(lang, key);
  const base = baseMetadata(site, lang, page.description);
  const rest = institutionalPath[key];
  const canonical = `/${lang}${rest}`;

  return {
    ...base,
    title: page.title,
    alternates: pageAlternates(site, canonical, samePathInEveryLanguage(rest), rest),
    openGraph: { ...base.openGraph, url: canonical, title: page.title, description: page.description },
  };
}

export function InstitutionalPage({ lang, page: key }: { lang: Locale; page: InstitutionalPageKey }) {
  const page = getInstitutionalPage(lang, key);
  const labels = getMessages(lang).pages;

  return (
    <article className={styles.page} data-page={key}>
      <PageViewCounter path={`/${lang}${institutionalPath[key]}`} />
      <div className={styles.body}>
        <div className={styles.column}>
          <header className={styles.header}>
            <h1 className={styles.title}>{page.title}</h1>
            {page.draft && (
              <p className={styles.draft} role="note">
                {labels.draft}
              </p>
            )}
          </header>
          <Blocks blocks={page.intro} />
          <Sections sections={page.sections.filter((section) => !section.aside)} />
        </div>
        {page.sections.some((section) => section.aside) && (
          <div className={styles.column}>
            <Sections sections={page.sections.filter((section) => section.aside)} titled />
          </div>
        )}
      </div>
      {/* The layout's metadata is read per request (site URL, indexing); a page with
          no other request-time part needs this marker to say so. */}
      <Suspense>
        <RequestTime />
      </Suspense>
    </article>
  );
}

async function RequestTime() {
  await connection();
  return null;
}

/** A side section's heading matches the page title, so the two columns start level. */
function Sections({ sections, titled = false }: { sections: Section[]; titled?: boolean }) {
  return sections.map((section) => (
    <section key={section.heading} className={titled ? styles.sideSection : styles.section}>
      <h2 className={titled ? styles.sideTitle : styles.heading}>{section.heading}</h2>
      <Blocks blocks={section.blocks} />
    </section>
  ));
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, i) =>
    typeof block === "object" && "list" in block ? (
      <ul key={i} className={styles.list}>
        {block.list.map((item, j) => (
          <li key={j}>
            <Text value={item} />
          </li>
        ))}
      </ul>
    ) : (
      <p key={i} className={styles.paragraph}>
        <Text value={block} />
      </p>
    ),
  );
}

/** Always rendered as text: nothing here is inserted as HTML. */
function Text({ value }: { value: string | Inline[] }) {
  if (typeof value === "string") return value;
  return value.map((piece, i) => {
    if (typeof piece === "string") return piece;
    if (piece.href) {
      return (
        <a key={i} href={piece.href} lang={piece.lang}>
          {piece.text}
        </a>
      );
    }
    return (
      <span key={i} lang={piece.lang}>
        {piece.text}
      </span>
    );
  });
}
