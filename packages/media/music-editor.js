// ============================================
// LoveKu — Music Editor (packages/media)
// ============================================
// Web Audio API waveform, trim selection, play/preview.
// FFmpeg processing deferred to Studio (not in browser).

import { eventBus, Events } from '@core/event-bus.js';

class MusicEditor {
  constructor() {
    this.audioContext = null;
    this.audioBuffer = null;
    this.sourceNode = null;
    this.isPlaying = false;
    this.canvas = null;
    this.ctx = null;
    this.settings = {
      startTime: 0,
      endTime: 0, // 0 = full duration
      fadeIn: 0,
      fadeOut: 2,
      loop: true,
      trigger: 'after-intro',
    };
  }

  /**
   * Initialize audio context (call on user gesture).
   */
  init() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  /**
   * Load an audio file and decode it.
   * @param {File|Blob} file
   * @returns {{ duration, sampleRate, channels }}
   */
  async loadFile(file) {
    this.init();
    this.stop();

    const arrayBuffer = await file.arrayBuffer();
    this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

    // Reset settings for new file
    this.settings.startTime = 0;
    this.settings.endTime = this.audioBuffer.duration;

    eventBus.emit(Events.MUSIC_LOADED, {
      duration: this.audioBuffer.duration,
      sampleRate: this.audioBuffer.sampleRate,
      channels: this.audioBuffer.numberOfChannels,
    });

    return {
      duration: this.audioBuffer.duration,
      sampleRate: this.audioBuffer.sampleRate,
      channels: this.audioBuffer.numberOfChannels,
    };
  }

  /**
   * Draw waveform on a canvas element.
   * @param {HTMLCanvasElement} canvas
   * @param {object} [opts] - { color, bgColor, trimColor }
   */
  drawWaveform(canvas, opts = {}) {
    if (!this.audioBuffer) return;

    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    this.ctx = ctx;

    const width = canvas.width = canvas.offsetWidth * (window.devicePixelRatio || 1);
    const height = canvas.height = canvas.offsetHeight * (window.devicePixelRatio || 1);

    const data = this.audioBuffer.getChannelData(0); // Mono or left channel
    const step = Math.ceil(data.length / width);

    const bgColor = opts.bgColor || '#f5f5f5';
    const waveColor = opts.color || '#e8836b';
    const trimColor = opts.trimColor || 'rgba(232, 131, 107, 0.15)';

    // Clear
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    // Draw trim region
    const duration = this.audioBuffer.duration;
    const startPx = (this.settings.startTime / duration) * width;
    const endPx = ((this.settings.endTime || duration) / duration) * width;
    ctx.fillStyle = trimColor;
    ctx.fillRect(startPx, 0, endPx - startPx, height);

    // Draw waveform
    ctx.fillStyle = waveColor;
    const centerY = height / 2;

    for (let i = 0; i < width; i++) {
      let min = 1.0, max = -1.0;
      for (let j = 0; j < step; j++) {
        const idx = (i * step) + j;
        if (idx < data.length) {
          const datum = data[idx];
          if (datum < min) min = datum;
          if (datum > max) max = datum;
        }
      }
      const barHeight = Math.max(1, ((max - min) / 2) * height);
      ctx.fillRect(i, centerY - barHeight / 2, 1, barHeight);
    }

    // Draw trim markers
    ctx.strokeStyle = '#d4705a';
    ctx.lineWidth = 2;

    // Start marker
    ctx.beginPath();
    ctx.moveTo(startPx, 0);
    ctx.lineTo(startPx, height);
    ctx.stroke();

    // End marker
    ctx.beginPath();
    ctx.moveTo(endPx, 0);
    ctx.lineTo(endPx, height);
    ctx.stroke();
  }

  /**
   * Play the audio (trimmed region).
   */
  play() {
    if (!this.audioBuffer || !this.audioContext) return;
    this.stop();

    this.sourceNode = this.audioContext.createBufferSource();
    this.sourceNode.buffer = this.audioBuffer;

    // Gain node for fade
    const gainNode = this.audioContext.createGain();
    this.sourceNode.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    const start = this.settings.startTime || 0;
    const end = this.settings.endTime || this.audioBuffer.duration;
    const duration = end - start;

    // Fade in
    if (this.settings.fadeIn > 0) {
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(1, this.audioContext.currentTime + this.settings.fadeIn);
    }

    // Fade out
    if (this.settings.fadeOut > 0) {
      gainNode.gain.setValueAtTime(1, this.audioContext.currentTime + duration - this.settings.fadeOut);
      gainNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + duration);
    }

    this.sourceNode.start(0, start, duration);
    this.isPlaying = true;

    this.sourceNode.onended = () => {
      this.isPlaying = false;
    };
  }

  /**
   * Stop playback.
   */
  stop() {
    if (this.sourceNode) {
      try { this.sourceNode.stop(); } catch (e) {}
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    this.isPlaying = false;
  }

  /**
   * Toggle play/stop.
   */
  toggle() {
    if (this.isPlaying) this.stop();
    else this.play();
    return this.isPlaying;
  }

  /**
   * Set trim start/end times.
   */
  setTrim(startTime, endTime) {
    this.settings.startTime = Math.max(0, startTime);
    this.settings.endTime = Math.min(endTime, this.audioBuffer?.duration || endTime);
    if (this.canvas) this.drawWaveform(this.canvas);
    eventBus.emit(Events.MUSIC_TRIMMED, { ...this.settings });
  }

  /**
   * Set fade durations.
   */
  setFade(fadeIn, fadeOut) {
    this.settings.fadeIn = Math.max(0, fadeIn);
    this.settings.fadeOut = Math.max(0, fadeOut);
  }

  /**
   * Get current settings for export.
   */
  getSettings() {
    return { ...this.settings };
  }

  /**
   * Set settings (restore from saved data).
   */
  setSettings(settings) {
    Object.assign(this.settings, settings);
  }

  /**
   * Get audio duration.
   */
  getDuration() {
    return this.audioBuffer?.duration || 0;
  }

  /**
   * Format seconds to MM:SS.
   */
  static formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  /**
   * Destroy and cleanup.
   */
  destroy() {
    this.stop();
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
    }
    this.audioBuffer = null;
    this.audioContext = null;
    this.canvas = null;
    this.ctx = null;
  }
}

export const musicEditor = new MusicEditor();
