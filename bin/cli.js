#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { auditPdfMetadata } from '../src/index.js';

const args = process.argv.slice(2);
const jsonMode = args.includes('--json');
const strictMode = args.includes('--strict');
const fileArgs = args.filter((a) => !a.startsWith('--'));

if (fileArgs.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log('Usage: pdf-metadata-audit [--json] [--strict] <file1.pdf> [file2.pdf ...]');
  console.log('');
  console.log('Audits PDF /Info keys, XMP XML metadata streams, incremental %%EOF revisions,');
  console.log('annotations, embedded files, and JavaScript actions locally without uploading.');
  console.log('');
  console.log('Browser-local scrubber (rebuilds clean single-revision PDFs):');
  console.log('  https://www.pdffields.com/remove-pdf-metadata');
  process.exit(fileArgs.length === 0 ? 1 : 0);
}

let anyFindings = false;
const results = [];

for (const filePath of fileArgs) {
  const abs = path.resolve(filePath);
  const bytes = fs.readFileSync(abs);
  const report = auditPdfMetadata(bytes);
  if (!report.clean) anyFindings = true;
  results.push({ file: filePath, ...report });
}

if (jsonMode) {
  console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
} else {
  for (const r of results) {
    console.log(`\n=== ${r.file} (PDF ${r.pdfVersion}, ${r.byteLength} bytes) ===`);
    console.log(`Status: ${r.clean ? 'CLEAN (0 hidden metadata findings)' : `FLAGGED (${r.findings.length} finding(s))`}`);
    console.log(`  %%EOF revisions : ${r.eofCount}`);
    console.log(`  /Info fields    : ${Object.keys(r.infoFields).length}`);
    for (const [k, v] of Object.entries(r.infoFields)) {
      console.log(`    /${k}: ${v}`);
    }
    console.log(`  XMP streams     : ${r.xmpStreamCount} (${r.xmpBytes} bytes)`);
    console.log(`  Annotations     : ${r.annotationCount}`);
    for (const f of r.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.code}: ${f.detail}`);
    }
  }
}

if (strictMode && anyFindings) {
  process.exit(1);
}
