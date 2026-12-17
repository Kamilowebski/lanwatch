const fs = require('node:fs');
const path = require('node:path');
const { version } = require('../package.json');

const changelog = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8');
const lines = changelog.split(/\\r?\\n/);
const start = lines.findIndex(line => line === '## ' + version || line.startsWith('## ' + version + ' —'));
if (start < 0) {
  console.error('Brak wpisu ' + version + ' w CHANGELOG.md.');
  process.exit(1);
}
let end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
if (end < 0) end = lines.length;
process.stdout.write(lines.slice(start, end).join('\\n').trim() + '\\n');
