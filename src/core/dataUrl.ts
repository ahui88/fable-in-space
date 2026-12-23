/** What to hand to a loader: the bytes themselves if they're embedded, otherwise the address. */
export const urlOrBytes = (url: string): string | Uint8Array<ArrayBuffer> => dataUrlBytes(url) ?? url;

/** The bytes inside a data: URL, or null for a normal address. Needed in the single-file build, where some viewers forbid fetching data: URLs. */
export function dataUrlBytes(url: string): Uint8Array<ArrayBuffer> | null {
  if (!url.startsWith("data:")) return null;
  const text = atob(url.slice(url.indexOf(",") + 1));
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}
