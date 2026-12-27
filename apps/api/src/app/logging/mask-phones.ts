const IRAQI_MOBILE = /(?<!\w)(?:(?:\+|00)964[ -]?0?|0)7\d{2}[ -]?\d{3}[ -]?\d{2}(\d{2})(?!\w)/gu

/** The last net, if a phone number gets into a text after all (NFR-PRIV-04). */
export const maskPhones = (line: string): string => line.replaceAll(IRAQI_MOBILE, '•••$1')
