/**
 * Tiny cryptographically random ID generator.
 * Avoids a full `nanoid` dependency.
 */
export function nanoid(length = 21): string {
  const alphabet =
    'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLFGQZbfghjklqvwyzrict';
  const bytes =
    typeof crypto !== 'undefined' && crypto.getRandomValues
      ? crypto.getRandomValues(new Uint8Array(length))
      : Array.from({ length }, () => Math.floor(Math.random() * 64));

  return Array.from(bytes, (b) => alphabet[b & 63]).join('');
}
