import { describe, expect, it } from '@jest/globals'
import { chunkDocument, extractDocument } from './documentService.js'

function createTextPdf(text) {
  const newline = '\r\n'
  const stream = `BT /F1 18 Tf 20 100 Td (${text}) Tj ET`
  const objects = [
    `1 0 obj${newline}<< /Type /Catalog /Pages 2 0 R >>${newline}endobj${newline}`,
    `2 0 obj${newline}<< /Type /Pages /Kids [3 0 R] /Count 1 >>${newline}endobj${newline}`,
    `3 0 obj${newline}<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>${newline}endobj${newline}`,
    `4 0 obj${newline}<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>${newline}endobj${newline}`,
    `5 0 obj${newline}<< /Length ${Buffer.byteLength(stream)} >>${newline}stream${newline}${stream}${newline}endstream${newline}endobj${newline}`,
  ]
  let content = `%PDF-1.4${newline}`
  const offsets = [0]
  for (const object of objects) {
    offsets.push(Buffer.byteLength(content))
    content += object
  }
  const xrefOffset = Buffer.byteLength(content)
  content += `xref${newline}0 ${objects.length + 1}${newline}0000000000 65535 f ${newline}`
  for (const offset of offsets.slice(1)) {
    content += `${String(offset).padStart(10, '0')} 00000 n ${newline}`
  }
  content += `trailer${newline}<< /Size ${objects.length + 1} /Root 1 0 R >>${newline}startxref${newline}${xrefOffset}${newline}%%EOF${newline}`
  return Buffer.from(content, 'ascii')
}

describe('document text extraction', () => {
  it('extracts readable text from a valid PDF', async () => {
    const result = await extractDocument({
      buffer: createTextPdf('Project plan'),
      originalname: 'plan.pdf',
    })

    expect(result.contentType).toBe('application/pdf')
    expect(result.text).toContain('Project plan')
  })

  it('reads UTF-8 text and normalizes line endings', async () => {
    const result = await extractDocument({
      buffer: Buffer.from('Project overview\r\nMilestones and deliverables.', 'utf8'),
      originalname: 'notes.md',
    })

    expect(result).toEqual({
      name: 'notes.md',
      contentType: 'text/markdown',
      text: 'Project overview\nMilestones and deliverables.',
    })
  })

  it('rejects unsupported files and invalid PDF headers', async () => {
    await expect(extractDocument({
      buffer: Buffer.from('not a document'),
      originalname: 'program.exe',
    })).rejects.toMatchObject({ status: 400 })

    await expect(extractDocument({
      buffer: Buffer.from('not a PDF'),
      originalname: 'notes.pdf',
    })).rejects.toMatchObject({ status: 400 })
  })

  it('rejects text that exceeds the indexing limit', async () => {
    await expect(extractDocument({
      buffer: Buffer.from('a'.repeat(200_001)),
      originalname: 'large.txt',
    })).rejects.toMatchObject({ status: 413 })
  })
})

describe('document chunking', () => {
  it('splits long text into bounded overlapping chunks without losing the ending', () => {
    const text = Array.from({ length: 2_500 }, (_, index) => `word${index}`).join(' ')
    const chunks = chunkDocument(text)

    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every((chunk) => chunk.length <= 1_800)).toBe(true)
    expect(chunks.join(' ')).toContain('word2499')
  })
})
