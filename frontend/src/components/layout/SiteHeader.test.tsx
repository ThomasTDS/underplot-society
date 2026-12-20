import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { locales } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { MainNavLinks } from "./MainNav";
import { SiteHeader } from "./SiteHeader";

const pathname = vi.hoisted(() => ({ current: "/en" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

beforeEach(() => {
  pathname.current = "/en";
});

afterEach(() => {
  cleanup();
  document.cookie = "locale=; path=/; max-age=0";
});

describe("SiteHeader", () => {
  it.each(locales)("links the site name to the %s home page, and lists the sections", (locale) => {
    pathname.current = `/${locale}`;
    const messages = getMessages(locale);
    render(<SiteHeader lang={locale} messages={messages} />);

    expect(screen.getByRole("link", { name: "Underplot Society" }).getAttribute("href")).toBe(`/${locale}`);
    const nav = screen.getByRole("navigation", { name: messages.nav.label });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("aria-current")])).toEqual([
      [messages.nav.home, `/${locale}`, "page"],
      [messages.nav.articles, `/${locale}/articles`, null],
      [messages.nav.walkthroughs, `/${locale}/walkthroughs`, null],
      [messages.nav.about, `/${locale}/about`, null],
    ]);
  });

  it("lists reviews only when the section is on, and marks them inside it", () => {
    const labels = getMessages("es").nav;
    render(<MainNavLinks lang="es" labels={labels} reviews pathname="/es/reviews/rpg" />);
    const link = screen.getByRole("link", { name: "Reseñas" });
    expect(link.getAttribute("href")).toBe("/es/reviews");
    expect(link.getAttribute("aria-current")).toBe("true");
    cleanup();

    render(<MainNavLinks lang="es" labels={labels} pathname="/es" />);
    expect(screen.queryByRole("link", { name: "Reseñas" })).toBeNull();
  });

  it("marks the section the page is in", () => {
    pathname.current = "/en/articles/some-slug";
    render(<SiteHeader lang="en" messages={getMessages("en")} />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Articles" }).getAttribute("aria-current")).toBe("true");
    expect(within(nav).getByRole("link", { name: "About" }).hasAttribute("aria-current")).toBe(false);
    expect(within(nav).getByRole("link", { name: "Home" }).hasAttribute("aria-current")).toBe(false);
  });

  it("offers the same page in every language, each name in its own language", () => {
    pathname.current = "/pt-br/articles/some-slug";
    render(<SiteHeader lang="pt-br" messages={getMessages("pt-br")} />);
    const nav = screen.getByRole("navigation", { name: "Idioma" });

    const links = within(nav).getAllByRole("link", { hidden: true });
    expect(links.map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("lang")])).toEqual([
      ["English", "/en/articles/some-slug", "en"],
      ["Português", "/pt-br/articles/some-slug", "pt-BR"],
      ["Español", "/es/articles/some-slug", "es"],
    ]);
    expect(links.map((a) => a.getAttribute("aria-current"))).toEqual([null, "true", null]);
  });

  it("remembers the chosen language in the locale cookie", () => {
    render(<SiteHeader lang="en" messages={getMessages("en")} />);
    const link = within(screen.getByRole("navigation", { name: "Language" })).getByRole("link", { name: "Español", hidden: true });
    link.addEventListener("click", (event) => event.preventDefault()); // jsdom cannot navigate

    fireEvent.click(link);
    expect(document.cookie).toContain("locale=es");
  });

  it("closes the language menu with Esc, back on its button, and with a click elsewhere", () => {
    render(<SiteHeader lang="en" messages={getMessages("en")} />);
    const menu = screen.getByRole("navigation", { name: "Language" }).querySelector("details")!;

    menu.open = true;
    within(menu).getByRole("link", { name: "Español" }).focus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(menu.querySelector("summary"));

    menu.open = true;
    fireEvent.pointerDown(menu.querySelector("summary")!);
    expect(menu.open).toBe(true);
    fireEvent.pointerDown(document.body);
    expect(menu.open).toBe(false);
  });

  it("has no detectable accessibility problems", async () => {
    const { container } = render(<SiteHeader lang="en" messages={getMessages("en")} />);
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
