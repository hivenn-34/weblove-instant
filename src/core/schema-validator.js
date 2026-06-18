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
