// The API returns language codes for problems, but only display names for reports.
export function languageName(name: string) {
  const value = name.trim();
  if (/^c\+\+|^cpp/i.test(value)) return "C++";
  if (/^c(?:\s|\d|_|$)/i.test(value)) return "C";
  if (/^java(?:\s|\d|_|$)/i.test(value)) return "Java";
  if (/^python(?:\s|\d|_|$)/i.test(value)) return "Python";
  return value;
}
