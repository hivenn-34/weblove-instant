// ============================================
// WebLove Studio — Schema Validator
// ============================================

class SchemaValidator {
  /**
   * Validate data against a template schema
   * @param {object} data - User-provided data
   * @param {object} schema - Template schema
   * @returns {{ valid: boolean, errors: Array<{field: string, message: string}> }}
   */
  validate(data, schema) {
    const errors = [];

    if (!schema || !schema.fields) {
      return { valid: true, errors: [] };
    }

    schema.fields.forEach(field => {
      const value = data[field.key];

      // Required check
      if (field.required) {
        if (value === undefined || value === null || value === '') {
          errors.push({
            field: field.key,
            message: `${field.label} wajib diisi`
          });
          return;
        }

        if (Array.isArray(value) && value.length === 0) {
          errors.push({
            field: field.key,
            message: `${field.label} minimal harus ada 1 item`
          });
          return;
        }

        if (field.type === 'image_array' && Array.isArray(value)) {
          const filledCount = value.filter(item => typeof item === 'string' && item.trim() !== '').length;
          const requiredCount = field.count || 1;
          if (filledCount < requiredCount) {
            errors.push({
              field: field.key,
              message: `${field.label} wajib berisi ${requiredCount} foto`
            });
            return;
          }
        }

        if (field.type === 'repeater' && Array.isArray(value)) {
          const requiredCount = field.count || 1;
          const filledItems = value.filter(item => {
            if (!item || typeof item !== 'object') return false;
            const subFields = field.fields || [];
            return subFields.some(sf => {
              const sv = item[sf.key];
              return sv !== undefined && sv !== null && String(sv).trim() !== '';
            });
          });
          if (filledItems.length < requiredCount) {
            errors.push({
              field: field.key,
              message: `${field.label} wajib berisi ${requiredCount} momen`
            });
            return;
          }
        }

        if (field.type === 'text_array' && Array.isArray(value)) {
          const requiredCount = field.count;
          if (requiredCount) {
            const filledCount = value.filter(item => String(item || '').trim() !== '').length;
            if (filledCount < requiredCount) {
              errors.push({
                field: field.key,
                message: `${field.label} wajib diisi sebanyak ${requiredCount} item`
              });
              return;
            }
          }
        }
      }

      // Skip further validation if empty and not required
      if (value === undefined || value === null || value === '') return;

      // Type-specific validation
      switch (field.type) {
        case 'text':
          if (typeof value !== 'string') {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa teks`
            });
          }
          break;

        case 'textarea':
          if (typeof value !== 'string') {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa teks`
            });
          }
          break;

        case 'image_array':
          if (!Array.isArray(value)) {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa array foto`
            });
          } else if (field.count && value.length > field.count) {
            errors.push({
              field: field.key,
              message: `${field.label} maksimal ${field.count} foto`
            });
          }
          break;

        case 'text_array':
          if (!Array.isArray(value)) {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa array teks`
            });
          }
          break;

        case 'repeater':
          if (!Array.isArray(value)) {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa array`
            });
          } else if (field.count && value.length < field.count) {
            errors.push({
              field: field.key,
              message: `${field.label} wajib berisi ${field.count} item`
            });
          }
          break;

        case 'audio':
          // Audio can be URL string or blob reference
          if (typeof value !== 'string' && !(value instanceof Blob)) {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa file audio`
            });
          }
          break;

        case 'video':
          if (typeof value !== 'string' && !(value instanceof Blob)) {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa file video`
            });
          }
          break;

        case 'color':
          if (typeof value === 'string' && !/^#[0-9A-Fa-f]{6}$/.test(value)) {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa kode warna valid (#RRGGBB)`
            });
          }
          break;

        case 'date':
          if (typeof value === 'string' && isNaN(Date.parse(value))) {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa tanggal valid`
            });
          }
          break;

        case 'number':
          if (typeof value !== 'number' && isNaN(Number(value))) {
            errors.push({
              field: field.key,
              message: `${field.label} harus berupa angka`
            });
          }
          break;
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate that required fields have actual binary data in IndexedDB.
   * Blob URL strings in formData are NOT trusted — use this before export or generate.
   *
   * @param {object} data - formData (used for context only; not the source of truth here)
   * @param {object} schema - Template schema
   * @param {Array} assets - Raw asset objects from assetManager.getProjectAssets()
   * @returns {{ valid: boolean, errors: Array<{field: string, message: string}> }}
   */
  validateAssets(data, schema, assets) {
    const errors = [];
    if (!schema || !schema.fields) return { valid: true, errors: [] };

    const byField = {};
    for (const asset of (assets || [])) {
      if (!byField[asset.fieldKey]) byField[asset.fieldKey] = [];
      byField[asset.fieldKey].push(asset);
    }

    for (const field of schema.fields) {
      if (!field.required) continue;

      if (field.type === 'image_array') {
        const count = field.count || 1;
        const rawAssets = (byField[field.key] || []).filter(a => a.type === 'image');

        // Map index → first valid asset at that index (detect duplicates)
        const byIndex = new Map();
        for (const a of rawAssets) {
          const idx = Number(a.index ?? 0);

          // Reject invalid indices
          if (!Number.isInteger(idx) || idx < 0 || idx >= count) continue;

          // Zero-size binary check
          if (!a.data || (typeof a.data.byteLength === 'number' && a.data.byteLength === 0)) continue;

          // MIME check (only when explicitly set)
          if (a.mimeType && !a.mimeType.startsWith('image/')) continue;

          // Duplicate index: only the first asset at each slot counts
          if (!byIndex.has(idx)) byIndex.set(idx, a);
        }

        // Duplicate index detection: report if raw count at an index > 1
        const indexCounts = {};
        for (const a of rawAssets) {
          const idx = Number(a.index ?? 0);
          if (Number.isInteger(idx) && idx >= 0 && idx < count) {
            indexCounts[idx] = (indexCounts[idx] || 0) + 1;
          }
        }
        for (const [idx, cnt] of Object.entries(indexCounts)) {
          if (cnt > 1) {
            errors.push({
              field: field.key,
              message: `${field.label}: index ${idx} memiliki ${cnt} asset (harus tepat 1)`,
            });
          }
        }

        // Check each required slot 0..count-1
        const missingIndices = [];
        for (let i = 0; i < count; i++) {
          if (!byIndex.has(i)) missingIndices.push(i);
        }
        if (missingIndices.length > 0) {
          errors.push({
            field: field.key,
            message: `${field.label}: index yang hilang — [${missingIndices.join(', ')}] (dibutuhkan ${count} foto)`,
          });
        }
      }

      if (field.type === 'audio') {
        const available = (byField[field.key] || []).filter(a => {
          if (a.type !== 'audio') return false;
          if (!a.data || (typeof a.data.byteLength === 'number' && a.data.byteLength === 0)) return false;
          if (a.mimeType && !a.mimeType.startsWith('audio/')) return false;
          return true;
        });
        if (available.length === 0) {
          errors.push({
            field: field.key,
            message: `${field.label}: file audio tidak tersedia di penyimpanan`,
          });
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Fill missing fields with defaults from schema
   */
  fillDefaults(data, schema) {
    const result = { ...data };

    schema.fields.forEach(field => {
      if ((result[field.key] === undefined || result[field.key] === null) && field.default !== undefined) {
        result[field.key] = Array.isArray(field.default)
          ? [...field.default]
          : field.default;
      }
      // Repeater: ensure array with count empty objects
      if (field.type === 'repeater' && (result[field.key] === undefined || result[field.key] === null)) {
        const count = field.count || 1;
        result[field.key] = Array.from({ length: count }, () => ({}));
      }
    });

    return result;
  }

  /**
   * Clean data — remove keys not in schema
   */
  cleanData(data, schema) {
    const validKeys = new Set(schema.fields.map(f => f.key));
    const result = {};

    Object.keys(data).forEach(key => {
      if (validKeys.has(key)) {
        result[key] = data[key];
      }
    });

    return result;
  }
}

// Singleton
export const schemaValidator = new SchemaValidator();
