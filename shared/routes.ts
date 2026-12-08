/**
 * The pages of the React app, shared by the front-end router and the server. The server answers any other URL with
 * a real 404 status (the app still shows its "page not found" screen), so search engines never index a made-up URL.
 *
 * Patterns use React Router's syntax: `:param` matches one segment, a trailing `/*` matches everything below.
 * Add a page here, then give it an element in src/router/routes.tsx.
 */
export const paths = {
  home: "/",
  contact: "/contact",
  login: "/login",
  admin: "/admin",
  adminBackups: "/admin/backups",
} as const;

export const pagePatterns: readonly string[] = [paths.home, paths.contact, paths.login, `${paths.admin}/*`];

/** Pages kept out of search engines (the server sends `X-Robots-Tag: noindex`). */
export const privatePatterns: readonly string[] = [paths.login, `${paths.admin}/*`];

const segments = (path: string) => path.split("/").filter(Boolean);

export const matchesPattern = (pattern: string, pathname: string) => {
  const isSection = pattern.endsWith("/*");
  const expected = segments(isSection ? pattern.slice(0, -2) : pattern);
  const actual = segments(pathname);
  if (isSection ? actual.length < expected.length : actual.length !== expected.length) return false;
  return expected.every((segment, i) => segment.startsWith(":") || segment === actual[i]);
};

export const isAppPage = (pathname: string) => pagePatterns.some((pattern) => matchesPattern(pattern, pathname));
export const isPrivatePage = (pathname: string) => privatePatterns.some((pattern) => matchesPattern(pattern, pathname));
