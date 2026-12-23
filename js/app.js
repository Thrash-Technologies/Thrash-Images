/**
 * Application Entry Point & UI Event Wiring for Thrash Image Tools
 */
document.addEventListener('DOMContentLoaded', () => {
  // Tab Navigation
  const tabs = document.querySelectorAll('.tool-tab');
  const panels = document.querySelectorAll('.tool-panel');

  // Remember the last options and active tab between visits (storage failures are ignored).
  const STORE_KEY = 'thrash-images:ui';
  function readSaved() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch { return {}; }
  }
  function writeSaved(patch) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...readSaved(), ...patch })); } catch { /* storage blocked */ }
  }
  function saveOptions() {
    const options = {};
    optionControls.forEach(el => {
      options[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    writeSaved({ options });
  }
  // The rotation angle belongs to the current image, so it is not remembered.
  const optionControls = document.querySelectorAll('.tool-panel select[id], .tool-panel input[type="range"][id]:not(#rotator-angle-range), .tool-panel input[type="number"][id], .tool-panel input[type="checkbox"][id]');
  const savedUi = readSaved();
  optionControls.forEach(el => {
    const savedValue = savedUi.options ? savedUi.options[el.id] : undefined;
    if (savedValue !== undefined) {
      if (el.type === 'checkbox') {
        el.checked = !!savedValue;
      } else if (el.tagName === 'SELECT') {
        if ([...el.options].some(o => o.value === String(savedValue))) el.value = savedValue;
      } else {
        el.value = savedValue;
      }
    }
    el.addEventListener('change', saveOptions);
    el.addEventListener('input', saveOptions);
  });

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('data-target');
      tabs.forEach(t => t.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const targetPanel = document.getElementById(targetId);
      if (targetPanel) targetPanel.classList.add('active');
      writeSaved({ tab: targetId });
    });
  });
  // Restore the active tab.
  if (savedUi.tab) {
    const savedTab = document.querySelector(`.tool-tab[data-target="${savedUi.tab}"]`);
    if (savedTab) savedTab.click();
  }

  // Ctrl/Cmd+Enter runs the primary action of the active tool.
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key !== 'Enter') return;
    const btn = document.querySelector('.tool-panel.active .btn.primary');
    if (!btn || btn.disabled) return;
    e.preventDefault();
    document.activeElement?.blur(); // applies a value that is still being typed
    btn.click();
  });

  // Helper to revoke object URLs in result arrays
  function revokeResultUrls(results) {
    if (!Array.isArray(results)) return;
    results.forEach((r) => {
      if (r && r.url) Core.revokeObjectUrl(r.url);
    });
    results.length = 0;
  }

  // Helper to show status messages
  function setStatus(elementId, msg, type = 'info') {
    const el = document.getElementById(elementId);
    if (!el) return;
    if (!msg) {
      el.style.display = 'none';
      el.textContent = '';
      el.className = 'status-msg';
      return;
    }
    el.textContent = msg;
    el.className = `status-msg ${type}`;
    el.style.display = 'block';
  }

  // Image Preview Modal Overlay
  let previewOwnUrl = null;
  function closeImagePreview(overlay) {
    overlay.style.display = 'none';
    const img = overlay.querySelector('#preview-img');
    if (img) img.removeAttribute('src');
    if (previewOwnUrl) {
      Core.revokeObjectUrl(previewOwnUrl);
      previewOwnUrl = null;
    }
  }
  function openImagePreview(url, title, { ownUrl = false } = {}) {
    let overlay = document.getElementById('img-preview-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'img-preview-overlay';
      overlay.style.cssText = `
        position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 9999;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        padding: 2rem; backdrop-filter: blur(4px);
      `;
      overlay.innerHTML = `
        <div style="background:var(--panel); border:1px solid var(--border); border-radius:8px; padding:1.25rem; max-width:90vw; max-height:90vh; display:flex; flex-direction:column; gap:1rem; box-shadow:0 8px 32px rgba(0,0,0,0.6);">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border); padding-bottom:0.75rem;">
            <span id="preview-title" style="font-weight:700; color:var(--heading); font-size:14px; word-break:break-all;"></span>
            <button id="preview-close" class="btn" style="padding:0.25rem 0.6rem; font-size:12px;">✕ Close</button>
          </div>
          <div style="display:flex; justify-content:center; align-items:center; overflow:auto; max-height:70vh; background:#131313; background-image:radial-gradient(#262626 1px, transparent 1px); background-size:22px 22px; border-radius:6px; padding:1rem;">
            <img id="preview-img" style="max-width:100%; max-height:60vh; object-fit:contain; display:block;" alt="Preview">
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      overlay.querySelector('#preview-close').addEventListener('click', () => {
        closeImagePreview(overlay);
      });
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeImagePreview(overlay);
      });
    }

    if (previewOwnUrl && previewOwnUrl !== url) {
      Core.revokeObjectUrl(previewOwnUrl);
      previewOwnUrl = null;
    }
    if (ownUrl) previewOwnUrl = url;
    overlay.querySelector('#preview-title').textContent = title;
    overlay.querySelector('#preview-img').src = url;
    overlay.style.display = 'flex';
  }

  // Helper to create individual result card UI
  function createResultCard(result) {
    const card = document.createElement('div');
    card.className = 'result-card';

    const thumb = document.createElement('div');
    thumb.className = 'result-thumb';

    if (result.name.endsWith('.webmanifest')) {
      thumb.style.fontSize = '0.75rem';
      thumb.style.fontWeight = '700';
      thumb.textContent = 'FILE';
    } else {
      const img = document.createElement('img');
      img.src = result.url;
      img.alt = result.name;
      thumb.appendChild(img);

      thumb.style.cursor = 'pointer';
      thumb.title = 'Click to preview image';
      thumb.addEventListener('click', () => {
        openImagePreview(result.url, result.name);
      });
    }

    const details = document.createElement('div');
    details.className = 'result-details';

    const title = document.createElement('div');
    title.className = 'result-title';
    title.textContent = result.name;

    const size = document.createElement('div');
    size.textContent = result.fileSize ? Core.formatBytes(result.fileSize) : (result.size ? Core.formatBytes(result.size) : '');

    const dims = document.createElement('div');
    if (result.width && result.height) {
      dims.textContent = `${result.width} × ${result.height} px`;
    }

    details.appendChild(title);
    if (size.textContent) details.appendChild(size);
    if (dims.textContent) details.appendChild(dims);

    const downloadBtn = document.createElement('button');
    downloadBtn.className = 'btn primary';
    downloadBtn.style.padding = '0.4rem 0.8rem';
    downloadBtn.style.fontSize = '12px';
    downloadBtn.textContent = 'Download';
    downloadBtn.addEventListener('click', () => {
      Core.downloadBlob(result.blob, result.name);
    });

    card.appendChild(thumb);
    card.appendChild(details);
    card.appendChild(downloadBtn);
    return card;
  }

  // ==========================================
  // 1. FORMAT CONVERTER WIRING
  // ==========================================
  const convFormatSelect = document.getElementById('converter-format');
  const convQualityGroup = document.getElementById('converter-quality-group');
  const convQualityInput = document.getElementById('converter-quality');
  const convQualityVal = document.getElementById('converter-quality-val');
  const convBgGroup = document.getElementById('converter-bg-group');
  const convBgInput = document.getElementById('converter-bgcolor');
  const convBtn = document.getElementById('converter-btn');
  const convClearBtn = document.getElementById('converter-clear-btn');
  const convResults = document.getElementById('converter-results');

  convQualityInput.addEventListener('input', () => {
    convQualityVal.textContent = convQualityInput.value;
  });

  convFormatSelect.addEventListener('change', () => {
    const val = convFormatSelect.value;
    convQualityGroup.style.display = (val === 'image/jpeg' || val === 'image/webp') ? 'flex' : 'none';
    convBgGroup.style.display = val === 'image/jpeg' ? 'flex' : 'none';
  });

  let convResultList = [];

  const convFileHandler = new FileHandler(
    document.getElementById('converter-dropzone'),
    document.getElementById('converter-file-input'),
    document.getElementById('converter-file-list'),
    {
      onFilesChanged: (files) => {
        convBtn.disabled = files.length === 0;
        convClearBtn.style.display = files.length > 0 ? 'inline-flex' : 'none';
        setStatus('converter-status', '');
        revokeResultUrls(convResultList);
        convResults.innerHTML = '';
      }
    }
  );

  convClearBtn.addEventListener('click', () => convFileHandler.clear());

  convBtn.addEventListener('click', async () => {
    if (convFileHandler.files.length === 0) return;
    setStatus('converter-status', 'Converting images...', 'info');
    revokeResultUrls(convResultList);
    convResults.innerHTML = '';

    const format = convFormatSelect.value;
    const quality = parseFloat(convQualityInput.value) / 100;
    const bgColor = convBgInput.value || '#ffffff';

    const processedResults = [];

    try {
      const failed = [];
      for (const file of [...convFileHandler.files]) {
        try {
          const res = await ImageProcessor.convert(file, { format, quality, bgColor });
          processedResults.push(res);
          convResultList.push(res);
          convResults.appendChild(createResultCard(res));
        } catch (err) {
          failed.push(`${file.name}: ${err.message}`);
        }
      }
      if (!processedResults.length) throw new Error(failed[0]);

      setStatus('converter-status',
        `Successfully converted ${processedResults.length} image(s).${failed.length ? ` ${failed.length} failed (${failed[0]}).` : ''}`,
        failed.length ? 'error' : 'success');

      if (processedResults.length > 1) {
        const zipBtnWrapper = document.createElement('div');
        zipBtnWrapper.style.gridColumn = '1 / -1';
        zipBtnWrapper.style.marginTop = '0.5rem';

        const zipBtn = document.createElement('button');
        zipBtn.className = 'btn primary';
        zipBtn.textContent = 'Download All as ZIP';
        zipBtn.addEventListener('click', async () => {
          try {
            await ZipHandler.createAndDownloadZip(processedResults, 'converted_images.zip');
          } catch (err) {
            setStatus('converter-status', `Error creating ZIP: ${err.message}`, 'error');
          }
        });

        zipBtnWrapper.appendChild(zipBtn);
        convResults.prepend(zipBtnWrapper);
      }
    } catch (err) {
      setStatus('converter-status', `Error during conversion: ${err.message}`, 'error');
    }
  });

  // ==========================================
  // 2. IMAGE RESIZER WIRING
  // ==========================================
  const resizerModeSelect = document.getElementById('resizer-mode');
  const resizerWidthGroup = document.getElementById('resizer-width-group');
  const resizerHeightGroup = document.getElementById('resizer-height-group');
  const resizerScaleGroup = document.getElementById('resizer-scale-group');
  const resizerScaleInput = document.getElementById('resizer-scale');
  const resizerScaleVal = document.getElementById('resizer-scale-val');
  const resizerWidthInput = document.getElementById('resizer-width');
  const resizerHeightInput = document.getElementById('resizer-height');
  const resizerAspectCheck = document.getElementById('resizer-aspect');
  const resizerFormatSelect = document.getElementById('resizer-format');
  const resizerBtn = document.getElementById('resizer-btn');
  const resizerClearBtn = document.getElementById('resizer-clear-btn');
  const resizerResults = document.getElementById('resizer-results');

  resizerScaleInput.addEventListener('input', () => {
    resizerScaleVal.textContent = resizerScaleInput.value;
  });

  resizerModeSelect.addEventListener('change', () => {
    const isPerc = resizerModeSelect.value === 'percentage';
    resizerScaleGroup.style.display = isPerc ? 'flex' : 'none';
    resizerWidthGroup.style.display = isPerc ? 'none' : 'flex';
    resizerHeightGroup.style.display = isPerc ? 'none' : 'flex';
  });

  let resizerResultList = [];

  const resizerFileHandler = new FileHandler(
    document.getElementById('resizer-dropzone'),
    document.getElementById('resizer-file-input'),
    document.getElementById('resizer-file-list'),
    {
      onFilesChanged: (files) => {
        resizerBtn.disabled = files.length === 0;
        resizerClearBtn.style.display = files.length > 0 ? 'inline-flex' : 'none';
        setStatus('resizer-status', '');
        revokeResultUrls(resizerResultList);
        resizerResults.innerHTML = '';
      }
    }
  );

  resizerClearBtn.addEventListener('click', () => resizerFileHandler.clear());

  resizerBtn.addEventListener('click', async () => {
    if (resizerFileHandler.files.length === 0) return;

    const mode = resizerModeSelect.value;
    const targetWidth = resizerWidthInput.value;
    const targetHeight = resizerHeightInput.value;
    const scale = parseFloat(resizerScaleInput.value);
    const maintainAspect = resizerAspectCheck.checked;
    const format = resizerFormatSelect.value;

    if (mode === 'dimensions' && !targetWidth && !targetHeight) {
      setStatus('resizer-status', 'Please enter target width or height.', 'error');
      return;
    }

    setStatus('resizer-status', 'Resizing images...', 'info');
    revokeResultUrls(resizerResultList);
    resizerResults.innerHTML = '';
    const processedResults = [];

    try {
      const failed = [];
      for (const file of [...resizerFileHandler.files]) {
        try {
          const res = await ImageProcessor.resize(file, {
            mode, targetWidth, targetHeight, scale, maintainAspect, format
          });
          processedResults.push(res);
          resizerResultList.push(res);
          resizerResults.appendChild(createResultCard(res));
        } catch (err) {
          failed.push(`${file.name}: ${err.message}`);
        }
      }
      if (!processedResults.length) throw new Error(failed[0]);

      setStatus('resizer-status',
        `Successfully resized ${processedResults.length} image(s).${failed.length ? ` ${failed.length} failed (${failed[0]}).` : ''}`,
        failed.length ? 'error' : 'success');

      if (processedResults.length > 1) {
        const zipBtnWrapper = document.createElement('div');
        zipBtnWrapper.style.gridColumn = '1 / -1';
        zipBtnWrapper.style.marginTop = '0.5rem';

        const zipBtn = document.createElement('button');
        zipBtn.className = 'btn primary';
        zipBtn.textContent = 'Download All as ZIP';
        zipBtn.addEventListener('click', async () => {
          try {
            await ZipHandler.createAndDownloadZip(processedResults, 'resized_images.zip');
          } catch (err) {
            setStatus('resizer-status', `Error creating ZIP: ${err.message}`, 'error');
          }
        });

        zipBtnWrapper.appendChild(zipBtn);
        resizerResults.prepend(zipBtnWrapper);
      }
    } catch (err) {
      setStatus('resizer-status', `Error during resizing: ${err.message}`, 'error');
    }
  });

  // ==========================================
  // 3. IMAGE CROPPER WIRING (Interactive Drag & Resize Box)
  // ==========================================
  const cropperDropzone = document.getElementById('cropper-dropzone');
  const cropperFileInput = document.getElementById('cropper-file-input');
  const cropperWorkspace = document.getElementById('cropper-workspace');
  const cropperAspectSelect = document.getElementById('cropper-aspect');
  const cropperFormatSelect = document.getElementById('cropper-format');
  const cropperResetBtn = document.getElementById('cropper-reset-btn');
  const cropperChangeBtn = document.getElementById('cropper-change-btn');
  const cropperBtn = document.getElementById('cropper-btn');

  const cropper = new CropperTool({
    wrapperEl: document.getElementById('cropper-wrapper'),
    imgEl: document.getElementById('cropper-source-img'),
    cropBoxEl: document.getElementById('crop-box'),
    dimInfoEl: document.getElementById('cropper-dimensions'),
    aspectSelectEl: cropperAspectSelect
  });

  let currentCropperFile = null;

  const loadCropperFile = async (file) => {
    if (!Core.isValidImageType(file)) {
      setStatus('cropper-status', 'Unsupported file format.', 'error');
      return;
    }
    try {
      currentCropperFile = file;
      setStatus('cropper-status', '');
      // Show the workspace first so the image has a real layout size to measure.
      cropperDropzone.style.display = 'none';
      cropperWorkspace.style.display = 'flex';
      await cropper.loadImage(file);
    } catch (err) {
      cropperWorkspace.style.display = 'none';
      cropperDropzone.style.display = 'flex';
      setStatus('cropper-status', `Error loading image: ${err.message}`, 'error');
    }
  };

  cropperDropzone.addEventListener('click', () => cropperFileInput.click());
  cropperFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      loadCropperFile(e.target.files[0]);
      cropperFileInput.value = '';
    }
  });

  ['dragenter', 'dragover'].forEach(name => {
    cropperDropzone.addEventListener(name, (e) => {
      e.preventDefault(); e.stopPropagation();
      cropperDropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(name => {
    cropperDropzone.addEventListener(name, (e) => {
      e.preventDefault(); e.stopPropagation();
      cropperDropzone.classList.remove('dragover');
    });
  });

  cropperDropzone.addEventListener('drop', (e) => {
    if (e.dataTransfer && e.dataTransfer.files.length > 0) {
      loadCropperFile(e.dataTransfer.files[0]);
    }
  });

  cropperAspectSelect.addEventListener('change', () => {
    cropper.setAspectRatio(cropperAspectSelect.value);
  });

  cropperResetBtn.addEventListener('click', () => cropper.resetCrop());

  cropperChangeBtn.addEventListener('click', () => {
    cropper.release();
    cropperWorkspace.style.display = 'none';
    cropperDropzone.style.display = 'flex';
    setStatus('cropper-status', '');
  });

  cropperBtn.addEventListener('click', async () => {
    try {
      setStatus('cropper-status', 'Exporting crop...', 'info');
      const result = await cropper.getCroppedResult(cropperFormatSelect.value);
      if (result) {
        Core.downloadBlob(result.blob, result.name);
        setStatus('cropper-status', 'Cropped image downloaded successfully.', 'success');
        openImagePreview(result.url, result.name, { ownUrl: true });
      }
    } catch (err) {
      setStatus('cropper-status', `Error exporting crop: ${err.message}`, 'error');
    }
  });

  // ==========================================
  // 4. IMAGE ROTATOR WIRING (batch rotate & flip)
  // ==========================================
  const rotatorDropzone = document.getElementById('rotator-dropzone');
  const rotatorFileInput = document.getElementById('rotator-file-input');
  const rotatorWorkspace = document.getElementById('rotator-workspace');
  const rotatorSourceImg = document.getElementById('rotator-source-img');
  const rotatorAngleRange = document.getElementById('rotator-angle-range');
  const rotatorAngleVal = document.getElementById('rotator-angle-val');
  const rotatorRotateLeft = document.getElementById('rotator-rotate-left');
  const rotatorRotateRight = document.getElementById('rotator-rotate-right');
  const rotatorFlipHBtn = document.getElementById('rotator-flip-h-btn');
  const rotatorFlipVBtn = document.getElementById('rotator-flip-v-btn');
  const rotatorFormatSelect = document.getElementById('rotator-format');
  const rotatorResetBtn = document.getElementById('rotator-reset-btn');
  const rotatorChangeBtn = document.getElementById('rotator-change-btn');
  const rotatorBtn = document.getElementById('rotator-btn');
  const rotatorResults = document.getElementById('rotator-results');

  let currentRotatorUrl = null;
  let rotatorResultList = [];
  let rotatorState = { angle: 0, flipH: false, flipV: false };

  const updateRotatorTransform = () => {
    if (!rotatorSourceImg) return;
    const { angle, flipH, flipV } = rotatorState;
    const scaleX = flipH ? -1 : 1;
    const scaleY = flipV ? -1 : 1;
    rotatorSourceImg.style.transform = `rotate(${angle}deg) scale(${scaleX}, ${scaleY})`;
    rotatorAngleRange.value = angle;
    rotatorAngleVal.textContent = `${angle}°`;
  };

  const clearRotatorPreview = () => {
    if (currentRotatorUrl) {
      Core.revokeObjectUrl(currentRotatorUrl);
      currentRotatorUrl = null;
    }
    rotatorSourceImg.removeAttribute('src');
  };

  const loadRotatorPreview = async (file) => {
    try {
      if (currentRotatorUrl) {
        Core.revokeObjectUrl(currentRotatorUrl);
        currentRotatorUrl = null;
      }
      const { url } = await Core.loadImage(file);
      if (!rotatorFileHandler.files.includes(file)) {
        Core.revokeObjectUrl(url);
        return;
      }
      currentRotatorUrl = url;
      rotatorSourceImg.src = url;
      updateRotatorTransform();
      rotatorDropzone.style.display = 'none';
      rotatorWorkspace.style.display = 'flex';
    } catch (err) {
      setStatus('rotator-status', `Error loading image: ${err.message}`, 'error');
    }
  };

  const rotatorFileHandler = new FileHandler(
    rotatorDropzone,
    rotatorFileInput,
    document.getElementById('rotator-file-list'),
    {
      onFilesChanged: (files) => {
        setStatus('rotator-status', '');
        revokeResultUrls(rotatorResultList);
        rotatorResults.innerHTML = '';
        if (!files.length) {
          clearRotatorPreview();
          rotatorWorkspace.style.display = 'none';
          rotatorDropzone.style.display = 'flex';
          rotatorChangeBtn.textContent = 'Clear Images';
          return;
        }
        rotatorChangeBtn.textContent = `Clear ${files.length} Image${files.length > 1 ? 's' : ''}`;
        loadRotatorPreview(files[0]);
      }
    }
  );

  rotatorAngleRange.addEventListener('input', () => {
    rotatorState.angle = parseInt(rotatorAngleRange.value, 10);
    updateRotatorTransform();
  });

  rotatorRotateLeft.addEventListener('click', () => {
    rotatorState.angle = (rotatorState.angle - 90 + 360) % 360;
    updateRotatorTransform();
  });

  rotatorRotateRight.addEventListener('click', () => {
    rotatorState.angle = (rotatorState.angle + 90) % 360;
    updateRotatorTransform();
  });

  rotatorFlipHBtn.addEventListener('click', () => {
    rotatorState.flipH = !rotatorState.flipH;
    updateRotatorTransform();
  });

  rotatorFlipVBtn.addEventListener('click', () => {
    rotatorState.flipV = !rotatorState.flipV;
    updateRotatorTransform();
  });

  rotatorResetBtn.addEventListener('click', () => {
    rotatorState = { angle: 0, flipH: false, flipV: false };
    updateRotatorTransform();
  });

  rotatorChangeBtn.addEventListener('click', () => rotatorFileHandler.clear());

  rotatorBtn.addEventListener('click', async () => {
    const files = rotatorFileHandler.files;
    if (!files.length) return;
    const { angle, flipH, flipV } = rotatorState;
    const format = rotatorFormatSelect.value;
    setStatus('rotator-status', files.length > 1 ? `Processing ${files.length} images...` : 'Processing rotation...', 'info');
    revokeResultUrls(rotatorResultList);
    rotatorResults.innerHTML = '';
    const processed = [];
    const failed = [];
    try {
      for (const file of files) {
        try {
          const res = await ImageProcessor.rotate(file, { angle, flipH, flipV, format });
          res.fileSize = res.size;
          processed.push(res);
          rotatorResultList.push(res);
          rotatorResults.appendChild(createResultCard(res));
        } catch (err) {
          failed.push(file.name);
        }
      }
      if (!processed.length) throw new Error('No images could be processed.');
      if (processed.length === 1) {
        Core.downloadBlob(processed[0].blob, processed[0].name);
        openImagePreview(processed[0].url, processed[0].name);
        setStatus('rotator-status',
          failed.length ? `Rotated 1 image; ${failed.length} failed.` : 'Rotated image downloaded successfully.',
          failed.length ? 'error' : 'success');
      } else {
        const zipBtnWrapper = document.createElement('div');
        zipBtnWrapper.style.gridColumn = '1 / -1';
        zipBtnWrapper.style.marginTop = '0.5rem';
        const zipBtn = document.createElement('button');
        zipBtn.className = 'btn primary';
        zipBtn.textContent = 'Download All as ZIP';
        zipBtn.addEventListener('click', async () => {
          try {
            await ZipHandler.createAndDownloadZip(processed, 'rotated_images.zip');
          } catch (err) {
            setStatus('rotator-status', `Error creating ZIP: ${err.message}`, 'error');
          }
        });
        zipBtnWrapper.appendChild(zipBtn);
        rotatorResults.prepend(zipBtnWrapper);
        setStatus('rotator-status',
          `Rotated ${processed.length} image(s)${failed.length ? `; ${failed.length} failed` : ''}.`,
          failed.length ? 'error' : 'success');
      }
    } catch (err) {
      setStatus('rotator-status', `Error during rotation: ${err.message}`, 'error');
    }
  });

  // ==========================================
  // 5. FAVICON GENERATOR WIRING
  // ==========================================
  const faviconDropzone = document.getElementById('favicon-dropzone');
  const faviconFileInput = document.getElementById('favicon-file-input');
  const faviconWorkspace = document.getElementById('favicon-workspace');
  const faviconPreviewImg = document.getElementById('favicon-preview-img');
  const faviconSourceName = document.getElementById('favicon-source-name');
  const faviconSquareCheck = document.getElementById('favicon-square');
  const faviconGenerateBtn = document.getElementById('favicon-generate-btn');
  const faviconChangeBtn = document.getElementById('favicon-change-btn');
  const faviconOutput = document.getElementById('favicon-output');
  const faviconResults = document.getElementById('favicon-results');
  const faviconHtmlCode = document.getElementById('favicon-html-code');
  const faviconDownloadZip = document.getElementById('favicon-download-zip');

  let currentFaviconFile = null;
  let currentFaviconSourceUrl = null;
  let currentFaviconGeneratedAssets = [];

  const loadFaviconFile = async (file) => {
    if (!Core.isValidImageType(file)) {
      setStatus('favicon-status', 'Unsupported file format.', 'error');
      return;
    }
    try {
      if (currentFaviconSourceUrl) {
        Core.revokeObjectUrl(currentFaviconSourceUrl);
      }
      currentFaviconFile = file;
      const { img, url } = await Core.loadImage(file);
      currentFaviconSourceUrl = url;
      faviconPreviewImg.src = url;
      faviconSourceName.textContent = `${file.name} (${img.naturalWidth} × ${img.naturalHeight} px)`;

      faviconDropzone.style.display = 'none';
      faviconWorkspace.style.display = 'flex';
      faviconOutput.style.display = 'none';
      setStatus('favicon-status', '');
    } catch (err) {
      setStatus('favicon-status', `Error loading image: ${err.message}`, 'error');
    }
  };

  faviconDropzone.addEventListener('click', () => faviconFileInput.click());
  faviconFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      loadFaviconFile(e.target.files[0]);
      faviconFileInput.value = '';
    }
  });

  ['dragenter', 'dragover'].forEach(name => {
    faviconDropzone.addEventListener(name, (e) => {
      e.preventDefault(); e.stopPropagation();
      faviconDropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(name => {
    faviconDropzone.addEventListener(name, (e) => {
      e.preventDefault(); e.stopPropagation();
      faviconDropzone.classList.remove('dragover');
    });
  });

  faviconDropzone.addEventListener('drop', (e) => {
    if (e.dataTransfer && e.dataTransfer.files.length > 0) {
      loadFaviconFile(e.dataTransfer.files[0]);
    }
  });

  faviconChangeBtn.addEventListener('click', () => {
    if (currentFaviconSourceUrl) {
      Core.revokeObjectUrl(currentFaviconSourceUrl);
      currentFaviconSourceUrl = null;
    }
    revokeResultUrls(currentFaviconGeneratedAssets);
    currentFaviconFile = null;
    faviconResults.innerHTML = '';
    faviconOutput.style.display = 'none';
    faviconWorkspace.style.display = 'none';
    faviconDropzone.style.display = 'flex';
    setStatus('favicon-status', '');
  });

  faviconPreviewImg.style.cursor = 'pointer';
  faviconPreviewImg.title = 'Click to preview source image';
  faviconPreviewImg.addEventListener('click', () => {
    if (currentFaviconFile) {
      openImagePreview(faviconPreviewImg.src, `Source: ${currentFaviconFile.name}`);
    }
  });

  faviconGenerateBtn.addEventListener('click', async () => {
    if (!currentFaviconFile) return;

    setStatus('favicon-status', 'Generating favicon assets...', 'info');
    revokeResultUrls(currentFaviconGeneratedAssets);
    faviconResults.innerHTML = '';
    faviconOutput.style.display = 'none';

    try {
      const res = await FaviconGenerator.generate(currentFaviconFile, {
        cropSquare: faviconSquareCheck.checked
      });

      currentFaviconGeneratedAssets = res.assets;

      res.assets.forEach(asset => {
        faviconResults.appendChild(createResultCard(asset));
      });

      faviconHtmlCode.value = res.htmlSnippet;
      faviconOutput.style.display = 'flex';
      setStatus('favicon-status', 'Favicon assets generated successfully!', 'success');
    } catch (err) {
      setStatus('favicon-status', `Error generating favicons: ${err.message}`, 'error');
    }
  });

  faviconDownloadZip.addEventListener('click', async () => {
    if (currentFaviconGeneratedAssets.length > 0) {
      try {
        await ZipHandler.createAndDownloadZip(currentFaviconGeneratedAssets, 'favicons.zip');
      } catch (err) {
        setStatus('favicon-status', `Error creating ZIP: ${err.message}`, 'error');
      }
    }
  });

  // Refresh dependent controls (labels, visible fields) for the restored values.
  // This runs last because the listeners above must exist first.
  optionControls.forEach(el => {
    if (el.tagName === 'SELECT') el.dispatchEvent(new Event('change'));
    else if (el.type === 'range') el.dispatchEvent(new Event('input'));
  });
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((err) => {
    console.warn('Offline use is not available:', err);
  });
}
