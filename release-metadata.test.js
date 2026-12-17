const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { validateReleaseMetadata } = require('./scripts/check-release');

const root = __dirname;
const version = require('./package.json').version;
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');

test('release metadata in package, README and CHANGELOG stays in sync', () => {
  assert.deepEqual(validateReleaseMetadata({ version, readme, changelog }), []);
});

test('release metadata check detects a stale README version', () => {
  const staleReadme = readme.replace('**Wersja ' + version + '**', '**Wersja 0.0.0**');
  assert.match(validateReleaseMetadata({ version, readme: staleReadme, changelog }).join(' '), /README.md/);
});

test('release metadata check rejects a tag that differs from package version', () => {
  assert.match(validateReleaseMetadata({ version, readme, changelog, tagName: 'v0.0.0' }).join(' '), /Tag v0.0.0/);
});
