import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards ADR 0001: src/sim must stay a pure, deterministic, headless simulation.
const SIM_DIR = import.meta.dirname;

const FORBIDDEN: { label: string; pattern: RegExp }[] = [
  { label: 'import of pixi.js', pattern: /from\s+['"]pixi\.js|import\(\s*['"]pixi\.js/ },
  { label: 'import of preact', pattern: /from\s+['"]preact|import\(\s*['"]preact/ },
  { label: 'Math.random', pattern: /\bMath\.random\b/ },
  { label: 'Date.now', pattern: /\bDate\.now\b/ },
  { label: 'performance.now', pattern: /\bperformance\.now\b/ },
  { label: 'window', pattern: /\bwindow\b/ },
  { label: 'document', pattern: /\bdocument\b/ },
];

// Comments may mention forbidden APIs (e.g. to explain the rule); only code counts.
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    const isSource = /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name);
    return isSource ? [path] : [];
  });
}

describe('src/sim purity (ADR 0001)', () => {
  it('finds simulation source files to check', () => {
    expect(sourceFiles(SIM_DIR).length).toBeGreaterThan(0);
  });

  it('contains no rendering, DOM or non-deterministic dependencies', () => {
    const violations = sourceFiles(SIM_DIR).flatMap((file) => {
      const code = stripComments(readFileSync(file, 'utf8'));
      return FORBIDDEN.filter(({ pattern }) => pattern.test(code)).map(
        ({ label }) => `${relative(SIM_DIR, file)}: ${label}`,
      );
    });
    expect(violations).toEqual([]);
  });
});
