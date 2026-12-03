import type { APIResponse } from "@playwright/test";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import document from "../../backend/openapi.json";

/**
 * Checks real API responses against backend/openapi.json, the document published
 * for clients. The backend's own test keeps the document in step with the code;
 * this checks that what the running API sends is what the document promises.
 *
 * Stricter than the document on one point: an object may not carry properties the
 * document does not list (additionalProperties: false is added to every object
 * schema that lists properties). A field added to the API without documenting it
 * fails here.
 */

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function closeObjects(node: Json): Json {
  if (Array.isArray(node)) return node.map(closeObjects);
  if (node === null || typeof node !== "object") return node;
  const copy: { [key: string]: Json } = {};
  for (const [key, value] of Object.entries(node)) copy[key] = closeObjects(value);
  if (copy.properties && typeof copy.properties === "object" && !("additionalProperties" in copy)) {
    copy.additionalProperties = false;
  }
  return copy;
}

const DOCUMENT_ID = "openapi";
const strictDocument = closeObjects(document as unknown as Json) as { [key: string]: Json };

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema(strictDocument, DOCUMENT_ID);

/** "/v1/{locale}/articles" -> "~1v1~1{locale}~1articles" (JSON Pointer escaping). */
const pointer = (segment: string) => segment.replaceAll("~", "~0").replaceAll("/", "~1");

type Operation = { responses: Record<string, { $ref?: string; content?: Record<string, unknown> }> };

function operation(path: string, method: string): Operation {
  const paths = strictDocument.paths as unknown as Record<string, Record<string, Operation>>;
  const op = paths[path]?.[method];
  if (!op) throw new Error(`${method.toUpperCase()} ${path} is not in openapi.json`);
  return op;
}

/** The documented statuses of an operation, e.g. ["200", "404", "429"]. */
export function documentedStatuses(path: string, method = "get"): string[] {
  return Object.keys(operation(path, method).responses);
}

/** Where the JSON schema of one documented response lives, as a JSON Pointer. */
function schemaPointer(path: string, method: string, status: string): string {
  const response = operation(path, method).responses[status];
  if (!response) {
    throw new Error(`${method.toUpperCase()} ${path} answered ${status}, which openapi.json does not document`);
  }
  const base = response.$ref
    ? response.$ref.slice(1) // "#/components/responses/X" -> "/components/responses/X"
    : `/paths/${pointer(path)}/${method}/responses/${status}`;
  return `${DOCUMENT_ID}#${base}/content/application~1json/schema`;
}

/**
 * Fails unless the response's status is documented for this operation and its JSON
 * body matches the documented schema. Returns the body.
 */
export async function expectDocumented(response: APIResponse, path: string, method = "get"): Promise<unknown> {
  const status = String(response.status());
  const ref = schemaPointer(path, method, status);
  const contentType = response.headers()["content-type"] ?? "";
  if (!contentType.startsWith("application/json")) {
    throw new Error(`${method.toUpperCase()} ${path} ${status}: expected JSON, got "${contentType}"`);
  }
  const body = await response.json();
  const validate = ajv.getSchema(ref);
  if (!validate) throw new Error(`No schema at ${ref}`);
  if (!validate(body)) {
    const errors = (validate.errors ?? []).map((e) => `${e.instancePath || "(body)"} ${e.message} ${JSON.stringify(e.params)}`);
    throw new Error(`${method.toUpperCase()} ${path} ${status} does not match openapi.json:\n${errors.join("\n")}`);
  }
  return body;
}
