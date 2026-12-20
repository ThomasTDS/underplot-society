import { Suspense } from "react";
import { Thinking } from "@/components/thinking/Thinking";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";

/** As the walkthroughs' layout: a translated placeholder while a review page streams in. */
export default async function ReviewsLayout({ children, params }: LayoutProps<"/[lang]/reviews">) {
  const { lang } = await params;
  const labels = getMessages(isLocale(lang) ? lang : "en").articles;

  return <Suspense fallback={<Thinking label={labels.thinking} />}>{children}</Suspense>;
}
