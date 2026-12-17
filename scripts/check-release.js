const fs = require('node:fs');
const path = require('node:path');
const { version } = require('../package.json');

function validateReleaseMetadata({ version, readme, changelog, tagName = '' }) {
  const errors = [];
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    errors.push('package.json: wersja musi mieć format X.Y.Z.');
  }
  const readmeVersion = readme.match(/^\*\*Wersja ([^*]+)\*\*/m)?.[1];
  if (readmeVersion !== version) {
    errors.push(\`README.md: oczekiwano wersji \${version}, znaleziono \${readmeVersion || 'brak'}.\`);
  }
  const changelogVersion = changelog.match(/^## (\d+\.\d+\.\d+)(?:\s+—.*)?$/m)?.[1];
  if (changelogVersion !== version) {
    errors.push(\`CHANGELOG.md: pierwszy wpis powinien dotyczyć \${version}, znaleziono \${changelogVersion || 'brak'}.\`);
  }
  if (tagName && tagName !== \`v\${version}\`) {
    errors.push(\`Tag \${tagName} nie odpowiada wersji package.json (v\${version}).\`);
  }
  return errors;
}

function checkReleaseMetadata(root = path.join(__dirname, '..')) {
  const pkg = require(path.join(root, 'package.json'));
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const tagName = process.env.RELEASE_TAG || (process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : '');
  const errors = validateReleaseMetadata({ version: pkg.version, readme, changelog, tagName });
  if (errors.length) throw new Error(errors.join('\n'));
  return pkg.version;
}

if (require.main === module) {
  try {
    const checkedVersion = checkReleaseMetadata();
    console.log(\`Metadane wydania Lanwatch v\${checkedVersion} są spójne.\`);
  } catch (error) {
    console.error(\`Błąd metadanych wydania: \${error.message}\`);
    process.exitCode = 1;
  }
}

module.exports = { validateReleaseMetadata, checkReleaseMetadata };
