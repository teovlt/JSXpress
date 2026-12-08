// Applies the saved theme before React loads, so dark mode never flashes white.
// A file rather than an inline <script>, which the server's Content-Security-Policy blocks.
// Same storage key as src/providers/theme-provider.tsx.
try {
  const theme = localStorage.getItem("theme");
  const dark = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.add(dark ? "dark" : "light");
} catch {}
