// Only trusted vocabulary and program structure reach the reviewer.
const vocabulary = new Set((
  "def return if else elif for while in range int long short float double bool void " +
  "True False None true false and or not input print map sum split strip list tuple " +
  "read readline stdin stdout write sys import from as include stdio iostream h " +
  "main scanf printf puts cin cout std endl using namespace public static class " +
  "Main String System out println nextInt nextLong Scanner new java util args " +
  "try catch except switch case break continue const auto signed unsigned size_t"
).split(" "));

export function reviewSource(language: string, source: string) {
  const python = language === "python3";
  const cpp = language === "cpp17" || language === "c17";
  // Resolve line splicing before looking for C comments. Avoid ambiguous Java escapes.
  if (language === "java21" && /\\u/.test(source)) return null;
  const code = cpp ? source.replace(/\\[ \t]*\r?\n/g, "") : source;
  const names = new Map<string, string>();
  const identifier = /[\p{L}_$][\p{L}\p{M}\p{N}_$]*/uy;
  let result = "";
  let i = 0;
  while (i < code.length) {
    if (python ? code[i] === "#" : code.startsWith("//", i)) {
      while (i < code.length && !/[\r\n]/.test(code[i])) i++;
      continue;
    }
    if (!python && code.startsWith("/*", i)) {
      const end = code.indexOf("*/", i + 2);
      if (end < 0) return null;
      i = end + 2;
      result += " ";
      continue;
    }
    const char = code[i];
    if (char === '"' || char === "'") {
      const triple = (python || language === "java21") && code.startsWith(char.repeat(3), i);
      const delimiter = triple ? char.repeat(3) : char;
      i += delimiter.length;
      const start = i;
      while (i < code.length && !code.startsWith(delimiter, i)) {
        i += code[i] === "\\" ? 2 : 1;
      }
      if (i >= code.length) return null;
      const literal = code.slice(start, i);
      // Preserve numeric format specifiers and line endings, never arbitrary prose.
      result += /^(?:%l{0,2}[diu]|\\[nt]|[ 0-9+-]){0,32}$/.test(literal)
        ? char + literal + char : '"TEXT"';
      i += delimiter.length;
      continue;
    }
    identifier.lastIndex = i;
    const word = identifier.exec(code)?.[0];
    if (word) {
      if (cpp && word.endsWith("R") && code[i + word.length] === '"') return null;
      if (!names.has(word)) names.set(word, "v" + names.size);
      result += vocabulary.has(word) ? word : names.get(word);
      i += word.length;
    } else {
      result += /[\t\r\n -~]/.test(char) ? char : " ";
      i++;
    }
  }
  return result;
}
