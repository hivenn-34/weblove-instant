// ============================================
// LoveKu - Final Website ZIP Builder
// ============================================
// Pure ZIP assembly used by Studio and tests. Template source stays read-only.

import JSZip from 'jszip';
import { buildFinalConfig, hasEmbeddedMediaReferences, injectConfig } from './config-injector.js';

const ZIP_COMPRESSION = {
  type: 'blob',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 },
};

export async function createFinalWebsiteZip({
  templateHtml,
  template,
  templateId,
  formData = {},
  projectId = '',
  assets = [],
  templateFiles = [],
  generatedAt = new Date().toISOString(),
}) {
  if (!templateHtml) throw new Error('Template HTML tidak ditemukan');
  if (!templateId) throw new Error('templateId tidak ditemukan');

  const zip = new JSZip();
  const normalizedAssets = normalizeAssetsForWebsite(assets);
  const assetMapping = {};

  for (const asset of normalizedAssets) {
    zip.file(asset.path, asset.data);

    if (asset.type === 'image') {
      if (!assetMapping[asset.fieldKey]) assetMapping[asset.fieldKey] = [];
      while (assetMapping[asset.fieldKey].length <= asset.index) {
        assetMapping[asset.fieldKey].push('');
      }
      assetMapping[asset.fieldKey][asset.index] = asset.path;
    } else if (asset.type === 'audio') {
      assetMapping[asset.fieldKey] = asset.path;
    }
  }

  for (const file of templateFiles) {
    const path = normalizeTemplateAssetPath(file.path, templateId);
    if (!path || shouldSkipTemplateAsset(path)) continue;
    zip.file(path, file.data);
  }

  const finalConfig = buildFinalConfig(formData, assetMapping);
  if (hasEmbeddedMediaReferences(finalConfig)) {
    throw new Error('Final config masih berisi Blob URL atau media base64.');
  }

  const title = `LoveKu - ${formData.mainTitle || formData.receiverName || 'Website'}`;
  const finalHtml = injectConfig(templateHtml, finalConfig, { title });
  if (containsForbiddenMediaPayload(finalHtml)) {
    throw new Error('HTML final masih berisi Blob URL atau media base64 besar.');
  }

  zip.file('index.html', finalHtml);
  zip.file('_metadata.json', JSON.stringify({
    generatedBy: 'LoveKu Studio',
    generatedAt,
    templateId,
    templateVersion: template?.version || '1.0.0',
    projectId,
    assets: normalizedAssets.map(asset => ({
      fieldKey: asset.fieldKey,
      index: asset.index,
      type: asset.type,
      path: asset.path,
    })),
  }, null, 2));

  const zipBlob = await zip.generateAsync(ZIP_COMPRESSION);
  return {
    zipBlob,
    projectId,
    html: finalHtml,
    assetMapping,
    files: Object.keys(zip.files).sort(),
  };
}

export function normalizeAssetsForWebsite(assets = []) {
  return (assets || [])
    .filter(asset => asset && asset.fieldKey && asset.data)
    .map(asset => {
      const index = Number.isFinite(Number(asset.index)) ? Number(asset.index) : 0;
      const mimeType = asset.mimeType || guessMime(asset.fileName || '');
      const type = asset.type || (mimeType.startsWith('audio/') ? 'audio' : 'image');
      const fileName = sanitizeFileName(asset.fileName || `${asset.fieldKey}-${String(index + 1).padStart(2, '0')}`);
      const folder = type === 'audio' ? 'assets/audio' : 'assets/images';
      return {
        ...asset,
        index,
        type,
        mimeType,
        fileName,
        path: `${folder}/${fileName}`,
      };
    })
    .filter(asset => asset.type === 'image' || asset.type === 'audio')
    .sort(compareAssetIndexThenPath);
}

function normalizeTemplateAssetPath(path, templateId) {
  if (!path || typeof path !== 'string') return '';
  const normalized = path.replace(/\\/g, '/').replace(/^\/+/, '');
  const templatePrefix = `templates/${templateId}/`;
  const aliasPrefix = `@templates/${templateId}/`;

  let relative = normalized;
  if (relative.startsWith(templatePrefix)) relative = relative.slice(templatePrefix.length);
  if (relative.startsWith(aliasPrefix)) relative = relative.slice(aliasPrefix.length);

  if (!relative || relative.includes('..') || /^[a-z]+:/i.test(relative)) return '';
  return relative;
}

function shouldSkipTemplateAsset(path) {
  const lower = path.toLowerCase();
  return lower === 'index.html'
    || lower === 'manifest.json'
    || lower === 'schema.json';
}

function containsForbiddenMediaPayload(html) {
  return /blob:/i.test(html)
    || /data:(audio|video|application)\//i.test(html)
    || /data:image\/(png|jpe?g|webp|gif);base64,/i.test(html);
}

function sanitizeFileName(fileName) {
  const safe = String(fileName)
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-');
  return safe || `asset-${Date.now()}`;
}

function compareAssetIndexThenPath(a, b) {
  const fieldCompare = String(a.fieldKey || '').localeCompare(String(b.fieldKey || ''));
  if (fieldCompare !== 0) return fieldCompare;
  const indexCompare = (a.index || 0) - (b.index || 0);
  if (indexCompare !== 0) return indexCompare;
  return String(a.fileName || '').localeCompare(String(b.fileName || ''));
}

function guessMime(fileName) {
  const ext = String(fileName).split('.').pop().toLowerCase();
  const mimeMap = {
    webp: 'image/webp',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    m4a: 'audio/mp4',
  };
  return mimeMap[ext] || 'application/octet-stream';
}
