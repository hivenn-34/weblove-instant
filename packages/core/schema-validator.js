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
        const required = field.count || 1;
        const available = (byField[field.key] || []).filter(a => a.type === 'image' && a.data);
        if (available.length < required) {
          errors.push({
            field: field.key,
            message: `${field.label}: ${available.length} dari ${required} foto tersedia di penyimpanan`,
          });
        }
      }

      if (field.type === 'audio') {
        const available = (byField[field.key] || []).filter(a => a.type === 'audio' && a.data);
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
