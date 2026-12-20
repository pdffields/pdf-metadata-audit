import test from 'node:test';
import assert from 'node:assert/strict';
import { auditPdfMetadata } from '../src/index.js';

test('reports CLEAN on minimal single-revision PDF with zero metadata', () => {
  const pdf = Buffer.from(
    '%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n',
    'latin1'
  );
  const res = auditPdfMetadata(pdf);
  assert.equal(res.clean, true);
  assert.equal(res.eofCount, 1);
  assert.equal(res.xmpStreamCount, 0);
  assert.deepEqual(res.infoFields, {});
});

test('flags /Info keys, XMP history, multiple %%EOF revisions, and annotations', () => {
  const pdf = Buffer.from(
    '%PDF-1.7\n' +
    '1 0 obj << /Author (Jane Doe) /Creator (Adobe Acrobat Pro) /Producer (PDFium) >> endobj\n' +
    '2 0 obj << /Subtype /Text /Contents (Internal review note) >> endobj\n' +
    '3 0 obj <x:xmpmeta><rdf:RDF><xmpMM:History>edited</xmpMM:History></rdf:RDF></x:xmpmeta> endobj\n' +
    '%%EOF\n' +
    '4 0 obj << /Type /Page >> endobj\n' +
    '%%EOF\n',
    'latin1'
  );
  const res = auditPdfMetadata(pdf);
  assert.equal(res.clean, false);
  assert.equal(res.eofCount, 2);
  assert.equal(res.infoFields.Author, 'Jane Doe');
  assert.equal(res.infoFields.Creator, 'Adobe Acrobat Pro');
  assert.equal(res.xmpStreamCount, 1);
  assert.equal(res.hasXmpHistory, true);
  assert.equal(res.annotationCount, 1);
  const codes = res.findings.map((f) => f.code);
  assert.ok(codes.includes('INFO_METADATA'));
  assert.ok(codes.includes('XMP_XML_STREAM'));
  assert.ok(codes.includes('INCREMENTAL_REVISIONS'));
  assert.ok(codes.includes('ANNOTATIONS_PRESENT'));
});

test('throws on non-PDF input', () => {
  assert.throws(() => auditPdfMetadata(Buffer.from('not a pdf')), /valid %PDF-/);
});
