import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { htmlLang, isLocale, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { BackToTop } from "@/components/BackToTop";
import { SurveyNote } from "@/components/Survey";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { reviewsListed } from "@/lib/features";
import { baseMetadata } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { fontVariables } from "@/styles/fonts";
import { ThemeScript } from "@/theme/ThemeScript";
import { typedInitScript } from "@/components/typed/typewriter";
import "../globals.css";
import styles from "./layout.module.css";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) {
    return {};
  }

  return baseMetadata(await getSiteConfig(), lang, getMessages(lang).home.tagline);
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) {
    notFound();
  }

  const messages = getMessages(lang);
  // Not awaited: the menu and the footer wait for it inside their own Suspense boundaries.
  const reviews = reviewsListed(lang);

  // suppressHydrationWarning: the theme script may set data-theme on <html> before React loads.
  return (
    <html lang={htmlLang[lang]} className={fontVariables} suppressHydrationWarning>
      <head>
        <ThemeScript />
        {/* Marks a first visit before the body is parsed, so the titles to be typed never flash. */}
        <script dangerouslySetInnerHTML={{ __html: typedInitScript }} />
      </head>
      <body className={styles.body}>
        <a href="#content" className={styles.skipLink}>
          {messages.skipLink}
        </a>
        <SiteHeader lang={lang} messages={messages} reviews={reviews} />
        {/* Everything below the header, on the illustrated background. */}
        <div className={styles.below}>
          {/* tabIndex lets the skip link move keyboard focus here, not only the scroll position. */}
          <main id="content" tabIndex={-1} className={styles.content}>
            {children}
          </main>
          <SiteFooter lang={lang} messages={messages} reviews={reviews} />
        </div>
        <BackToTop label={messages.backToTop} />
        <Suspense fallback={null}>
          <SurveyNote lang={lang} labels={messages.survey} />
        </Suspense>
      </body>
    </html>
  );
}
