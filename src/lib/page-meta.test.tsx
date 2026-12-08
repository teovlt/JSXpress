import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import i18n from "./i18n";
import { usePageMeta } from "./page-meta";

const Page = ({ title, description }: { title?: string; description?: string }) => {
  usePageMeta(title, description);
  return null;
};

const description = () => document.head.querySelector<HTMLMetaElement>('meta[name="description"]')?.content;

describe("usePageMeta", () => {
  it("names the tab after the page and the site", () => {
    render(<Page title="Contact" description="Write to us" />);
    expect(document.title).toBe("Contact · JSXpress");
    expect(description()).toBe("Write to us");
  });

  it("uses the site name and description on the home page", () => {
    render(<Page />);
    expect(document.title).toBe("JSXpress");
    expect(description()).toBe(i18n.t("site.description"));
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
  });
});
