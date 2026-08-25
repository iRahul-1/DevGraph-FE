/**
 * Class-name join. Lives outside the component modules so importing it does not defeat
 * React Fast Refresh.
 * @param {...(string|false|null|undefined)} parts
 * @returns {string}
 */
export const cx = (...parts) => parts.filter(Boolean).join(' ')
