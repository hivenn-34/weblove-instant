import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import JSZip from 'jszip';

// Node.js v24+ already exposes globalThis.crypto; polyfill only when absent
if (typeof globalThis.crypto === 'undefined') {
  globalThis.crypto = webcrypto;
}

const { createPackage, readPackage } = await import('../packages/package-format/index.js');

const encoder = new TextEncoder();

const manifest = {
  id: 'template-001',
  version: '1.1.0',
  schema: {
    fields: [
      { key: 'senderName', label: 'Sender', type: 'text', required: true },
      { key: 'receiverName', label: 'Receiver', type: 'text', required: true },
      { key: 'mainTitle', label: 'Title', type: 'text', required: true },
      { key: 'page1Photos', label: 'Photos', type: 'image_array', count: 2, required: true },
      { key: 'musicFile', label: 'Music', type: 'audio' },
      { key: 'musicTrigger', label: 'Trigger', type: 'select' },
    ],
  },
};

function buffer(text) {
  return encoder.encode(text).buffer;
}

function sampleProjectData() {
  return {
    orderId: 'WL-TEST',
    templateId: 'template-001',
    senderName: 'Legacy Sender',
    formData: {
      senderName: 'Alya',
      receiverName: 'Bima',
      mainTitle: 'CINTA KITA',
      page1Photos: ['blob:old-photo-1', 'blob:old-photo-2'],
      musicFile: 'data:audio/mpeg;base64,AAAA',
      musicTrigger: 'after-pin',
      extraNote: 'Tetap sama',
    },
    musicSettings: {
      loop: true,
      trigger: 'after-pin',
    },
  };
}

function sampleAssets() {
  return [
    {
      fieldKey: 'page1Photos',
      index: 1,
      fileName: 'page1Photos-02.webp',
      data: buffer('image-two'),
      mimeType: 'image/webp',
      type: 'image',
    },
    {
      fieldKey: 'page1Photos',
      index: 0,
      fileName: 'page1Photos-01.webp',
      data: buffer('image-one'),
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
  ];
}

test('create dan read .weblove menjaga data teks, foto, dan musik', async () => {
  const blob = await createPackage(sampleProjectData(), sampleAssets(), manifest);
  const pkg = await readPackage(await blob.arrayBuffer());

  assert.equal(pkg.valid, true, pkg.errors.join(', '));
  assert.equal(pkg.project.contentData.senderName, 'Alya');
  assert.equal(pkg.project.contentData.receiverName, 'Bima');
  assert.equal(pkg.project.contentData.mainTitle, 'CINTA KITA');
  assert.equal(pkg.project.contentData.extraNote, 'Tetap sama');
  assert.equal(pkg.project.interactiveSettings.musicTrigger, 'after-pin');
  assert.equal(pkg.project.musicSettings.trigger, 'after-pin');

  const imageRef = pkg.project.mediaReferences.images.find(ref => ref.fieldKey === 'page1Photos');
  assert.deepEqual(imageRef.paths, [
    'assets/images/page1Photos-01.webp',
    'assets/images/page1Photos-02.webp',
  ]);

  const photos = pkg.assets.filter(asset => asset.type === 'image');
  assert.deepEqual(photos.map(asset => [asset.fieldKey, asset.index, asset.fileName]), [
    ['page1Photos', 0, 'page1Photos-01.webp'],
    ['page1Photos', 1, 'page1Photos-02.webp'],
  ]);

  const music = pkg.assets.find(asset => asset.type === 'audio');
  assert.equal(music.fieldKey, 'musicFile');
  assert.equal(music.path, 'assets/audio/musicFile-01.mp3');
  assert.equal(music.size, buffer('music').byteLength);
});

test('project.json tidak menyimpan Blob URL atau media base64', async () => {
  const blob = await createPackage(sampleProjectData(), sampleAssets(), manifest);
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const projectJson = await zip.file('project.json').async('string');

  assert.equal(projectJson.includes('blob:'), false);
  assert.equal(projectJson.includes('data:audio'), false);
  assert.equal(projectJson.includes('data:image'), false);
});

test('package rusak ditolak saat asset referensi hilang', async () => {
  const blob = await createPackage(sampleProjectData(), sampleAssets(), manifest);
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  zip.remove('assets/images/page1Photos-02.webp');
  const broken = await zip.generateAsync({ type: 'arraybuffer' });

  const pkg = await readPackage(broken);
  assert.equal(pkg.valid, false);
  assert.match(pkg.errors.join(' '), /Asset yang direferensikan tidak ditemukan/);
});
