// Tests for file-sizes.cjs. Run with `node --test .github/scripts/file-sizes.test.cjs`.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { threshold, lineCount, report } = require('./file-sizes.cjs');

test('source files get the source threshold', () => {
  assert.equal(threshold('backend/OpenCaveMap.Api/Controllers/SegmentsController.cs'), 400);
  assert.equal(threshold('frontend/src/pages/SegmentEntryPage.tsx'), 400);
  assert.equal(threshold('frontend/vite.config.ts'), 400);
});

test('test files get the test threshold', () => {
  assert.equal(threshold('backend/OpenCaveMap.Api.Tests/SegmentsApiTests.cs'), 600);
  assert.equal(threshold('frontend/src/test/mockFetch.ts'), 600);
  assert.equal(threshold('frontend/e2e/segments.spec.ts'), 600);
  assert.equal(threshold('frontend/src/pages/readings.test.ts'), 600);
});

test('files that are not backend or frontend code have no threshold', () => {
  assert.equal(threshold('backend/OpenCaveMap.Database/Scripts/0001-Initial.sql'), null);
  assert.equal(threshold('frontend/package-lock.json'), null);
  assert.equal(threshold('.github/scripts/file-sizes.cjs'), null);
  assert.equal(threshold('AGENTS.md'), null);
});

test('lines are counted with or without a final newline', () => {
  assert.equal(lineCount(''), 0);
  assert.equal(lineCount('a\n'), 1);
  assert.equal(lineCount('a\nb'), 2);
  assert.equal(lineCount('a\r\nb\r\n'), 2);
});

test('there is no report when no file is over its threshold', () => {
  assert.equal(report([]), null);
  assert.equal(report([{ file: 'frontend/src/App.tsx', threshold: 400, before: 390, after: 400 }]), null);
});

test('the report lists only the files over their threshold, with how each changed', () => {
  const text = report([
    { file: 'frontend/src/pages/Grew.tsx', threshold: 400, before: 380, after: 430 },
    { file: 'frontend/src/pages/Small.tsx', threshold: 400, before: 10, after: 20 },
    { file: 'backend/OpenCaveMap.Api.Tests/ShrankTests.cs', threshold: 600, before: 900, after: 700 },
    { file: 'frontend/src/pages/Added.tsx', threshold: 400, before: null, after: 401 },
    { file: 'frontend/src/pages/Same.tsx', threshold: 400, before: 500, after: 500 },
  ]);
  const rows = text.split('\n').filter((line) => line.startsWith('| `'));
  assert.deepEqual(rows, [
    '| `backend/OpenCaveMap.Api.Tests/ShrankTests.cs` | 600 | 900 | 700 | −200 |',
    '| `frontend/src/pages/Added.tsx` | 400 | — | 401 | new file |',
    '| `frontend/src/pages/Grew.tsx` | 400 | 380 | 430 | +50 |',
    '| `frontend/src/pages/Same.tsx` | 400 | 500 | 500 | no change |',
  ]);
});
