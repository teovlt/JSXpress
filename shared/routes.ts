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
  legalNotice: "/mentions-legales",
  privacy: "/confidentialite",
  login: "/login",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  admin: "/admin",
  adminBackups: "/admin/backups",
  adminLegal: "/admin/legal",
} as const;

export const pagePatterns: readonly string[] = [
  paths.home,
  paths.contact,
  paths.legalNotice,
  paths.privacy,
  paths.login,
  paths.forgotPassword,
  paths.resetPassword,
  `${paths.admin}/*`,
];

/** Pages kept out of search engines (the server sends `X-Robots-Tag: noindex`) and out of the sitemap. */
export const privatePatterns: readonly string[] = [paths.login, paths.forgotPassword, paths.resetPassword, `${paths.admin}/*`];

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

/** The public pages with a fixed URL: the ones listed in /sitemap.xml. */
export const indexablePaths: readonly string[] = pagePatterns.filter((pattern) => !/[:*]/.test(pattern) && !isPrivatePage(pattern));
