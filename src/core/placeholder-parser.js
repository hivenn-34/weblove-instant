// ============================================
// WebLove Studio — Placeholder Parser
// ============================================
// Replaces {{placeholder}} tokens in HTML/CSS/JS
// with actual user data.

class PlaceholderParser {
  constructor() {
    // Regex patterns
    this.simplePattern = /\{\{(\w+)\}\}/g;
    this.assetPattern = /\{\{asset:(\w+)\}\}/g;
    this.musicPattern = /\{\{music:(\w+)\}\}/g;
    this.eachPattern = /\{\{#each\s+(\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g;
    this.ifPattern = /\{\{#if\s+(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g;
  }

  /**
   * Parse all placeholders in content with given data
   * @param {string} content - HTML/CSS/JS content
   * @param {object} data - Key-value data to inject
   * @param {object} assets - Asset file mappings {key: blobUrl/path}
   * @returns {string} Processed content
   */
  parse(content, data = {}, assets = {}) {
    let result = content;

    // 1. Process conditionals first
    result = this._processConditionals(result, data);

    // 2. Process loops
    result = this._processLoops(result, data, assets);

    // 3. Process asset references
    result = this._processAssets(result, assets);

    // 4. Process music references
    result = this._processMusic(result, assets);

    // 5. Process simple replacements last
    result = this._processSimple(result, data);

    return result;
  }

  /**
   * Process simple {{key}} replacements
   */
  _processSimple(content, data) {
    return content.replace(this.simplePattern, (match, key) => {
      const value = data[key];
      if (value === undefined || value === null) return '';

      // Handle arrays (convert to JSON string for script injection)
      if (Array.isArray(value)) {
        return JSON.stringify(value);
      }

      return this._escapeHtml(String(value));
    });
  }

  /**
   * Process {{#each items}} ... {{/each}} loops
   */
  _processLoops(content, data, assets) {
    return content.replace(this.eachPattern, (match, key, template) => {
      const items = data[key];
      if (!Array.isArray(items) || items.length === 0) return '';

      return items.map((item, index) => {
        let itemContent = template;
        if (typeof item === 'object') {
          Object.keys(item).forEach(k => {
            itemContent = itemContent.replace(
              new RegExp(`\\{\\{${k}\\}\\}`, 'g'),
              this._escapeHtml(String(item[k]))
            );
          });
        } else {
          itemContent = itemContent.replace(/\{\{this\}\}/g, this._escapeHtml(String(item)));
        }
        itemContent = itemContent.replace(/\{\{@index\}\}/g, String(index));
        return itemContent;
      }).join('');
    });
  }

  /**
   * Process {{#if key}} ... {{/if}} conditionals
   */
  _processConditionals(content, data) {
    return content.replace(this.ifPattern, (match, key, template) => {
      const value = data[key];
      const isTruthy = value && (
        (Array.isArray(value) && value.length > 0) ||
        (!Array.isArray(value) && value !== '' && value !== false && value !== 0)
      );
      return isTruthy ? template : '';
    });
  }

  /**
   * Process {{asset:key}} references
   */
  _processAssets(content, assets) {
    return content.replace(this.assetPattern, (match, key) => {
      return assets[key] || '';
    });
  }

  /**
   * Process {{music:key}} references
   */
  _processMusic(content, assets) {
    return content.replace(this.musicPattern, (match, key) => {
      return assets[`music_${key}`] || assets[key] || '';
    });
  }

  /**
   * Escape HTML special characters
   */
  _escapeHtml(str) {
    const escapeMap = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;'
    };
    return str.replace(/[&<>"']/g, c => escapeMap[c]);
  }

  /**
   * Extract all placeholder keys from content
   */
  extractPlaceholders(content) {
    const placeholders = new Set();
    let match;

    const pattern = /\{\{(\w+)\}\}/g;
    while ((match = pattern.exec(content)) !== null) {
      placeholders.add(match[1]);
    }

    return Array.from(placeholders);
  }

  /**
   * Validate that all required placeholders have data
   */
  validateData(content, data, schema) {
    const required = schema.fields
      .filter(f => f.required)
      .map(f => f.key);

    const missing = required.filter(key => {
      const val = data[key];
      return val === undefined || val === null || val === '' ||
        (Array.isArray(val) && val.length === 0);
    });

    return {
      valid: missing.length === 0,
      missing
    };
  }
}

// Singleton
export const placeholderParser = new PlaceholderParser();
