import { expect, test, type APIRequestContext } from "@playwright/test";
import { canReachBackend, tinker } from "../../support/backend";
import { testSlug } from "../../support/test-data";

/**
 * Item 8.4: what the panel does reaches the site without a deploy. The changes go
 * through the same models the panel uses (in tinker, in the backend container),
 * which tell the site which cached pages to drop.
 *
 * The pages were just rendered by the test before, which is the case the site drops
 * its tags a second time for, a few seconds later: so after a change they are
 * read until they settle.
 *
 * Needs the local Docker stack (skipped with E2E_SEED=0, like the seeding).
 */

/** Status and body of a page, as a visitor gets it. */
async function visit(request: APIRequestContext, path: string) {
  const response = await request.get(path);
  return { status: response.status(), body: await response.text() };
}

/** A page's body after a change, read until it settles (see above). */
function body(request: APIRequestContext, path: string) {
  return expect.poll(async () => (await visit(request, path)).body, { timeout: 15_000 });
}

/** A page's status after a change, read until it settles. */
function status(request: APIRequestContext, path: string) {
  return expect.poll(async () => (await visit(request, path)).status, { timeout: 15_000 });
}

test.describe("publishing reaches the site without a deploy", () => {
  test.skip(!canReachBackend, "needs the local Docker stack");
  test.describe.configure({ mode: "serial" });

  const slug = testSlug("live-check");
  const title = `Live check ${slug}`;
  let articleId = "";

  test.beforeAll(() => {
    articleId = tinker(
      [
        "$a = App\\Models\\Article::create(['area_id' => App\\Models\\Area::orderBy('position')->value('id')]);",
        `foreach (['en','pt-br','es'] as $l) { $a->translations()->create(['locale' => $l, 'slug' => '${slug}', 'title' => '${title}', 'summary' => 'Draft.', 'body' => 'Draft.']); }`,
        "echo $a->id;",
      ].join(" "),
    );
  });

  test.afterAll(() => {
    if (articleId) tinker(`App\\Models\\Article::find(${articleId})?->delete();`);
  });

  test("a draft is a real 404, and stays out of the list", async ({ request }) => {
    expect((await visit(request, `/en/articles/${slug}`)).status).toBe(404);
    expect((await visit(request, "/en/articles")).body).not.toContain(title);
  });

  test("publishing shows it within seconds, in the list and on its page", async ({ request }) => {
    tinker(`App\\Models\\Article::find(${articleId})->publish();`);

    await status(request, `/pt-br/articles/${slug}`).toBe(200);
    await body(request, `/pt-br/articles/${slug}`).toContain(title);
    await body(request, "/en/articles").toContain(title);
    await body(request, "/es").toContain(title);
  });

  test("an edit shows within seconds", async ({ request }) => {
    tinker(
      `App\\Models\\ArticleTranslation::where('slug', '${slug}')->where('locale', 'en')->first()->update(['title' => 'Edited ${slug}']);`,
    );

    await body(request, `/en/articles/${slug}`).toContain(`Edited ${slug}`);
    await body(request, "/en/articles").toContain(`Edited ${slug}`);
  });

  test("unpublishing takes it off within seconds", async ({ request }) => {
    tinker(`App\\Models\\Article::find(${articleId})->unpublish();`);

    await status(request, `/en/articles/${slug}`).toBe(404);
    await body(request, "/en/articles").not.toContain(`Edited ${slug}`);
  });
});

test("an unknown article answers with a real 404 status", { tag: "@smoke" }, async ({ request }) => {
  const response = await request.get("/en/articles/no-such-article-at-all");
  expect(response.status()).toBe(404);
  expect(await response.text()).toContain("noindex");
});
