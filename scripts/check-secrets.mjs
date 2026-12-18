import { execSync } from 'node:child_process';

const FORBIDDEN_FILE_PATTERNS = [
  /(^|\/)\.env(\..+)?$/i,
  /(^|\/)service-account.*\.json$/i,
  /\.(pem|key|p12|pfx)$/i,
  /(^|\/)id_(rsa|ed25519)(\.pub)?$/i,
];

const ALLOWED_FILE_PATTERNS = [/(^|\/)\.env\.example$/i];

const SECRET_CONTENT_PATTERNS = [
  { name: 'Private Key', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub Token', regex: /\b(ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b/ },
  { name: 'Google API Key', regex: /\bAIza[0-9A-Za-z\-_]{35}\b/ },
  { name: 'Stripe Secret Key', regex: /\bsk_(live|test)_[0-9a-zA-Z]{24,}\b/ },
  { name: 'Slack Token', regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  {
    name: 'Hardcoded Secret Assignment',
    regex:
      /\b(JWT_SECRET|API_KEY|SECRET_KEY|DATABASE_URL|REDIS_URL|PRIVATE_KEY)\s*[:=]\s*['"](?!changeme|your_|example|placeholder|postgres:\/\/postgres:postgres@localhost|redis:\/\/localhost)[^\s'"]{12,}['"]/i,
  },
];

function getStagedFiles() {
  const output = execSync('git diff --cached --name-only --diff-filter=ACM', {
    encoding: 'utf8',
  }).trim();
  return output ? output.split(/\r?\n/).filter(Boolean) : [];
}

function getStagedAddedLines(filePath) {
  const diff = execSync(`git diff --cached -U0 -- "${filePath}"`, {
    encoding: 'utf8',
  });
  return diff
    .split(/\r?\n/)
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .map((line) => line.slice(1));
}

const stagedFiles = getStagedFiles();
const violations = [];

for (const file of stagedFiles) {
  const isAllowed = ALLOWED_FILE_PATTERNS.some((pattern) => pattern.test(file));
  if (!isAllowed && FORBIDDEN_FILE_PATTERNS.some((pattern) => pattern.test(file))) {
    violations.push(`Forbidden file staged: ${file}`);
    continue;
  }

  if (isAllowed || file === 'scripts/check-secrets.mjs') {
    continue;
  }

  const addedLines = getStagedAddedLines(file);
  for (const line of addedLines) {
    for (const { name, regex } of SECRET_CONTENT_PATTERNS) {
      if (regex.test(line)) {
        violations.push(`Potential ${name} detected in ${file}`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Secret check failed. Commit blocked:');
  for (const violation of violations) {
    console.error(`  - ${violation}`);
  }
  process.exit(1);
}
