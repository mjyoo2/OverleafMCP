// Pure parser for LaTeX (pdflatex / latexmk) .log output.
// Kept separate from the MCP server so it can be unit-tested without starting
// the server (which loads configuration and exits when none is present).

// Errors: file-line-error form ("./main.tex:12: Undefined control sequence.")
// or classic form ("! LaTeX Error: File `x.sty' not found.").
// Any LaTeX source file (.tex, .sty, .cls, ...), with spaces allowed in the path.
const FILE_LINE_ERROR = /^(?:\.\/)?.+?\.(?:tex|sty|cls|def|ltx|cfg|clo|bbx|cbx):\d+: (?!.*Warning:).+$/;
const CLASSIC_ERROR = /^! .+$/;

// Warnings that matter for a finished document.
const WARNING_PATTERNS = [
  /^(LaTeX|Package [\w-]+|Class [\w-]+) Warning:/,
  /^(?:\.\/)?.+?\.(?:tex|sty|cls|def|ltx|cfg|clo|bbx|cbx):\d+: (LaTeX|Package [\w-]+|Class [\w-]+) Warning:/,
  /^LaTeX Font Warning:/,
  /Reference `.+' on page \d+ undefined/,
  /Citation `.+' on page \d+ undefined/,
  /Label\(s\) may have changed/,
];

const OVERFULL = /^Overfull \\[hv]box/;
const UNDERFULL = /^Underfull \\[hv]box/;
// The log hard-wraps long lines at 79 columns, so the "Output written on
// <path> (N pages" line can be split across two lines. Match over the whole
// text, allowing the path to span the break (paths contain no parentheses).
const PAGES = /Output written on [^(]*\((\d+) pages?/;

export function parseLatexLog(logText) {
  const text = String(logText ?? '');
  const lines = text.split(/\r?\n/);
  const errors = [];
  const warnings = [];
  let overfull = 0;
  let underfull = 0;

  for (const line of lines) {
    if (FILE_LINE_ERROR.test(line) || CLASSIC_ERROR.test(line)) {
      errors.push(line.trim());
      continue;
    }
    if (OVERFULL.test(line)) { overfull++; continue; }
    if (UNDERFULL.test(line)) { underfull++; continue; }
    if (WARNING_PATTERNS.some((re) => re.test(line))) warnings.push(line.trim());
  }

  const pageMatch = text.match(PAGES);
  const pages = pageMatch ? Number(pageMatch[1]) : null;

  // Dedupe while keeping first-seen order; the same undefined reference is
  // often reported once per LaTeX pass.
  const unique = (arr) => [...new Set(arr)];

  return {
    pages,
    errors: unique(errors),
    warnings: unique(warnings),
    overfullBoxes: overfull,
    underfullBoxes: underfull,
  };
}
