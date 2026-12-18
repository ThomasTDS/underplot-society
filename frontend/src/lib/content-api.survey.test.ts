import { describe, expect, it, vi } from "vitest";
import { getSurvey } from "./content-api";

const baseUrl = "http://api.test";

function respond(status: number, body: unknown) {
  return vi.fn(async (url: URL) => {
    void url;
    return new Response(JSON.stringify(body), { status });
  });
}

const survey = {
  id: 3,
  locale: "pt-br",
  title: "Pesquisa",
  text: "Cinco perguntas.",
  url: "https://forms.example.com/s/pt",
  ends_at: "2026-12-31T23:00:00+00:00",
};

describe("getSurvey", () => {
  it("reads the current survey from the language's address", async () => {
    const fetchFn = respond(200, { data: survey });
    const result = await getSurvey("pt-br", { baseUrl, fetchFn });

    expect(fetchFn.mock.calls[0][0].toString()).toBe("http://api.test/api/v1/pt-br/survey");
    expect(result).toEqual({
      kind: "ok",
      data: { id: 3, title: "Pesquisa", text: "Cinco perguntas.", url: "https://forms.example.com/s/pt", endsAt: "2026-12-31T23:00:00+00:00" },
    });
  });

  it("no survey is ok with null, not an error", async () => {
    expect(await getSurvey("en", { baseUrl, fetchFn: respond(200, { data: null }) })).toEqual({ kind: "ok", data: null });
    expect(await getSurvey("en", { baseUrl, fetchFn: respond(200, { data: { ...survey, ends_at: null } }) })).toMatchObject({ data: { endsAt: null } });
  });

  it.each([
    ["an http address", { ...survey, url: "http://forms.example.com/s" }],
    ["a script address", { ...survey, url: "javascript:alert(1)" }],
    ["no address", { ...survey, url: "" }],
    ["a bad id", { ...survey, id: "3" }],
    ["a bad end date", { ...survey, ends_at: "soon" }],
    ["no title", { ...survey, title: null }],
  ])("refuses %s", async (_, data) => {
    expect(await getSurvey("en", { baseUrl, fetchFn: respond(200, { data }) })).toEqual({ kind: "error" });
  });

  it("a body without data, or an error status, is an error", async () => {
    expect(await getSurvey("en", { baseUrl, fetchFn: respond(200, {}) })).toEqual({ kind: "error" });
    expect(await getSurvey("en", { baseUrl, fetchFn: respond(500, { data: null }) })).toEqual({ kind: "error" });
  });
});
