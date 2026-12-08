import { describe, expect, it } from "vitest";
import { isAppPage, isPrivatePage, matchesPattern } from "../../shared/routes.ts";

describe("matchesPattern", () => {
  it("matches exact pages, with or without a trailing slash", () => {
    expect(matchesPattern("/login", "/login")).toBe(true);
    expect(matchesPattern("/login", "/login/")).toBe(true);
    expect(matchesPattern("/login", "/login/extra")).toBe(false);
  });

  it("matches one segment for a :param", () => {
    expect(matchesPattern("/blog/:slug", "/blog/hello")).toBe(true);
    expect(matchesPattern("/blog/:slug", "/blog")).toBe(false);
    expect(matchesPattern("/blog/:slug", "/blog/hello/more")).toBe(false);
  });

  it("matches a section and everything below it", () => {
    expect(matchesPattern("/admin/*", "/admin")).toBe(true);
    expect(matchesPattern("/admin/*", "/admin/users/12")).toBe(true);
    expect(matchesPattern("/admin/*", "/administration")).toBe(false);
  });
});

describe("the site's pages", () => {
  it("knows its pages and nothing else", () => {
    expect(isAppPage("/")).toBe(true);
    expect(isAppPage("/admin/users")).toBe(true);
    expect(isAppPage("/wp-login.php")).toBe(false);
  });

  it("keeps the back office out of search engines", () => {
    expect(isPrivatePage("/login")).toBe(true);
    expect(isPrivatePage("/admin")).toBe(true);
    expect(isPrivatePage("/")).toBe(false);
  });
});
