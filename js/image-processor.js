/**
 * Core Canvas Image Processor for conversions, resizing, and rotations
 */
const ImageProcessor = {
  /**
   * Convert an image to specified format and quality
   */
  async convert(file, options = {}) {
    const {
      format = 'image/jpeg',
      quality = 0.9,
      bgColor = '#ffffff'
    } = options;

    const { img, url: sourceUrl } = await Core.loadImage(file);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');

    // Handle background color for JPEG (which doesn't support transparency)
    if (format === 'image/jpeg') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(img, 0, 0);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to create image blob'));
      }, format, quality);
    });
    Core.revokeObjectUrl(sourceUrl);

    const targetName = Core.renameWithExtension(file.name, format);
    return {
      blob,
      name: targetName,
      width: canvas.width,
      height: canvas.height,
      size: blob.size,
      url: URL.createObjectURL(blob)
    };
  },

  /**
   * Resize an image based on dimensions or scale percentage
   */
  async resize(file, options = {}) {
    const {
      mode = 'dimensions',
      targetWidth,
      targetHeight,
      scale = 50,
      maintainAspect = true,
      format = 'keep',
      quality = 0.9
    } = options;

    const { img, url: sourceUrl } = await Core.loadImage(file);
    const origW = img.naturalWidth;
    const origH = img.naturalHeight;

    let finalW = origW;
    let finalH = origH;

    if (mode === 'percentage') {
      const ratio = scale / 100;
      finalW = Math.max(1, Math.round(origW * ratio));
      finalH = Math.max(1, Math.round(origH * ratio));
    } else {
      let reqW = parseInt(targetWidth, 10);
      let reqH = parseInt(targetHeight, 10);

      if (!reqW && !reqH) {
        finalW = origW;
        finalH = origH;
      } else if (reqW && !reqH) {
        finalW = reqW;
        finalH = maintainAspect ? Math.round(origH * (reqW / origW)) : origH;
      } else if (!reqW && reqH) {
        finalH = reqH;
        finalW = maintainAspect ? Math.round(origW * (reqH / origH)) : origW;
      } else {
        if (maintainAspect) {
          // Fit into box or scale according to aspect ratio
          const scaleRatio = Math.min(reqW / origW, reqH / origH);
          finalW = Math.round(origW * scaleRatio);
          finalH = Math.round(origH * scaleRatio);
        } else {
          finalW = reqW;
          finalH = reqH;
        }
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = finalW;
    canvas.height = finalH;
    const ctx = canvas.getContext('2d');

    // High quality scaling
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const outputFormat = format === 'keep' ? (file.type || 'image/png') : format;
    if (outputFormat === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, finalW, finalH);
    }

    ctx.drawImage(img, 0, 0, finalW, finalH);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to resize image blob'));
      }, outputFormat, quality);
    });
    Core.revokeObjectUrl(sourceUrl);

    const targetName = Core.renameWithExtension(file.name, outputFormat);
    return {
      blob,
      name: targetName,
      width: finalW,
      height: finalH,
      size: blob.size,
      url: URL.createObjectURL(blob)
    };
  },

  /**
   * Rotate and flip image
   */
  async rotate(file, options = {}) {
    const {
      angle = 0, // 0, 90, 180, 270
      flipH = false,
      flipV = false,
      format = 'keep',
      quality = 0.9
    } = options;

    const { img, url: sourceUrl } = await Core.loadImage(file);
    const origW = img.naturalWidth;
    const origH = img.naturalHeight;

    const rad = (angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const canvasW = Math.max(1, Math.round(Math.abs(origW * cos) + Math.abs(origH * sin)));
    const canvasH = Math.max(1, Math.round(Math.abs(origW * sin) + Math.abs(origH * cos)));

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');

    const outputFormat = format === 'keep' ? (file.type || 'image/png') : format;
    if (outputFormat === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    // Move origin to center of canvas for rotation & flipping
    ctx.translate(canvasW / 2, canvasH / 2);
    ctx.rotate(rad);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    // Draw image offset by center
    ctx.drawImage(img, -origW / 2, -origH / 2);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to rotate image blob'));
      }, outputFormat, quality);
    });
    Core.revokeObjectUrl(sourceUrl);

    const targetName = Core.renameWithExtension(file.name, outputFormat);
    return {
      blob,
      name: targetName,
      width: canvasW,
      height: canvasH,
      size: blob.size,
      url: URL.createObjectURL(blob)
    };
  }
};
