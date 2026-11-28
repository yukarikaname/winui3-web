/** Vite imports SVG files as text when the ?raw suffix is used. */
declare module "*.svg?raw" {
  const content: string;
  export default content;
}
