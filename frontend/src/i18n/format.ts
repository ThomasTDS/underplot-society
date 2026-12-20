import { htmlLang, type Locale } from "./config";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A publication date as the reader's language writes it, e.g. "18 de novembro de 2026". */
export function formatDate(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  // A bare date ("2026-11-20") is already a calendar day; JavaScript reads it as
  // midnight UTC, so it is written in UTC to stay on that day. A moment in time follows
  // Brazil's calendar day, where the site is run from.
  const timeZone = DATE_ONLY.test(iso) ? "UTC" : "America/Sao_Paulo";
  return new Intl.DateTimeFormat(htmlLang[locale], { dateStyle: "long", timeZone }).format(date);
}

/** Where the site is run from: releases are set in its time. */
export const SITE_TIME_ZONE = "America/Sao_Paulo";

/**
 * A release moment, short and in numbers, in a given time zone (Brasília's unless
 * told otherwise): "19/12/2026 às 8h" (pt-br), "19/12/2026 a las 8:00" (es),
 * "12/19/2026 at 8 AM" (en, the American order). Minutes only when not on the hour
 * (except in Spanish, which always writes them).
 */
export function formatRelease(iso: string, locale: Locale, timeZone: string = SITE_TIME_ZONE): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "numeric",
        minute: "2-digit",
        hourCycle: "h23",
      })
        .formatToParts(date)
        .map((p) => [p.type, p.value]),
    );
  } catch {
    return "";
  }
  const { day, month, year, minute } = parts;
  const hour = Number(parts.hour);
  const onTheHour = minute === "00";

  if (locale === "en") {
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${month}/${day}/${year} at ${h12}${onTheHour ? "" : `:${minute}`} ${hour < 12 ? "AM" : "PM"}`;
  }
  if (locale === "es") return `${day}/${month}/${year} a las ${hour}:${minute}`;
  return `${day}/${month}/${year} às ${hour}h${onTheHour ? "" : minute}`;
}

/** Fills "{name}" placeholders in a message. */
export function fill(message: string, values: Record<string, string | number>): string {
  return message.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/**
 * A review's release, exactly as precise as entered: a year stays a year ("1998"), a
 * full date is written with numbers in the language's order ("12/03/1994" in Portuguese
 * and Spanish, "03/12/1994" in English).
 */
export function formatReleaseEntry(release: string, locale: Locale): string {
  if (!DATE_ONLY.test(release)) return release;
  const date = new Date(release);
  if (Number.isNaN(date.getTime())) return release;
  return new Intl.DateTimeFormat(htmlLang[locale], { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(date);
}
