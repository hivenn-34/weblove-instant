import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

const { createFinalWebsiteZip } = await import('../packages/template-runtime/site-generator.js');

const encoder = new TextEncoder();

function buffer(text) {
  return encoder.encode(text).buffer;
}

test('final ZIP mempunyai index.html dan seluruh asset', async () => {
  const templateHtml = '<!doctype html><html><head><title>Raw</title></head><body><script>window.rawTemplate = true;</script></body></html>';
  const originalTemplateHtml = templateHtml.slice();

  const result = await createFinalWebsiteZip({
    templateHtml,
    templateId: 'template-001',
    template: { version: '1.1.0' },
    projectId: 'studio-WL-TEST',
    formData: {
      mainTitle: 'CINTA KITA',
      receiverName: 'Bima',
      page1Photos: ['blob:photo-1', 'blob:photo-2'],
      musicFile: 'data:audio/mpeg;base64,AAAA',
    },
    assets: [
      {
        fieldKey: 'page1Photos',
        index: 0,
        fileName: 'page1Photos-01.webp',
        data: buffer('image-one'),
        mimeType: 'image/webp',
        type: 'image',
      },
      {
        fieldKey: 'page1Photos',
        index: 1,
        fileName: 'page1Photos-02.webp',
        data: buffer('image-two'),
        mimeType: 'image/webp',
        type: 'image',
      },
      {
        fieldKey: 'musicFile',
        index: 0,
        fileName: 'musicFile-01.mp3',
        data: buffer('music'),
        mimeType: 'audio/mpeg',
        type: 'audio',
      },
    ],
    templateFiles: [
      {
        path: 'assets/template.css',
        data: buffer('body { color: red; }'),
        mimeType: 'text/css',
      },
    ],
  });

  assert.equal(templateHtml, originalTemplateHtml);

  const zip = await JSZip.loadAsync(await result.zipBlob.arrayBuffer());
  const files = Object.keys(zip.files).sort();
  assert.ok(files.includes('index.html'));
  assert.ok(files.includes('_metadata.json'));
  assert.ok(files.includes('assets/images/page1Photos-01.webp'));
  assert.ok(files.includes('assets/images/page1Photos-02.webp'));
  assert.ok(files.includes('assets/audio/musicFile-01.mp3'));
  assert.ok(files.includes('assets/template.css'));

  const html = await zip.file('index.html').async('string');
  assert.equal(html.includes('blob:'), false);
  assert.equal(html.includes('data:audio'), false);
  assert.match(html, /assets\/images\/page1Photos-01\.webp/);
  assert.match(html, /assets\/audio\/musicFile-01\.mp3/);
});
