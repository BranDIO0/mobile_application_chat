import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

// A real two-page PDF; test the actual renderer, not a mocked native PDF service.
function twoPages() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300] /Contents 5 0 R >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300] /Contents 6 0 R >>',
    ...['1 0 0 rg 10 10 100 100 re f', '0 0 1 rg 10 10 100 100 re f'].map(s => `<< /Length ${s.length} >>\nstream\n${s}\nendstream`),
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((value, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${value}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 7\n0000000000 65535 f \n${offsets.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(pdf));
}

test('local PDF reports both pages and renders their different contents', async () => {
  const task = getDocument({ data: twoPages(), useSystemFonts: true, useWasm: false });
  try {
    const pdf = await task.promise;
    assert.equal(pdf.numPages, 2);
    for (const number of [1, 2]) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const canvas = createCanvas(viewport.width, viewport.height);
      const ctx = canvas.getContext('2d');
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const pixel = [...ctx.getImageData(50, 250, 1, 1).data];
      assert.deepEqual(pixel, number === 1 ? [255, 0, 0, 255] : [0, 0, 255, 255]);
    }
  } finally { await task.destroy(); }
});

test('invalid local bytes reject instead of showing an empty successful preview', async () => {
  const task = getDocument({ data: new Uint8Array(Buffer.from('not a PDF')) });
  try { await assert.rejects(task.promise); }
  finally { await task.destroy(); }
});
