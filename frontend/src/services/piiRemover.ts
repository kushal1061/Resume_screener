/**
 * A utility to scrub basic Personal Identifiable Information (PII) from text.
 * Note: Client-side Regex is not foolproof, but handles common patterns.
 */
export function removePII(text: string): string {
  if (!text) return text;

  let scrubbed = text;

  // 1. Redact Email Addresses
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  scrubbed = scrubbed.replace(emailRegex, '[REDACTED_EMAIL]');

  // 2. Redact Phone Numbers (various formats: +1-555-555-5555, (555) 555-5555, 555.555.5555)
  // This is a generic regex trying to catch common phone number patterns
  const phoneRegex = /(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g;
  scrubbed = scrubbed.replace(phoneRegex, '[REDACTED_PHONE]');

  // 3. Redact URLs/Links (often point to LinkedIn, GitHub, Portfolios)
  const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/g;
  scrubbed = scrubbed.replace(urlRegex, '[REDACTED_LINK]');

  return scrubbed;
}
