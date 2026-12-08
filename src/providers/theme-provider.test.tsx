import { act, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "./theme-provider";

/** matchMedia that reports the OS preference, and lets the test change it. */
const osPrefersDark = (dark: boolean) => {
  let listener: (() => void) | undefined;
  const query = {
    matches: dark,
    addEventListener: (_: string, callback: () => void) => {
      listener = callback;
    },
    removeEventListener: vi.fn(),
  };
  vi.spyOn(window, "matchMedia").mockReturnValue(query as unknown as MediaQueryList);
  return {
    change: (next: boolean) => {
      query.matches = next;
      act(() => listener?.());
    },
    query,
  };
};

const ShowTheme = () => {
  const { theme, resolvedTheme } = useTheme();
  return <p>{`${theme} ${resolvedTheme}`}</p>;
};

describe("ThemeProvider", () => {
  it("follows the OS preference until the visitor chooses, and when it changes", () => {
    const os = osPrefersDark(true);
    const { unmount } = render(
      <ThemeProvider>
        <ShowTheme />
      </ThemeProvider>,
    );
    expect(screen.getByText("system dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
    os.change(false);
    expect(screen.getByText("system light")).toBeInTheDocument();
    os.change(true);
    expect(screen.getByText("system dark")).toBeInTheDocument();
    unmount();
    expect(os.query.removeEventListener).toHaveBeenCalled();
  });

  it("remembers the visitor's choice", () => {
    osPrefersDark(false);
    const { result } = renderHook(useTheme, { wrapper: ThemeProvider });
    act(() => result.current.setTheme("dark"));
    expect(result.current.resolvedTheme).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("starts from the stored choice, and ignores a stored value it does not know", () => {
    osPrefersDark(false);
    localStorage.setItem("theme", "dark");
    expect(renderHook(useTheme, { wrapper: ThemeProvider }).result.current.theme).toBe("dark");
    localStorage.setItem("theme", "purple");
    expect(renderHook(useTheme, { wrapper: ThemeProvider }).result.current.theme).toBe("system");
  });

  it("still works when the browser blocks storage", () => {
    osPrefersDark(false);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { result } = renderHook(useTheme, { wrapper: ThemeProvider });
    expect(result.current.theme).toBe("system");
    act(() => result.current.setTheme("light"));
    expect(result.current.theme).toBe("light");
  });

  it("must wrap the components that read the theme", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(useTheme)).toThrow("useTheme must be used within a ThemeProvider");
  });
});
