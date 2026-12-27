const UUID = /[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}/giu
/** Nine digits or more, of any script, with the usual signs between them. */
const PHONE_LIKE = /(?<!\w)[+(]*\p{Nd}(?:[ ()./-]*\p{Nd}){8,}(?!\w)/gu
/** From here on, the error of a query repeats the query and its values. */
const QUERY = /Failed query:.*/su
/** What somebody searched for stands behind the question mark of an address. */
const SEARCH = /\?[^\s"']+/gu
const LONGEST = 500

/**
 * For text that somebody else has written: the framework, a package or the database. Takes out what
 * must not be in the log (NFR-OBS-06, NFR-PRIV-04). Our own texts have nothing to take out.
 */
export const cleanText = (text: string): string =>
  text
    .replace(QUERY, 'Failed query')
    .replaceAll(SEARCH, '?…')
    .replaceAll(UUID, '<id>')
    .replaceAll(PHONE_LIKE, (digits) => `•••${digits.replaceAll(/\P{Nd}/gu, '').slice(-2)}`)
    .slice(0, LONGEST)
