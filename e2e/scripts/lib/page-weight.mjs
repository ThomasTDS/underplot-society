// Page weight: what a first visit downloads, added up by kind, and checked against the
// budgets in e2e/web-vitals/budgets.json. Used by scripts/web-vitals.mjs.

/** The kinds a budget can limit, besides `total` (bytes) and `requests`. */
export const KINDS = ["js", "css", "font", "image", "document", "other"];

/** Budgets leave this much room above the weight they were set from. */
export const HEADROOM = 0.15;

/** A Playwright resource type, as one of KINDS. */
export function kindOf(resourceType) {
  if (resourceType === "script") return "js";
  if (resourceType === "stylesheet") return "css";
  if (resourceType === "font" || resourceType === "image" || resourceType === "document") return resourceType;
  return "other";
}

/** Adds up `{ resourceType, bytes }` downloads: bytes per kind, total bytes and request count. */
export function addUp(downloads) {
  const weight = Object.fromEntries(KINDS.map((kind) => [kind, 0]));
  for (const { resourceType, bytes } of downloads) weight[kindOf(resourceType)] += bytes;
  weight.total = KINDS.reduce((sum, kind) => sum + weight[kind], 0);
  weight.requests = downloads.length;
  return weight;
}

/** The larger of two weights, field by field (a page measured in several profiles). */
export function heavier(a, b) {
  if (!a) return b;
  return Object.fromEntries(Object.keys(b).map((key) => [key, Math.max(a[key] ?? 0, b[key])]));
}

/** The limits checked: JavaScript, CSS and total bytes, and the number of requests. */
const LIMITED = ["js", "css", "total", "requests"];

/**
 * What breaks the budgets: one line per limit a page goes over, and one per page that
 * has no budget. `weights` and `budgets` are keyed by page path.
 */
export function overBudget(weights, budgets) {
  const problems = [];
  for (const [path, weight] of Object.entries(weights)) {
    const budget = budgets[path];
    if (!budget) {
      problems.push(`${path}: no budget (run with WEB_VITALS_UPDATE_BUDGETS=1 to add one)`);
      continue;
    }
    for (const key of LIMITED) {
      if (budget[key] !== undefined && weight[key] > budget[key]) {
        problems.push(`${path}: ${key} ${format(key, weight[key])} over the budget of ${format(key, budget[key])}`);
      }
    }
  }
  return problems;
}

/** Budgets set from measured weights, with HEADROOM: bytes rounded up to the KB. */
export function budgetsFrom(weights) {
  return Object.fromEntries(
    Object.entries(weights).map(([path, weight]) => [
      path,
      Object.fromEntries(
        LIMITED.map((key) => {
          const room = weight[key] * (1 + HEADROOM);
          return [key, key === "requests" ? Math.ceil(room) : Math.ceil(room / 1024) * 1024];
        }),
      ),
    ]),
  );
}

/** A weight or limit for people: KB for bytes, a plain count for requests. */
export function format(key, value) {
  return key === "requests" ? String(value) : `${(value / 1024).toFixed(1)} KB`;
}

/** A Markdown table of each page's weight against its budget, for the job summary. */
export function toMarkdown(weights, budgets) {
  const rows = Object.entries(weights).map(([path, weight]) => {
    const cells = LIMITED.map((key) => {
      const limit = budgets[path]?.[key];
      return limit === undefined ? format(key, weight[key]) : `${format(key, weight[key])} / ${format(key, limit)}`;
    });
    return `| \`${path}\` | ${cells.join(" | ")} |`;
  });
  return ["| Page | JavaScript | CSS | Total | Requests |", "|---|---|---|---|---|", ...rows].join("\n");
}
