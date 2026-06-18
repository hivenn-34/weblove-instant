// ============================================
// LoveKu - Package Format (.weblove)
// ============================================
// Creates and reads .weblove packages (ZIP with custom extension).
// Buyer exports this from Editor -> Owner imports into Studio.

import JSZip from 'jszip';

const PACKAGE_VERSION = '1.0.0';
const SUPPORTED_PACKAGE_MAJOR = PACKAGE_VERSION.split('.')[0];

const INTERACTIVE_FIELD_KEYS = new Set([
  'pin',
  'pinMaxAttempts',
  'pinHint',
  'pinWrongMessages',
  'countdownEnabled',
  'specialDate',
  'whatsappNumber',
  'whatsappMessage',
  'musicTrigger',
  'skipIntro',
  'activityChoices',
]);

/**
 * Create a .weblove package from project data and assets.
 * @param {object} projectData - Form data and metadata
 * @param {Array} assets - Array of { fieldKey, index, fileName, data, mimeType, type }
 * @param {object} manifest - Template manifest (without HTML source)
 * @returns {Blob} .weblove file (ZIP blob)
 */
export async function createPackage(projectData, assets = [], manifest) {
  const zip = new JSZip();
  const formData = projectData?.formData && typeof projectData.formData === 'object'
    ? projectData.formData
    : {};
  const schema = manifest?.schema || null;
  const normalizedAssets = normalizeAssets(assets);

  const project = {
    packageVersion: PACKAGE_VERSION,
    orderId: projectData?.orderId || '',
    templateId: projectData?.templateId,
    templateVersion: manifest?.version || projectData?.templateVersion || '1.0.0',
    createdAt: new Date().toISOString(),
    customerData: {
      senderName: getDataValue(projectData, formData, 'senderName') || '',
      receiverName: getDataValue(projectData, formData, 'receiverName') || '',
    },
    contentData: {},
    interactiveSettings: {},
    musicSettings: sanitizeJsonValue(projectData?.musicSettings || formData.musicSettings || {}),
    mediaReferences: {
      images: [],
      audio: [],
    },
  };

  if (schema?.fields) {
    for (const field of schema.fields) {
      const value = getDataValue(projectData, formData, field.key);

      if (field.type === 'image_array') {
        const refs = normalizedAssets
          .filter(asset => asset.fieldKey === field.key && asset.type === 'image')
          .sort(compareAssetIndex)
          .map(asset => ({
            index: asset.index,
            path: asset.path,
            fileName: asset.fileName,
            mimeType: asset.mimeType,
            size: asset.size || asset.data?.byteLength || 0,
          }));

        if (refs.length > 0) {
          const paths = [];
          for (const ref of refs) paths[ref.index] = ref.path;
          project.mediaReferences.images.push({
            fieldKey: field.key,
            paths,
            entries: refs,
          });
        }
        continue;
      }

      if (field.type === 'audio') {
        const audioAsset = normalizedAssets
          .filter(asset => asset.fieldKey === field.key && asset.type === 'audio')
          .sort(compareAssetIndex)[0];

        if (audioAsset) {
          project.mediaReferences.audio.push({
            fieldKey: field.key,
            path: audioAsset.path,
            fileName: audioAsset.fileName,
            mimeType: audioAsset.mimeType,
            size: audioAsset.size || audioAsset.data?.byteLength || 0,
          });
        }
        continue;
      }

      if (value === undefined) continue;

      const cleanValue = sanitizeJsonValue(value);
      if (cleanValue === undefined) continue;

      if (INTERACTIVE_FIELD_KEYS.has(field.key)) {
        project.interactiveSettings[field.key] = cleanValue;
      } else {
        project.contentData[field.key] = cleanValue;
      }
    }
  }

  // Preserve extra non-schema text/settings keys without allowing media payloads.
  const schemaKeys = new Set(schema?.fields?.map(field => field.key) || []);
  for (const [key, value] of Object.entries(formData)) {
    if (key.startsWith('__') || key === 'musicSettings' || schemaKeys.has(key)) continue;
    const cleanValue = sanitizeJsonValue(value);
    if (cleanValue !== undefined) project.contentData[key] = cleanValue;
  }

  if (hasEmbeddedMediaReference(project)) {
    throw new Error('project.json tidak boleh berisi Blob URL atau media base64.');
  }

  const projectJson = JSON.stringify(project, null, 2);
  zip.file('project.json', projectJson);

  if (manifest) {
    const safeManifest = { ...manifest };
    delete safeManifest._htmlSource;
    zip.file('manifest.json', JSON.stringify(sanitizeJsonValue(safeManifest), null, 2));
  }

  for (const asset of normalizedAssets) {
    if (!asset.data) continue;
    zip.file(asset.path, asset.data);
  }

  const checksum = await computeChecksum(projectJson);
  zip.file('checksum.sha256', checksum);

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

/**
 * Read and validate a .weblove package.
 * @param {File|Blob|ArrayBuffer|Uint8Array} file
 * @returns {object} { project, manifest, assets[], warnings[], errors[], valid }
 */
export async function readPackage(file) {
  const warnings = [];
  const errors = [];

  let zip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch (e) {
    return {
      valid: false,
      errors: ['File tidak dapat dibaca. Mungkin rusak atau bukan file .weblove yang valid.'],
      warnings,
    };
  }

  const projectFile = zip.file('project.json');
  if (!projectFile) {
    return { valid: false, errors: ['File project.json tidak ditemukan dalam package.'], warnings };
  }

  let projectText = '';
  let project;
  try {
    projectText = await projectFile.async('string');
    project = JSON.parse(projectText);
  } catch (e) {
    return { valid: false, errors: ['File project.json rusak atau tidak valid.'], warnings };
  }

  const checksumFile = zip.file('checksum.sha256');
  if (checksumFile) {
    const storedChecksum = (await checksumFile.async('string')).trim();
    const computedChecksum = await computeChecksum(projectText);
    if (storedChecksum !== computedChecksum) {
      errors.push('Checksum tidak cocok. Package mungkin rusak atau telah dimodifikasi.');
    }
  } else {
    warnings.push('Checksum tidak ditemukan. Integritas data tidak dapat diverifikasi.');
  }

  validateProjectShape(project, zip, errors);

  let manifest = null;
  const manifestFile = zip.file('manifest.json');
  if (manifestFile) {
    try {
      manifest = JSON.parse(await manifestFile.async('string'));
    } catch (e) {
      warnings.push('manifest.json rusak, menggunakan manifest dari template lokal.');
    }
  }

  const mediaRefByPath = buildMediaReferenceMap(project);
  const assets = [];

  for (const path of Object.keys(mediaRefByPath).sort()) {
    const entry = zip.file(path);
    if (!entry) continue;

    const ref = mediaRefByPath[path];
    try {
      const data = await entry.async('arraybuffer');
      assets.push({
        path,
        fileName: path.split('/').pop(),
        fieldKey: ref.fieldKey,
        index: ref.index,
        type: ref.type,
        mimeType: ref.mimeType || guessMime(path),
        data,
        size: data.byteLength,
      });
    } catch (e) {
      errors.push(`Gagal membaca asset: ${path}`);
    }
  }

  return {
    valid: errors.length === 0,
    project,
    manifest,
    assets: assets.sort(compareAssetIndexThenPath),
    errors,
    warnings,
  };
}

/**
 * Generate a package filename.
 */
export function getPackageFileName(orderId, templateId) {
  const id = orderId || 'draft';
  const tpl = templateId || 'unknown';
  return `${id}-${tpl}.weblove`;
}

/**
 * Compare package templateVersion against a local template version.
 * Returns { compatible: true } | { compatible: false, error } | { compatible: true, warning }
 */
export function compareTemplateVersions(pkgVersion, localVersion) {
  if (!pkgVersion || !localVersion) return { compatible: true };
  if (pkgVersion === localVersion) return { compatible: true };
  const pkgMajor = pkgVersion.split('.')[0];
  const localMajor = localVersion.split('.')[0];
  if (pkgMajor !== localMajor) {
    return {
      compatible: false,
      error: `Versi template dalam package (${pkgVersion}) tidak kompatibel dengan versi lokal (${localVersion}).`,
    };
  }
  return {
    compatible: true,
    warning: `Versi template dalam package (${pkgVersion}) berbeda dari versi lokal (${localVersion}). Fitur baru mungkin tidak tersedia.`,
  };
}

/**
 * Download a blob as a file.
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getDataValue(projectData, formData, key) {
  if (Object.prototype.hasOwnProperty.call(formData, key)) return formData[key];
  return projectData?.[key];
}

function normalizeAssets(assets) {
  return (assets || [])
    .filter(asset => asset && asset.fieldKey && asset.data)
    .map(asset => {
      const index = Number.isFinite(Number(asset.index)) ? Number(asset.index) : 0;
      const mimeType = asset.mimeType || guessMime(asset.fileName || '');
      const type = normalizeAssetType(asset.type, mimeType);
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
    .filter(asset => asset.type === 'image' || asset.type === 'audio');
}

function normalizeAssetType(type, mimeType) {
  if (type === 'audio' || mimeType?.startsWith('audio/')) return 'audio';
  if (type === 'image' || mimeType?.startsWith('image/')) return 'image';
  return 'other';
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

function sanitizeJsonValue(value) {
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol') return undefined;
  if (typeof value === 'string') {
    return isEmbeddedMediaString(value) ? undefined : value;
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeJsonValue).filter(item => item !== undefined);
  }
  if (value && typeof value === 'object') {
    if (value instanceof Blob) return undefined;
    const result = {};
    for (const [key, childValue] of Object.entries(value)) {
      const cleanValue = sanitizeJsonValue(childValue);
      if (cleanValue !== undefined) result[key] = cleanValue;
    }
    return result;
  }
  return value;
}

function hasEmbeddedMediaReference(value) {
  if (typeof value === 'string') return isEmbeddedMediaString(value);
  if (Array.isArray(value)) return value.some(hasEmbeddedMediaReference);
  if (value && typeof value === 'object') return Object.values(value).some(hasEmbeddedMediaReference);
  return false;
}

function isEmbeddedMediaString(value) {
  const trimmed = value.trim().toLowerCase();
  return trimmed.startsWith('blob:')
    || /^data:(image|audio|video|application)\//.test(trimmed);
}

function validateProjectShape(project, zip, errors) {
  if (!project || typeof project !== 'object') {
    errors.push('project.json tidak berisi object yang valid.');
    return;
  }
  if (!project.templateId) errors.push('templateId tidak ditemukan.');

  // Package version compatibility check
  if (!project.packageVersion) {
    errors.push('packageVersion tidak ditemukan.');
  } else {
    const pkgMajor = String(project.packageVersion).split('.')[0];
    if (pkgMajor !== SUPPORTED_PACKAGE_MAJOR) {
      errors.push(
        `Versi package (${project.packageVersion}) tidak kompatibel. Versi yang didukung: ${PACKAGE_VERSION}.`
      );
    }
  }

  if (!project.contentData || typeof project.contentData !== 'object') {
    errors.push('contentData tidak ditemukan atau tidak valid.');
  }
  if (!project.mediaReferences || typeof project.mediaReferences !== 'object') {
    errors.push('mediaReferences tidak ditemukan atau tidak valid.');
  } else {
    // fieldKey wajib pada semua referensi media
    for (const ref of (project.mediaReferences.images || [])) {
      if (!ref.fieldKey || typeof ref.fieldKey !== 'string' || !ref.fieldKey.trim()) {
        errors.push('Referensi foto dalam mediaReferences tidak mempunyai fieldKey yang valid.');
      }
    }
    for (const ref of (project.mediaReferences.audio || [])) {
      if (!ref.fieldKey || typeof ref.fieldKey !== 'string' || !ref.fieldKey.trim()) {
        errors.push('Referensi audio dalam mediaReferences tidak mempunyai fieldKey yang valid.');
      }
    }
  }

  if (hasEmbeddedMediaReference(project)) {
    errors.push('project.json berisi Blob URL atau media base64, package ditolak.');
  }

  const refMap = buildMediaReferenceMap(project, errors);
  for (const path of Object.keys(refMap)) {
    if (!zip.file(path)) errors.push(`Asset yang direferensikan tidak ditemukan: ${path}`);
  }
}

function buildMediaReferenceMap(project, errors = []) {
  const map = {};
  const seenCombo = new Set(); // tracks fieldKey:index to detect duplicates

  const imageRefs = Array.isArray(project?.mediaReferences?.images)
    ? project.mediaReferences.images
    : [];
  const audioRefs = Array.isArray(project?.mediaReferences?.audio)
    ? project.mediaReferences.audio
    : [];

  for (const ref of imageRefs) {
    const entries = Array.isArray(ref.entries)
      ? ref.entries
      : (Array.isArray(ref.paths) ? ref.paths.map((path, idx) => ({ path, index: idx })) : []);

    for (const entry of entries) {
      if (!entry?.path) continue;

      // Index validity
      const idx = Number(entry.index);
      if (!Number.isInteger(idx) || idx < 0) {
        errors.push(`Index tidak valid pada referensi foto "${ref.fieldKey}": ${entry.index}`);
        continue;
      }

      // Duplicate fieldKey+index
      const combo = `${ref.fieldKey}:${idx}`;
      if (seenCombo.has(combo)) {
        errors.push(`Duplicate fieldKey+index dalam mediaReferences: ${ref.fieldKey}[${idx}]`);
        continue;
      }
      seenCombo.add(combo);

      // Duplicate path
      if (map[entry.path]) {
        errors.push(`Duplicate path dalam mediaReferences: ${entry.path}`);
        continue;
      }

      if (!isSafePackagePath(entry.path, 'assets/images/')) {
        errors.push(`Path asset foto tidak aman: ${entry.path}`);
        continue;
      }
      map[entry.path] = {
        fieldKey: ref.fieldKey,
        index: idx,
        type: 'image',
        mimeType: entry.mimeType,
      };
    }
  }

  for (const ref of audioRefs) {
    if (!ref?.path) continue;
    if (!isSafePackagePath(ref.path, 'assets/audio/')) {
      errors.push(`Path asset audio tidak aman: ${ref.path}`);
      continue;
    }
    if (map[ref.path]) {
      errors.push(`Duplicate path dalam mediaReferences: ${ref.path}`);
      continue;
    }
    map[ref.path] = {
      fieldKey: ref.fieldKey,
      index: 0,
      type: 'audio',
      mimeType: ref.mimeType,
    };
  }

  return map;
}

function isSafePackagePath(path, prefix) {
  return typeof path === 'string'
    && path.startsWith(prefix)
    && !path.includes('..')
    && !path.includes('\\')
    && !path.startsWith('/')
    && !/^[a-z]+:/i.test(path);
}

function compareAssetIndex(a, b) {
  return (a.index || 0) - (b.index || 0);
}

function compareAssetIndexThenPath(a, b) {
  const fieldCompare = String(a.fieldKey || '').localeCompare(String(b.fieldKey || ''));
  if (fieldCompare !== 0) return fieldCompare;
  const indexCompare = (a.index || 0) - (b.index || 0);
  if (indexCompare !== 0) return indexCompare;
  return String(a.path || '').localeCompare(String(b.path || ''));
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

async function computeChecksum(text) {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hash));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
