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

  release() {
    if (this.sourceUrl) {
      Core.revokeObjectUrl(this.sourceUrl);
      this.sourceUrl = null;
    }
    this.file = null;
    this.image = null;
    this.imgEl.removeAttribute('src');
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

    // Start from the full image. With a fixed aspect ratio, pick the largest
    // rectangle of that ratio that fits, centred inside the image.
    let width = safeW;
    let height = safeH;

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
    this.lastImgSize = { width: safeW, height: safeH };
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
    this.lastImgSize = { width: imgRect.width, height: imgRect.height };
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
        const right = this.startRect.x + this.startRect.width;
        const bottom = this.startRect.y + this.startRect.height;
        const minSize = 20;

        if (this.dragTarget.includes('e')) {
          width = Math.min(imgRect.width - x, Math.max(minSize, width + dx));
        }
        if (this.dragTarget.includes('w')) {
          const newW = Math.min(right, Math.max(minSize, width - dx));
          x = right - newW;
          width = newW;
        }
        if (this.dragTarget.includes('s')) {
          height = Math.min(imgRect.height - y, Math.max(minSize, height + dy));
        }
        if (this.dragTarget.includes('n')) {
          const newH = Math.min(bottom, Math.max(minSize, height - dy));
          y = bottom - newH;
          height = newH;
        }

        if (this.aspectRatio !== 'free') {
          if (this.dragTarget.includes('e') || this.dragTarget.includes('w')) {
            height = width / this.aspectRatio;
            const maxH = this.dragTarget.includes('n') ? bottom : (imgRect.height - y);
            if (height > maxH) {
              height = maxH;
              width = height * this.aspectRatio;
              if (this.dragTarget.includes('w')) x = right - width;
            }
            if (this.dragTarget.includes('n')) {
              y = bottom - height;
            }
          } else {
            width = height * this.aspectRatio;
            const maxW = this.dragTarget.includes('w') ? right : (imgRect.width - x);
            if (width > maxW) {
              width = maxW;
              height = width / this.aspectRatio;
              if (this.dragTarget.includes('n')) y = bottom - height;
            }
            if (this.dragTarget.includes('w')) {
              x = right - width;
            }
          }
        }

        x = Math.max(0, Math.min(imgRect.width - width, x));
        y = Math.max(0, Math.min(imgRect.height - height, y));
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
      if (!this.image) return;
      const imgRect = this.imgEl.getBoundingClientRect();
      if (imgRect.width <= 0 || imgRect.height <= 0) return;

      if (this.lastImgSize && this.lastImgSize.width > 0 && this.lastImgSize.height > 0) {
        const sx = imgRect.width / this.lastImgSize.width;
        const sy = imgRect.height / this.lastImgSize.height;
        let x = this.cropRect.x * sx;
        let y = this.cropRect.y * sy;
        let width = Math.min(imgRect.width, Math.max(20, this.cropRect.width * sx));
        let height = Math.min(imgRect.height, Math.max(20, this.cropRect.height * sy));

        if (this.aspectRatio !== 'free') {
          height = width / this.aspectRatio;
          if (height > imgRect.height) {
            height = imgRect.height;
            width = height * this.aspectRatio;
          }
          if (width > imgRect.width) {
            width = imgRect.width;
            height = width / this.aspectRatio;
          }
        }

        x = Math.max(0, Math.min(imgRect.width - width, x));
        y = Math.max(0, Math.min(imgRect.height - height, y));
        this.cropRect = { x, y, width, height };
        this.lastImgSize = { width: imgRect.width, height: imgRect.height };
        this.renderCropBox();
      } else {
        this.resetCrop();
      }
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
