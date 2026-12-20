# pdf-metadata-audit

Zero-dependency Node.js CLI and library for auditing hidden PDF metadata before sending contracts, court filings, tax returns, or mortgage statements.

## What It Detects Locally

- **`/Info` dictionary metadata**: `/Author`, `/Creator`, `/Producer`, `/Title`, `/Subject`, `/Keywords`, `/CreationDate`, `/ModDate` (both literal and UTF-16BE hex strings)
- **Embedded XMP XML streams (`<x:xmpmeta>`)**: including `xmpMM:History` edit logs
- **Incremental save revisions (`%%EOF` count > 1)**: flags PDFs that still retain prior deleted content or old metadata inside earlier revisions
- **Hidden comment and markup annotations**: `/Text`, `/FreeText`, `/Highlight`, `/Stamp`, `/Redact`, `/Popup`
- **Embedded attachments and JavaScript actions**: `/EmbeddedFiles`, `/Filespec`, `/JavaScript`

## Usage

Zero dependencies, requires Node.js 18+:

```bash
git clone https://github.com/pdffields/pdf-metadata-audit.git
cd pdf-metadata-audit
node ./bin/cli.js document.pdf
node ./bin/cli.js --json --strict ./discovery/*.pdf
npm test
```

With `--strict`, the CLI exits with code `1` whenever any hidden metadata or multiple `%%EOF` revision finding is detected, making it ready for automated CI and compliance checks.

## Need a Browser-Local Scrubber to Rebuild Clean Single-Revision PDFs?

This CLI audits PDFs read-only. To deep-rebuild a clean single-revision (`1 %%EOF`) PDF with `/Info`, XMP XML, and optional annotations completely stripped in browser memory (`0 KB` uploaded):

- **Browser-Local PDF Metadata Scrubber**: https://www.pdffields.com/remove-pdf-metadata
- **Browser-Local PDF Redaction Leak Checker**: https://www.pdffields.com/pdf-redaction-checker
- **Permanent 200 DPI PDF Redaction**: https://www.pdffields.com/redact-pdf
- **Browser-Local PDF Bates Numbering & Discovery Log**: https://www.pdffields.com/bates-numbering-pdf

## License

MIT License. Copyright (c) 2026 PDFFields.
