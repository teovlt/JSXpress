import { beforeEach, describe, expect, it, vi } from "vitest";

/** Loads i18n.ts again, as a first visit with this browser state would. */
const freshI18n = async () => {
  vi.resetModules();
  return (await import("./i18n")).default;
};

const browserLanguage = (language: string) => vi.spyOn(navigator, "language", "get").mockReturnValue(language);

// The shared setup puts French back after each test, which stores it: start every test from a first visit
beforeEach(() => {
  localStorage.clear();
});

describe("first language", () => {
  it("is the one the visitor chose last time", async () => {
    localStorage.setItem("locale", "en");
    expect((await freshI18n()).language).toBe("en");
  });

  it("is the browser's when the site has it", async () => {
    browserLanguage("en-US");
    expect((await freshI18n()).language).toBe("en");
  });

  it("is French when the browser's is not translated", async () => {
    browserLanguage("de-DE");
    expect((await freshI18n()).language).toBe("fr");
  });

  it("still works when the browser blocks storage", async () => {
    browserLanguage("en-GB");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const i18n = await freshI18n();
    expect(i18n.language).toBe("en");
    await i18n.changeLanguage("fr");
    expect(document.documentElement.lang).toBe("fr");
  });
});

describe("changing language", () => {
  it("updates <html lang> and remembers the choice", async () => {
    const i18n = await freshI18n();
    await i18n.changeLanguage("en");
    expect(document.documentElement.lang).toBe("en");
    expect(localStorage.getItem("locale")).toBe("en");
  });
});
