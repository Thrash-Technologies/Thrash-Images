/**
 * Core utility functions for Thrash Image Tools
 */
const Core = {
  /**
   * Format byte sizes into human-readable strings
   */
  formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  },

  /**
   * Get file extension from MIME type or filename
   */
  getExtension(mimeOrFilename) {
    if (mimeOrFilename.includes('/')) {
      switch (mimeOrFilename) {
        case 'image/png': return 'png';
        case 'image/jpeg': return 'jpg';
        case 'image/webp': return 'webp';
        case 'image/bmp': return 'bmp';
        case 'image/x-icon': case 'image/vnd.microsoft.icon': return 'ico';
        default: return 'img';
      }
    }
    return mimeOrFilename.split('.').pop().toLowerCase();
  },

  /**
   * Change or append extension to a filename
   */
  renameWithExtension(originalName, targetMime) {
    const ext = this.getExtension(targetMime);
    const lastDot = originalName.lastIndexOf('.');
    const baseName = lastDot !== -1 ? originalName.substring(0, lastDot) : originalName;
    return `${baseName}.${ext}`;
  },

  /**
   * Encode a canvas and describe the result. The name follows the format the
   * browser actually produced: it falls back to PNG for types it cannot encode
   * (BMP, for example), so the requested type is not always the real one.
   */
  async encodeCanvas(canvas, format, quality, sourceName) {
    const mime = format === 'image/jpg' ? 'image/jpeg' : format;
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error(`Could not create a ${canvas.width} × ${canvas.height} px image. It may be too large for this browser.`));
      }, mime, quality);
    });
    return {
      blob,
      name: this.renameWithExtension(sourceName, blob.type || 'image/png'),
      width: canvas.width,
      height: canvas.height,
      size: blob.size,
      url: URL.createObjectURL(blob)
    };
  },

  /**
   * Load an image file into an HTMLImageElement.
   * The returned object URL stays valid until explicitly revoked via revokeObjectUrl(url).
   */
  loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        resolve({ img, url });
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(new Error(`Failed to load image: ${file.name}`));
      };
      img.src = url;
    });
  },

  /**
   * Revoke an object URL created by loadImage when it is no longer needed.
   */
  revokeObjectUrl(url) {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  },

  /**
   * Trigger a browser file download from a Blob or Object URL
   */
  downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  /**
   * Check if file MIME type is supported
   */
  isValidImageType(file) {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/bmp'];
    return validTypes.includes(file.type) || /\.(png|jpe?g|webp|bmp)$/i.test(file.name);
  }
};
