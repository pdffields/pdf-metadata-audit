const INFO_KEYS = [
  'Author',
  'Creator',
  'Producer',
  'Title',
  'Subject',
  'Keywords',
  'CreationDate',
  'ModDate',
  'Trapped'
];

function decodePdfLiteral(raw) {
  return raw
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .trim();
}

function decodeHexString(hex) {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length < 2) return '';
  const bytes = [];
  for (let i = 0; i < clean.length; i += 2) {
    bytes.push(parseInt(clean.slice(i, i + 2).padEnd(2, '0'), 16));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out.trim();
  }
  return Buffer.from(bytes).toString('latin1').trim();
}

export function auditPdfMetadata(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const text = buf.toString('latin1');

  if (!text.startsWith('%PDF-')) {
    throw new Error('Input does not begin with a valid %PDF- header');
  }

  const pdfVersionMatch = text.match(/^%PDF-(\d+\.\d+)/);
  const pdfVersion = pdfVersionMatch ? pdfVersionMatch[1] : 'unknown';

  const infoFields = {};
  for (const key of INFO_KEYS) {
    const litRe = new RegExp(`/${key}\\s*\\(((?:\\\\.|[^\\\\)])*)\\)`);
    const litMatch = text.match(litRe);
    if (litMatch && litMatch[1].trim().length > 0) {
      infoFields[key] = decodePdfLiteral(litMatch[1]);
      continue;
    }
    const hexRe = new RegExp(`/${key}\\s*<([0-9A-Fa-f\\s]+)>`);
    const hexMatch = text.match(hexRe);
    if (hexMatch && hexMatch[1].trim().length > 0) {
      const decoded = decodeHexString(hexMatch[1]);
      if (decoded.length > 0) infoFields[key] = decoded;
    }
  }

  const xmpMatches = text.match(/<x:xmpmeta[\s\S]*?<\/x:xmpmeta>/gi) || [];
  const xmpStreamCount = xmpMatches.length;
  const xmpBytes = xmpMatches.reduce((sum, block) => sum + block.length, 0);
  const hasXmpHistory = xmpMatches.some((block) => /xmpMM:History|stEvt:/i.test(block));

  const eofCount = (text.match(/%%EOF/g) || []).length;
  const annotationCount = (text.match(/\/Subtype\s*\/(?:Text|FreeText|Highlight|Underline|StrikeOut|Squiggly|Stamp|Caret|Ink|Popup|FileAttachment|Redact)\b/g) || []).length;
  const hasEmbeddedFiles = /\/EmbeddedFiles\b|\/Filespec\b/.test(text);
  const hasJavaScript = /\/JavaScript\b|\/JS\b/.test(text);

  const findings = [];
  if (Object.keys(infoFields).length > 0) {
    findings.push({
      code: 'INFO_METADATA',
      severity: 'medium',
      detail: `Found ${Object.keys(infoFields).length} /Info dictionary field(s): ${Object.keys(infoFields).join(', ')}`
    });
  }
  if (xmpStreamCount > 0) {
    findings.push({
      code: 'XMP_XML_STREAM',
      severity: hasXmpHistory ? 'high' : 'medium',
      detail: `Found ${xmpStreamCount} embedded XMP XML stream(s) (${xmpBytes} bytes)${hasXmpHistory ? ' including xmpMM edit history' : ''}`
    });
  }
  if (eofCount > 1) {
    findings.push({
      code: 'INCREMENTAL_REVISIONS',
      severity: 'high',
      detail: `Found ${eofCount} %%EOF markers (prior incremental save revisions may retain deleted text or metadata)`
    });
  }
  if (annotationCount > 0) {
    findings.push({
      code: 'ANNOTATIONS_PRESENT',
      severity: 'medium',
      detail: `Found ${annotationCount} comment/markup/redaction annotation object(s)`
    });
  }
  if (hasEmbeddedFiles) {
    findings.push({
      code: 'EMBEDDED_FILES',
      severity: 'high',
      detail: 'PDF references /EmbeddedFiles or /Filespec attachments'
    });
  }
  if (hasJavaScript) {
    findings.push({
      code: 'JAVASCRIPT_ACTIONS',
      severity: 'high',
      detail: 'PDF contains /JavaScript or /JS action tokens'
    });
  }

  return {
    pdfVersion,
    byteLength: buf.length,
    clean: findings.length === 0,
    infoFields,
    xmpStreamCount,
    xmpBytes,
    hasXmpHistory,
    eofCount,
    annotationCount,
    hasEmbeddedFiles,
    hasJavaScript,
    findings
  };
}
