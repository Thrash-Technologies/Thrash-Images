/**
 * Interactive Image Cropper component using Canvas and Pointer Events
 */
class CropperTool {
  constructor(options = {}) {
    this.wrapperEl = options.wrapperEl;
    this.imgEl = options.imgEl;
    this.cropBoxEl = options.cropBoxEl;
    this.dimInfoEl = options.dimInfoEl;
    this.aspectSelectEl = options.aspectSelectEl;

    this.file = null;
    this.image = null;
    this.sourceUrl = null;
    this.cropRect = { x: 0, y: 0, width: 0, height: 0 }; // relative to rendered img element px
    this.aspectRatio = 'free'; // 'free' or number

    this.isDragging = false;
    this.dragTarget = null; // 'box' or handle direction ('nw', 'ne', 'sw', 'se')
    this.startPointerPos = { x: 0, y: 0 };
    this.startRect = { x: 0, y: 0, width: 0, height: 0 };

    this.initEvents();
  }

  async loadImage(file) {
    this.file = file;
    // Revoke previous source image URL if any
    if (this.sourceUrl) {
      Core.revokeObjectUrl(this.sourceUrl);
    }
    const { img, url } = await Core.loadImage(file);
    this.image = img;
    this.sourceUrl = url;
    this.imgEl.src = url;

    // Wait until the browser has painted the image and reports non-zero dimensions
    await this.waitForImageRect();
    this.resetCrop();
  }

  waitForImageRect(maxAttempts = 60) {
    return new Promise((resolve) => {
      let attempts = 0;
      const check = () => {
        attempts += 1;
        const rect = this.imgEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          resolve();
        } else if (attempts < maxAttempts) {
          requestAnimationFrame(check);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(check);
    });
  }

  setAspectRatio(ratioVal) {
    if (ratioVal === 'free') {
      this.aspectRatio = 'free';
    } else {
      this.aspectRatio = parseFloat(ratioVal);
    }
    this.adjustCropToAspect();
  }

  resetCrop() {
    if (!this.image) return;
    const imgRect = this.imgEl.getBoundingClientRect();
    const safeW = Math.max(1, imgRect.width);
    const safeH = Math.max(1, imgRect.height);

    let width = safeW * 0.8;
    let height = safeH * 0.8;

    if (this.aspectRatio !== 'free') {
      if (width / height > this.aspectRatio) {
        width = height * this.aspectRatio;
      } else {
        height = width / this.aspectRatio;
      }
    }

    const x = (safeW - width) / 2;
    const y = (safeH - height) / 2;

    this.cropRect = { x: Math.max(0, x), y: Math.max(0, y), width, height };
    this.renderCropBox();
  }

  adjustCropToAspect() {
    if (this.aspectRatio === 'free') return;
    const imgRect = this.imgEl.getBoundingClientRect();

    let { width, height, x, y } = this.cropRect;
    height = width / this.aspectRatio;

    if (height > imgRect.height) {
      height = imgRect.height;
      width = height * this.aspectRatio;
    }

    // Keep within bounds
    if (x + width > imgRect.width) x = imgRect.width - width;
    if (y + height > imgRect.height) y = imgRect.height - height;

    this.cropRect = { x: Math.max(0, x), y: Math.max(0, y), width, height };
    this.renderCropBox();
  }

  renderCropBox() {
    if (!this.cropBoxEl) return;
    const { x, y, width, height } = this.cropRect;
    this.cropBoxEl.style.left = `${x}px`;
    this.cropBoxEl.style.top = `${y}px`;
    this.cropBoxEl.style.width = `${width}px`;
    this.cropBoxEl.style.height = `${height}px`;

    this.updateDimensionsInfo();
  }

  updateDimensionsInfo() {
    if (!this.dimInfoEl || !this.image) return;
    const realCoords = this.getRealCropCoordinates();
    this.dimInfoEl.textContent = `Original: ${this.image.naturalWidth} × ${this.image.naturalHeight} | Crop: ${realCoords.width} × ${realCoords.height}`;
  }

  getRealCropCoordinates() {
    if (!this.image) return { x: 0, y: 0, width: 0, height: 0 };
    const imgRect = this.imgEl.getBoundingClientRect();
    const safeW = Math.max(1, imgRect.width);
    const safeH = Math.max(1, imgRect.height);
    const scaleX = this.image.naturalWidth / safeW;
    const scaleY = this.image.naturalHeight / safeH;

    return {
      x: Math.max(0, Math.round(this.cropRect.x * scaleX)),
      y: Math.max(0, Math.round(this.cropRect.y * scaleY)),
      width: Math.max(1, Math.round(this.cropRect.width * scaleX)),
      height: Math.max(1, Math.round(this.cropRect.height * scaleY))
    };
  }

  initEvents() {
    if (!this.cropBoxEl) return;

    this.cropBoxEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();

      this.isDragging = true;
      this.dragTarget = e.target.classList.contains('crop-handle')
        ? e.target.className.split(' ').pop()
        : 'box';

      this.startPointerPos = { x: e.clientX, y: e.clientY };
      this.startRect = { ...this.cropRect };

      this.cropBoxEl.setPointerCapture(e.pointerId);
    });

    this.cropBoxEl.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      e.preventDefault();

      const dx = e.clientX - this.startPointerPos.x;
      const dy = e.clientY - this.startPointerPos.y;
      const imgRect = this.imgEl.getBoundingClientRect();

      let { x, y, width, height } = this.startRect;

      if (this.dragTarget === 'box') {
        x = Math.max(0, Math.min(imgRect.width - width, x + dx));
        y = Math.max(0, Math.min(imgRect.height - height, y + dy));
      } else {
        // Resize via handles
        if (this.dragTarget.includes('e')) {
          width = Math.min(imgRect.width - x, Math.max(20, width + dx));
        }
        if (this.dragTarget.includes('s')) {
          height = Math.min(imgRect.height - y, Math.max(20, height + dy));
        }
        if (this.dragTarget.includes('w')) {
          const newW = Math.max(20, width - dx);
          if (x + width - newW >= 0) {
            x = x + width - newW;
            width = newW;
          }
        }
        if (this.dragTarget.includes('n')) {
          const newH = Math.max(20, height - dy);
          if (y + height - newH >= 0) {
            y = y + height - newH;
            height = newH;
          }
        }

        if (this.aspectRatio !== 'free') {
          if (this.dragTarget.includes('e') || this.dragTarget.includes('w')) {
            height = width / this.aspectRatio;
          } else {
            width = height * this.aspectRatio;
          }
        }
      }

      this.cropRect = { x, y, width, height };
      this.renderCropBox();
    });

    const stopDrag = (e) => {
      if (this.isDragging) {
        this.isDragging = false;
        try { this.cropBoxEl.releasePointerCapture(e.pointerId); } catch(err) {}
      }
    };

    this.cropBoxEl.addEventListener('pointerup', stopDrag);
    this.cropBoxEl.addEventListener('pointercancel', stopDrag);

    window.addEventListener('resize', () => {
      if (this.image) this.resetCrop();
    });
  }

  async getCroppedResult(format = 'keep', quality = 0.9) {
    if (!this.file || !this.image) return null;

    const coords = this.getRealCropCoordinates();
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, coords.width);
    canvas.height = Math.max(1, coords.height);
    const ctx = canvas.getContext('2d');

    const outputFormat = format === 'keep' ? (this.file.type || 'image/png') : format;
    if (outputFormat === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(
      this.image,
      coords.x, coords.y, coords.width, coords.height,
      0, 0, canvas.width, canvas.height
    );

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to create cropped image blob'));
      }, outputFormat, quality);
    });

    const targetName = Core.renameWithExtension(this.file.name, outputFormat);
    return {
      blob,
      name: `cropped_${targetName}`,
      width: canvas.width,
      height: canvas.height,
      size: blob.size,
      url: URL.createObjectURL(blob)
    };
  }
}
