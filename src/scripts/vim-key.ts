/**
 * The vim key behind a key press, whatever the keyboard layout:
 *
 * - a Latin letter (or other ASCII) as typed: e.key. This keeps QWERTZ,
 *   AZERTY or Dvorak right: "a" is wherever that layout puts it.
 * - on a layout without Latin letters (Ukrainian, Russian, Greek…) the
 *   letter of the physical key: the key that types "ш" there is "i" on
 *   QWERTY (e.code "KeyI"), Shift makes it "I". So nobody has to switch
 *   layouts first and think the site is broken.
 */
export function vimKey(e: KeyboardEvent): string {
  if (/^[\x20-\x7e]$/.test(e.key)) return e.key;
  const m = /^Key([A-Z])$/.exec(e.code);
  if (m) return e.shiftKey ? m[1] : m[1].toLowerCase();
  return e.key; // Escape, Enter, arrows… are the same in every layout
}
