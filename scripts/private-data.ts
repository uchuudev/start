const allowedEmail = /@(?:[\w-]+\.)*example\.(?:com|org|net)$|noreply|^git@github\.com$/i;

const patterns: Array<{ kind: string; pattern: RegExp; allowed?: RegExp }> = [
  { kind: 'tailnet name', pattern: /[a-z0-9-]+\.ts\.net\b/gi },
  {
    kind: 'private address',
    pattern: /(?<![\d.])(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}(?![\d.])|\bfd7a:115c:a1e0:/gi
  },
  { kind: 'local host name', pattern: /:\/\/[a-z0-9.-]+\.(?:local|lan|internal|home\.arpa)\b/gi },
  { kind: 'home directory', pattern: /\/(?:home|Users)\/[a-z][\w.-]*/gi, allowed: /^\/home\/(?:user|node|bun|runner)$/i },
  { kind: 'email address', pattern: /[\w.%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/gi, allowed: allowedEmail }
];

/** The kinds of private data in a text. Returns kinds only, so a log never repeats the value. */
export const findPrivateData = (text: string): string[] =>
  patterns
    .filter(({ pattern, allowed }) => [...text.matchAll(pattern)].some(([match]) => !allowed?.test(match)))
    .map(({ kind }) => kind);
