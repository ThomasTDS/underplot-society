// Test data rules:
// - The seeded content (samples and probes, global-setup.ts) is read-only for tests.
// - A test that needs content of its own creates it with a slug starting with
//   TEST_PREFIX and deletes it when done.
// - Before the run, leftovers of an interrupted run are removed; after it, the
//   content must be exactly what it was, or the run fails (see global-setup.ts).
import { tinker } from "./backend";

export const TEST_PREFIX = "e2e-";

/** A slug for content a test creates: unique, and recognisable as test data. */
export function testSlug(name: string): string {
  return `${TEST_PREFIX}${name}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

/** Deletes every article and walkthrough with a translation whose slug is test data, and every test survey. Returns how many. */
export function removeLeftovers(): number {
  return Number(
    tinker(
      `$ids = App\\Models\\ArticleTranslation::where('slug', 'like', '${TEST_PREFIX}%')->pluck('article_id')->unique(); ` +
        "App\\Models\\Article::whereIn('id', $ids)->get()->each->delete(); " +
        `$w = App\\Models\\WalkthroughTranslation::where('slug', 'like', '${TEST_PREFIX}%')->pluck('walkthrough_id')->unique(); ` +
        "App\\Models\\Walkthrough::whereIn('id', $w)->get()->each->delete(); " +
        `$s = App\\Models\\Survey::where('name', 'like', '${TEST_PREFIX}%')->get(); $s->each->delete(); ` +
        "echo $ids->count() + $w->count() + $s->count();",
    ),
  );
}

/**
 * A summary of the site's content: row counts, and a hash of every translation's
 * slug, title, status and publication date (articles and walkthroughs), and how many surveys. Equal before and after the run means
 * no test left content behind or changed the seeded content.
 */
export function contentFingerprint(): string {
  return tinker(
    "echo json_encode(['counts' => collect(['areas', 'area_translations', 'articles', 'article_translations', 'walkthroughs', 'walkthrough_translations', 'media', 'media_translations', 'surveys', 'survey_translations'])" +
      "->mapWithKeys(fn ($t) => [$t => DB::table($t)->count()]), " +
      "'translations' => md5(DB::table('article_translations')->orderBy('id')->get(['id', 'slug', 'title', 'status', 'published_at'])->toJson()), " +
      "'walkthroughs' => md5(DB::table('walkthrough_translations')->orderBy('id')->get(['id', 'slug', 'title', 'status', 'published_at'])->toJson())]);",
  );
}
