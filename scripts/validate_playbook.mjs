#!/usr/bin/env node
/**
 * Validate Flutter Playbook structure, lesson integrity, registry JSON, and safe intake diffs.
 *
 * Usage:
 *   node scripts/validate_playbook.mjs
 *   node scripts/validate_playbook.mjs --check-safe-intake-only <base-ref> <head-ref>
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const INTAKE_DIR = path.join(ROOT, 'lessons', 'needs-agent-review');
const REGISTRY_DIR = path.join(ROOT, 'projects', 'registry');
const WORKFLOWS_DIR = path.join(ROOT, '.github', 'workflows');

const CANONICAL_FILES = {
  'lessons/state-and-lifecycle.md': 'STATE',
  'lessons/ui-and-widgets.md': 'UI',
  'lessons/network-and-api.md': 'NET',
  'lessons/navigation-and-platform.md': 'NAV',
};

const REQUIRED_LESSON_FIELDS = [
  '- **Scope:**',
  '- **Categories:**',
  '- **Lifecycle:**',
  '- **Technical areas / data flow:**',
  '- **Applies when:**',
  '- **Symptom:**',
  '- **Reproduction:**',
  '- **Root cause:**',
  '- **Rule:**',
  '- **Bad pattern:**',
  '- **Good pattern:**',
  '- **Why this solution is preferred:**',
  '- **Exceptions / caveats:**',
  '- **Regression scenario:**',
  '- **Automated test:**',
  '- **Verification:**',
  '- **Related lessons:**',
];

const INTAKE_FILENAME_RE = /^[a-z0-9-]+-\d{8}(?:-\d{4})?-[a-z0-9-]+\.md$/;
const CANONICAL_HEADING_RE = /^## \[([A-Z]+-\d+)\]\s+.+/;
const PENDING_HEADING_RE = /^## \[(PENDING|NEEDS-REVIEW)\]\s+.+/;
const REF_ID_RE = /\[([A-Z]+-\d+)\]/g;
const CODE_FENCE_RE = /^```/gm;

const SECRET_PATTERNS = [
  ['GitHub classic token', /\bghp_[A-Za-z0-9]{20,}\b/],
  ['GitHub fine-grained PAT', /\bgithub_pat_[A-Za-z0-9_]{20,}\b/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Google API key', /\bAIzaSy[0-9A-Za-z_-]{30,}\b/],
  ['Private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Hardcoded Bearer JWT', /Bearer\s+eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/],
];

function readUtf8(absPath) {
  return fs.readFileSync(absPath, 'utf8').replace(/^\uFEFF/, '');
}

function checkSecrets(text, relPath, errors) {
  for (const [label, pattern] of SECRET_PATTERNS) {
    if (pattern.test(text)) {
      errors.push(`${relPath}: potential secret detected (${label})`);
    }
  }
}

function validateCanonicalLessons(errors) {
  const allIds = [];
  const idSet = new Set();
  const fileTexts = new Map();

  for (const relPath of Object.keys(CANONICAL_FILES).sort()) {
    const expectedPrefix = CANONICAL_FILES[relPath];
    const absPath = path.join(ROOT, relPath);
    if (!fs.existsSync(absPath)) {
      errors.push(`${relPath}: missing canonical topic file`);
      continue;
    }

    const raw = readUtf8(absPath);
    fileTexts.set(relPath, raw);
    checkSecrets(raw, relPath, errors);

    const fenceCount = (raw.match(CODE_FENCE_RE) || []).length;
    if (fenceCount % 2 !== 0) {
      errors.push(`${relPath}: unbalanced markdown code fences (${fenceCount})`);
    }

    const sections = raw
      .split(/(?=^## \[)/m)
      .filter((sec) => sec.startsWith('## ['));

    for (const sec of sections) {
      const firstLine = sec.split(/\r?\n/, 1)[0];
      const match = CANONICAL_HEADING_RE.exec(firstLine);
      if (!match) {
        errors.push(
          `${relPath}: invalid canonical heading '${firstLine}' (expected '## [${expectedPrefix}-###] Title')`,
        );
        continue;
      }

      const lessonId = match[1];
      const prefix = lessonId.split('-')[0];
      if (prefix !== expectedPrefix) {
        errors.push(
          `${relPath}: lesson [${lessonId}] uses prefix '${prefix}', expected '${expectedPrefix}'`,
        );
      }

      if (idSet.has(lessonId)) {
        errors.push(`${relPath}: duplicate lesson ID [${lessonId}]`);
      } else {
        idSet.add(lessonId);
        allIds.push(lessonId);
      }

      for (const field of REQUIRED_LESSON_FIELDS) {
        if (!sec.includes(field)) {
          errors.push(`${relPath} [${lessonId}]: missing required field '${field}'`);
        }
      }
    }
  }

  for (const [relPath, raw] of fileTexts.entries()) {
    for (const match of raw.matchAll(REF_ID_RE)) {
      const refId = match[1];
      if (!idSet.has(refId)) {
        errors.push(`${relPath}: broken cross-reference [${refId}]`);
      }
    }
  }

  return allIds;
}

function validateIntakeLessons(canonicalIdSet, errors) {
  const pendingFiles = [];
  if (!fs.existsSync(INTAKE_DIR)) {
    return pendingFiles;
  }

  const entries = fs
    .readdirSync(INTAKE_DIR)
    .filter((name) => name.endsWith('.md') && name.toLowerCase() !== 'readme.md')
    .sort();

  for (const name of entries) {
    const absPath = path.join(INTAKE_DIR, name);
    const relPath = `lessons/needs-agent-review/${name}`;
    pendingFiles.push(relPath);

    if (!INTAKE_FILENAME_RE.test(name)) {
      errors.push(
        `${relPath}: filename must match '<project-id>-YYYYMMDD[-HHMM]-<slug>.md' (lowercase ASCII/hyphens)`,
      );
    }

    const raw = readUtf8(absPath);
    checkSecrets(raw, relPath, errors);

    const fenceCount = (raw.match(CODE_FENCE_RE) || []).length;
    if (fenceCount % 2 !== 0) {
      errors.push(`${relPath}: unbalanced markdown code fences (${fenceCount})`);
    }

    const headings = raw.split(/\r?\n/).filter((line) => line.startsWith('## ['));
    if (headings.length !== 1) {
      errors.push(
        `${relPath}: intake file must contain exactly 1 lesson heading '## [PENDING] ...' (found ${headings.length})`,
      );
    } else if (!PENDING_HEADING_RE.test(headings[0])) {
      errors.push(
        `${relPath}: intake heading must use '[PENDING]' or '[NEEDS-REVIEW]', not a canonical ID ('${headings[0]}')`,
      );
    }

    if (!/^- \*\*Status:\*\*\s*NEEDS_AGENT_REVIEW\s*$/m.test(raw)) {
      errors.push(`${relPath}: missing '- **Status:** NEEDS_AGENT_REVIEW'`);
    }

    const topicMatch = /^- \*\*Target topic:\*\*\s*`?([^`\r\n]+?)`?\s*$/m.exec(raw);
    if (!topicMatch) {
      errors.push(`${relPath}: missing '- **Target topic:** lessons/<topic>.md'`);
    } else {
      const targetTopic = topicMatch[1].trim();
      if (!(targetTopic in CANONICAL_FILES)) {
        errors.push(
          `${relPath}: invalid Target topic '${targetTopic}' (must be one of ${Object.keys(CANONICAL_FILES).sort().join(', ')})`,
        );
      }
    }

    const actionMatch = /^- \*\*Action:\*\*\s*(.+?)\s*$/m.exec(raw);
    if (!actionMatch) {
      errors.push(`${relPath}: missing '- **Action:** create' or 'update (<ID>)'`);
    } else {
      const actionVal = actionMatch[1].trim();
      if (actionVal !== 'create') {
        const updMatch = /^update\s*\(\s*([A-Z]+-\d+)\s*\)$/.exec(actionVal);
        if (!updMatch) {
          errors.push(
            `${relPath}: invalid Action '${actionVal}' (use 'create' or 'update (LESSON-ID)')`,
          );
        } else if (!canonicalIdSet.has(updMatch[1])) {
          errors.push(
            `${relPath}: update target '${updMatch[1]}' does not exist in canonical lessons`,
          );
        }
      }
    }

    for (const field of REQUIRED_LESSON_FIELDS) {
      if (!raw.includes(field)) {
        errors.push(`${relPath}: missing required field '${field}'`);
      }
    }
  }

  return pendingFiles;
}

function validateRegistry(errors) {
  const projects = [];
  if (!fs.existsSync(REGISTRY_DIR)) {
    errors.push('projects/registry: directory missing');
    return projects;
  }

  const requiredKeys = ['project_id', 'display_name', 'git_remotes', 'playbook_branch'];
  const entries = fs
    .readdirSync(REGISTRY_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort();

  for (const name of entries) {
    const absPath = path.join(REGISTRY_DIR, name);
    const relPath = `projects/registry/${name}`;
    const raw = readUtf8(absPath);
    checkSecrets(raw, relPath, errors);

    let data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      errors.push(`${relPath}: invalid JSON (${err.message})`);
      continue;
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      errors.push(`${relPath}: root JSON value must be an object`);
      continue;
    }

    const missing = requiredKeys.filter((key) => !(key in data));
    if (missing.length > 0) {
      errors.push(`${relPath}: missing keys ${missing.join(', ')}`);
      continue;
    }

    const stem = path.basename(name, '.json');
    const pid = data.project_id;
    if (stem !== pid) {
      errors.push(`${relPath}: filename stem '${stem}' does not match project_id '${pid}'`);
    }
    if (data.playbook_branch !== `project/${pid}`) {
      errors.push(
        `${relPath}: playbook_branch '${data.playbook_branch}' must equal 'project/${pid}'`,
      );
    }
    projects.push(pid);
  }

  return projects;
}

function validateWorkflows(errors) {
  const workflows = [];
  if (!fs.existsSync(WORKFLOWS_DIR)) {
    return workflows;
  }

  const entries = fs
    .readdirSync(WORKFLOWS_DIR)
    .filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
    .sort();

  for (const name of entries) {
    const absPath = path.join(WORKFLOWS_DIR, name);
    const relPath = `.github/workflows/${name}`;
    workflows.push(relPath);

    const raw = readUtf8(absPath);
    checkSecrets(raw, relPath, errors);

    if (raw.includes('\t')) {
      errors.push(`${relPath}: contains tab character (YAML requires spaces)`);
    }

    for (const key of ['name:', 'on:', 'jobs:']) {
      if (!new RegExp(`^${key}`, 'm').test(raw)) {
        errors.push(`${relPath}: missing top-level YAML key '${key}'`);
      }
    }

    // Validate literal block scalars (e.g. `run: |`) so unindented multiline text cannot break YAML
    const lines = raw.split(/\r?\n/);
    let inBlock = false;
    let blockKeyIndent = 0;
    let blockBodyIndent = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      const indent = line.length - line.trimStart().length;

      if (inBlock) {
        if (trimmed === '') {
          continue;
        }
        if (blockBodyIndent === null) {
          if (indent <= blockKeyIndent) {
            errors.push(`${relPath}:${i + 1}: expected indented block content after '|'`);
            inBlock = false;
          } else {
            blockBodyIndent = indent;
            continue;
          }
        } else if (indent >= blockBodyIndent) {
          continue;
        } else {
          // Block ended cleanly only if this line looks like a valid YAML mapping/sequence entry
          inBlock = false;
          blockBodyIndent = null;
          if (!/^([A-Za-z0-9_.-]+\s*:|-\s+|#)/.test(trimmed)) {
            errors.push(
              `${relPath}:${i + 1}: unexpected unindented line inside/after block scalar: '${trimmed.slice(0, 60)}'`,
            );
          }
        }
      }

      if (!inBlock && /^\s*(?:-\s+)?[A-Za-z0-9_.-]+\s*:\s*[|>][-+]?\s*$/.test(line)) {
        inBlock = true;
        blockKeyIndent = indent;
        blockBodyIndent = null;
      }
    }
  }

  return workflows;
}

function checkSafeIntakeOnly(baseRef, headRef) {
  let stdout;
  try {
    stdout = execFileSync('git', ['diff', '--name-status', `${baseRef}...${headRef}`], {
      cwd: ROOT,
      encoding: 'utf8',
    });
  } catch (err) {
    console.error(`ERROR: git diff failed: ${err.message}`);
    console.log('SAFE_INTAKE_ONLY=false');
    return 1;
  }

  const lines = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    console.log('CHANGED_FILES=0');
    console.log('SAFE_INTAKE_ONLY=false');
    return 0;
  }

  const disallowed = [];
  for (const line of lines) {
    const parts = line.split('\t');
    const status = parts[0];
    const relPath = parts[parts.length - 1];

    const isIntakeMd =
      relPath.startsWith('lessons/needs-agent-review/') &&
      relPath.endsWith('.md') &&
      relPath !== 'lessons/needs-agent-review/README.md' &&
      (status === 'A' || status === 'M');

    const isRegistryJson =
      relPath.startsWith('projects/registry/') &&
      relPath.endsWith('.json') &&
      (status === 'A' || status === 'M');

    if (!(isIntakeMd || isRegistryJson)) {
      disallowed.push(`${status} ${relPath}`);
    }
  }

  console.log(`CHANGED_FILES=${lines.length}`);
  if (disallowed.length > 0) {
    console.log('SAFE_INTAKE_ONLY=false');
    for (const item of disallowed) {
      console.log(`DISALLOWED=${item}`);
    }
  } else {
    console.log('SAFE_INTAKE_ONLY=true');
  }
  return 0;
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--check-safe-intake-only') {
    if (args.length !== 3) {
      console.error('Usage: node scripts/validate_playbook.mjs --check-safe-intake-only <base-ref> <head-ref>');
      return 2;
    }
    return checkSafeIntakeOnly(args[1], args[2]);
  }

  const errors = [];
  const canonicalIds = validateCanonicalLessons(errors);
  const pendingFiles = validateIntakeLessons(new Set(canonicalIds), errors);
  const projects = validateRegistry(errors);
  const workflows = validateWorkflows(errors);

  console.log(`CANONICAL_LESSONS=${canonicalIds.length}`);
  console.log(`CANONICAL_IDS=${canonicalIds.join(', ')}`);
  console.log(`PENDING_INTAKE_FILES=${pendingFiles.length}`);
  console.log(`REGISTERED_PROJECTS=${projects.join(', ')}`);
  console.log(`WORKFLOWS=${workflows.length}`);
  console.log(`ERRORS=${errors.length}`);

  if (errors.length > 0) {
    for (const err of errors) {
      console.log(`ERR: ${err}`);
    }
    return 1;
  }
  return 0;
}

process.exit(main());
