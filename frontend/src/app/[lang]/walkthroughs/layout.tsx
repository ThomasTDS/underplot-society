import { Suspense } from "react";
import { Thinking } from "@/components/thinking/Thinking";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";

/** As the articles' layout: a translated placeholder while a walkthrough page streams in. */
export default async function WalkthroughsLayout({ children, params }: LayoutProps<"/[lang]/walkthroughs">) {
  const { lang } = await params;
  const labels = getMessages(isLocale(lang) ? lang : "en").articles;

  return <Suspense fallback={<Thinking label={labels.thinking} />}>{children}</Suspense>;
}
