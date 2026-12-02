/**
 * Application Entry Point & UI Event Wiring for Thrash Image Tools
 */
document.addEventListener('DOMContentLoaded', () => {
  // Tab Navigation
  const tabs = document.querySelectorAll('.tool-tab');
  const panels = document.querySelectorAll('.tool-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('data-target');
      tabs.forEach(t => t.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const targetPanel = document.getElementById(targetId);
      if (targetPanel) targetPanel.classList.add('active');
    });
  });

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

  // Helper to create individual result card UI
  function createResultCard(result) {
    const card = document.createElement('div');
    card.className = 'result-card';

    const thumb = document.createElement('div');
    thumb.className = 'result-thumb';

    if (result.name.endsWith('.webmanifest')) {
      thumb.style.fontSize = '2rem';
      thumb.textContent = '📄';
    } else {
      const img = document.createElement('img');
      img.src = result.url;
      img.alt = result.name;
      thumb.appendChild(img);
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
    downloadBtn.className = 'btn';
    downloadBtn.style.padding = '0.4rem 0.8rem';
    downloadBtn.style.fontSize = '0.85rem';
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

  const convFileHandler = new FileHandler(
    document.getElementById('converter-dropzone'),
    document.getElementById('converter-file-input'),
    document.getElementById('converter-file-list'),
    {
      onFilesChanged: (files) => {
        convBtn.disabled = files.length === 0;
        convClearBtn.style.display = files.length > 0 ? 'inline-flex' : 'none';
        setStatus('converter-status', '');
        convResults.innerHTML = '';
      }
    }
  );

  convClearBtn.addEventListener('click', () => convFileHandler.clear());

  convBtn.addEventListener('click', async () => {
    if (convFileHandler.files.length === 0) return;
    setStatus('converter-status', 'Converting images...', 'info');
    convResults.innerHTML = '';

    const format = convFormatSelect.value;
    const quality = parseFloat(convQualityInput.value) / 100;
    const bgColor = convBgInput.value || '#ffffff';

    const processedResults = [];

    try {
      for (const file of convFileHandler.files) {
        const res = await ImageProcessor.convert(file, { format, quality, bgColor });
        processedResults.push(res);
        convResults.appendChild(createResultCard(res));
      }

      setStatus('converter-status', `Successfully converted ${processedResults.length} image(s). Note: Metadata (EXIF) is not retained when converting images.`, 'success');

      if (processedResults.length > 1) {
        const zipBtnWrapper = document.createElement('div');
        zipBtnWrapper.style.gridColumn = '1 / -1';
        zipBtnWrapper.style.marginTop = '1rem';

        const zipBtn = document.createElement('button');
        zipBtn.className = 'btn';
        zipBtn.textContent = 'Download All as ZIP';
        zipBtn.addEventListener('click', () => {
          ZipHandler.createAndDownloadZip(processedResults, 'converted_images.zip');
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

  const resizerFileHandler = new FileHandler(
    document.getElementById('resizer-dropzone'),
    document.getElementById('resizer-file-input'),
    document.getElementById('resizer-file-list'),
    {
      onFilesChanged: (files) => {
        resizerBtn.disabled = files.length === 0;
        resizerClearBtn.style.display = files.length > 0 ? 'inline-flex' : 'none';
        setStatus('resizer-status', '');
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
    resizerResults.innerHTML = '';
    const processedResults = [];

    try {
      for (const file of resizerFileHandler.files) {
        const res = await ImageProcessor.resize(file, {
          mode, targetWidth, targetHeight, scale, maintainAspect, format
        });
        processedResults.push(res);
        resizerResults.appendChild(createResultCard(res));
      }

      setStatus('resizer-status', `Successfully resized ${processedResults.length} image(s).`, 'success');

      if (processedResults.length > 1) {
        const zipBtnWrapper = document.createElement('div');
        zipBtnWrapper.style.gridColumn = '1 / -1';
        zipBtnWrapper.style.marginTop = '1rem';

        const zipBtn = document.createElement('button');
        zipBtn.className = 'btn';
        zipBtn.textContent = 'Download All as ZIP';
        zipBtn.addEventListener('click', () => {
          ZipHandler.createAndDownloadZip(processedResults, 'resized_images.zip');
        });

        zipBtnWrapper.appendChild(zipBtn);
        resizerResults.prepend(zipBtnWrapper);
      }
    } catch (err) {
      setStatus('resizer-status', `Error during resizing: ${err.message}`, 'error');
    }
  });

  // ==========================================
  // 3. IMAGE CROPPER WIRING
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

  const loadCropperFile = async (file) => {
    if (!Core.isValidImageType(file)) {
      setStatus('cropper-status', 'Unsupported file format.', 'error');
      return;
    }
    try {
      setStatus('cropper-status', '');
      await cropper.loadImage(file);
      cropperDropzone.style.display = 'none';
      cropperWorkspace.style.display = 'flex';
    } catch (err) {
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
      }
    } catch (err) {
      setStatus('cropper-status', `Error exporting crop: ${err.message}`, 'error');
    }
  });

  // ==========================================
  // 4. IMAGE ROTATOR WIRING
  // ==========================================
  const rotatorAngleSelect = document.getElementById('rotator-angle');
  const rotatorFlipH = document.getElementById('rotator-flip-h');
  const rotatorFlipV = document.getElementById('rotator-flip-v');
  const rotatorFormatSelect = document.getElementById('rotator-format');
  const rotatorBtn = document.getElementById('rotator-btn');
  const rotatorClearBtn = document.getElementById('rotator-clear-btn');
  const rotatorResults = document.getElementById('rotator-results');

  const rotatorFileHandler = new FileHandler(
    document.getElementById('rotator-dropzone'),
    document.getElementById('rotator-file-input'),
    document.getElementById('rotator-file-list'),
    {
      onFilesChanged: (files) => {
        rotatorBtn.disabled = files.length === 0;
        rotatorClearBtn.style.display = files.length > 0 ? 'inline-flex' : 'none';
        setStatus('rotator-status', '');
        rotatorResults.innerHTML = '';
      }
    }
  );

  rotatorClearBtn.addEventListener('click', () => rotatorFileHandler.clear());

  rotatorBtn.addEventListener('click', async () => {
    if (rotatorFileHandler.files.length === 0) return;

    const angle = parseInt(rotatorAngleSelect.value, 10);
    const flipH = rotatorFlipH.checked;
    const flipV = rotatorFlipV.checked;
    const format = rotatorFormatSelect.value;

    setStatus('rotator-status', 'Processing rotations...', 'info');
    rotatorResults.innerHTML = '';
    const processedResults = [];

    try {
      for (const file of rotatorFileHandler.files) {
        const res = await ImageProcessor.rotate(file, { angle, flipH, flipV, format });
        processedResults.push(res);
        rotatorResults.appendChild(createResultCard(res));
      }

      setStatus('rotator-status', `Successfully rotated/flipped ${processedResults.length} image(s).`, 'success');

      if (processedResults.length > 1) {
        const zipBtnWrapper = document.createElement('div');
        zipBtnWrapper.style.gridColumn = '1 / -1';
        zipBtnWrapper.style.marginTop = '1rem';

        const zipBtn = document.createElement('button');
        zipBtn.className = 'btn';
        zipBtn.textContent = 'Download All as ZIP';
        zipBtn.addEventListener('click', () => {
          ZipHandler.createAndDownloadZip(processedResults, 'rotated_images.zip');
        });

        zipBtnWrapper.appendChild(zipBtn);
        rotatorResults.prepend(zipBtnWrapper);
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
  let currentFaviconGeneratedAssets = [];

  const loadFaviconFile = async (file) => {
    if (!Core.isValidImageType(file)) {
      setStatus('favicon-status', 'Unsupported file format.', 'error');
      return;
    }
    try {
      currentFaviconFile = file;
      const img = await Core.loadImage(file);
      faviconPreviewImg.src = img.src;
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
    currentFaviconFile = null;
    currentFaviconGeneratedAssets = [];
    faviconWorkspace.style.display = 'none';
    faviconDropzone.style.display = 'flex';
    setStatus('favicon-status', '');
  });

  faviconGenerateBtn.addEventListener('click', async () => {
    if (!currentFaviconFile) return;

    setStatus('favicon-status', 'Generating favicon assets...', 'info');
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

  faviconDownloadZip.addEventListener('click', () => {
    if (currentFaviconGeneratedAssets.length > 0) {
      ZipHandler.createAndDownloadZip(currentFaviconGeneratedAssets, 'favicons.zip');
    }
  });
});
