/* The demo is also published under a sub-path (GitHub Pages serves a project site at
   /<repo>/), so runtime URLs go through the build's base instead of the site root. */
export const base = import.meta.env.BASE_URL;

export function assetUrl(path: string): string {
  // Absolute web/data/blob URLs are already usable; only app package paths need the base.
  if (/^[a-z][a-z\d+.-]*:/i.test(path)) return path;
  return base + path.replace(/^\/+/, "");
}
