import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLatexLog } from '../latex-log.js';

test('clean build reports page count and no problems', () => {
  const log = [
    'This is pdfTeX, Version 3.141592653',
    '(./main.tex',
    'LaTeX2e <2024-11-01>',
    'Output written on main.pdf (4 pages, 123456 bytes).',
  ].join('\n');
  const r = parseLatexLog(log);
  assert.equal(r.pages, 4);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
  assert.equal(r.overfullBoxes, 0);
});

test('page count is found when the log wraps the Output written line', () => {
  const log = [
    'Output written on C:/Users\\sahil\\AppData\\Local\\Temp\\overleaf-build-x',
    '1a9421f7b53b\\researchreport.pdf (8 pages, 457602 bytes).',
  ].join('\n');
  assert.equal(parseLatexLog(log).pages, 8);
});

test('file-line-error errors are captured', () => {
  const log = [
    './main.tex:12: Undefined control sequence.',
    'l.12 \\foo',
    '! LaTeX Error: File `missing.sty\' not found.',
  ].join('\n');
  const r = parseLatexLog(log);
  assert.deepEqual(r.errors, [
    './main.tex:12: Undefined control sequence.',
    '! LaTeX Error: File `missing.sty\' not found.',
  ]);
  assert.equal(r.pages, null);
});

test('undefined references and citations are reported as warnings, deduped', () => {
  const log = [
    "LaTeX Warning: Reference `fig:x' on page 2 undefined on input line 9.",
    "LaTeX Warning: Reference `fig:x' on page 2 undefined on input line 9.",
    "LaTeX Warning: Citation `smith2020' on page 3 undefined on input line 14.",
    'LaTeX Warning: Label(s) may have changed. Rerun to get cross-references right.',
  ].join('\n');
  const r = parseLatexLog(log);
  assert.equal(r.warnings.length, 3);
  assert.ok(r.warnings[0].includes("Reference `fig:x'"));
  assert.ok(r.warnings[1].includes("Citation `smith2020'"));
});

test('errors in paths with spaces and in .sty/.cls files are captured', () => {
  const log = [
    './Chapter 1.tex:12: Undefined control sequence.',
    './style/mypkg.sty:40: Missing number, treated as zero.',
  ].join('\n');
  const r = parseLatexLog(log);
  assert.deepEqual(r.errors, [
    './Chapter 1.tex:12: Undefined control sequence.',
    './style/mypkg.sty:40: Missing number, treated as zero.',
  ]);
});

test('package warnings from a .sty file are warnings, not errors', () => {
  const log = './style/mypkg.sty:3: Package mypkg Warning: deprecated option.';
  const r = parseLatexLog(log);
  assert.deepEqual(r.errors, []);
  assert.equal(r.warnings.length, 1);
});

test('package warnings with file-line-error prefix are warnings, not errors', () => {
  const log = './main.tex:3: Package hyperref Warning: Token not allowed in a PDF string.';
  const r = parseLatexLog(log);
  assert.deepEqual(r.errors, []);
  assert.equal(r.warnings.length, 1);
});

test('overfull and underfull boxes are counted, not listed', () => {
  const log = [
    'Overfull \\hbox (12.0pt too wide) in paragraph at lines 4--5',
    'Overfull \\vbox (3.0pt too high) has occurred',
    'Underfull \\hbox (badness 10000) in paragraph at lines 7--8',
  ].join('\n');
  const r = parseLatexLog(log);
  assert.equal(r.overfullBoxes, 2);
  assert.equal(r.underfullBoxes, 1);
  assert.deepEqual(r.warnings, []);
});

test('empty or missing log text does not throw', () => {
  assert.deepEqual(parseLatexLog('').errors, []);
  assert.deepEqual(parseLatexLog(undefined).warnings, []);
});
