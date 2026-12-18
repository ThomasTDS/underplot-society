import type { APIRequestContext, APIResponse } from "@playwright/test";
import type { Locale } from "../support/locales";

/** The documented paths, as openapi.json names them. */
export const AREAS = "/v1/{locale}/areas";
export const ARTICLES = "/v1/{locale}/articles";
export const ARTICLE = "/v1/{locale}/articles/{slug}";
export const UPCOMING = "/v1/{locale}/upcoming";
export const WALKTHROUGHS = "/v1/{locale}/walkthroughs";
export const WALKTHROUGH = "/v1/{locale}/walkthroughs/{slug}";
export const UPCOMING_WALKTHROUGHS = "/v1/{locale}/upcoming/walkthroughs";
export const SURVEY = "/v1/{locale}/survey";
export const HEALTH = "/health";

/** Client for the public content API (/api/v1). */
export class ContentApi {
  constructor(private readonly request: APIRequestContext) {}

  areas(locale: Locale | string, headers: Record<string, string> = {}): Promise<APIResponse> {
    return this.get(`/api/v1/${locale}/areas`, {}, headers);
  }

  articles(locale: Locale | string, query: Record<string, string | number> = {}): Promise<APIResponse> {
    return this.get(`/api/v1/${locale}/articles`, query);
  }

  article(locale: Locale | string, slug: string): Promise<APIResponse> {
    return this.get(`/api/v1/${locale}/articles/${slug}`);
  }

  upcoming(locale: Locale | string): Promise<APIResponse> {
    return this.get(`/api/v1/${locale}/upcoming`);
  }

  walkthroughs(locale: Locale | string, query: Record<string, string | number> = {}): Promise<APIResponse> {
    return this.get(`/api/v1/${locale}/walkthroughs`, query);
  }

  walkthrough(locale: Locale | string, slug: string): Promise<APIResponse> {
    return this.get(`/api/v1/${locale}/walkthroughs/${slug}`);
  }

  upcomingWalkthroughs(locale: Locale | string): Promise<APIResponse> {
    return this.get(`/api/v1/${locale}/upcoming/walkthroughs`);
  }

  survey(locale: Locale | string): Promise<APIResponse> {
    return this.get(`/api/v1/${locale}/survey`);
  }

  private get(path: string, query: Record<string, string | number> = {}, headers: Record<string, string> = {}) {
    return this.request.get(path, { params: query, headers: { Accept: "application/json", ...headers } });
  }
}
