/**
 * File Handler component for managing file drops, selection, and list state
 */
class FileHandler {
  constructor(dropzoneEl, inputEl, listEl, options = {}) {
    this.dropzoneEl = dropzoneEl;
    this.inputEl = inputEl;
    this.listEl = listEl;
    this.options = {
      multiple: options.multiple !== false,
      onFilesChanged: options.onFilesChanged || (() => {}),
      onFileAdded: options.onFileAdded || (() => {})
    };
    this.files = [];
    this.init();
  }

  init() {
    if (!this.dropzoneEl || !this.inputEl) return;

    // Click dropzone to open file picker
    this.dropzoneEl.addEventListener('click', () => this.inputEl.click());

    // File input change
    this.inputEl.addEventListener('change', (e) => {
      this.handleFiles(e.target.files);
      this.inputEl.value = ''; // Reset input selection
    });

    // Drag & drop events
    ['dragenter', 'dragover'].forEach(eventName => {
      this.dropzoneEl.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.dropzoneEl.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(eventName => {
      this.dropzoneEl.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.dropzoneEl.classList.remove('dragover');
      });
    });

    this.dropzoneEl.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      if (dt && dt.files) {
        this.handleFiles(dt.files);
      }
    });
  }

  handleFiles(fileList) {
    const validFiles = Array.from(fileList).filter(file => {
      if (!Core.isValidImageType(file)) {
        alert(`Unsupported format for file: ${file.name}. Only PNG, JPG, WebP, and BMP are supported.`);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    if (!this.options.multiple) {
      this.files = [validFiles[0]];
    } else {
      // Append unique files by name & size
      validFiles.forEach(file => {
        const exists = this.files.some(f => f.name === file.name && f.size === file.size);
        if (!exists) {
          this.files.push(file);
        }
      });
    }

    this.render();
    this.options.onFilesChanged(this.files);
  }

  removeFile(index) {
    this.files.splice(index, 1);
    this.render();
    this.options.onFilesChanged(this.files);
  }

  clear() {
    this.files = [];
    this.render();
    this.options.onFilesChanged(this.files);
  }

  render() {
    if (!this.listEl) return;
    this.listEl.innerHTML = '';

    if (this.files.length === 0) {
      return;
    }

    this.files.forEach((file, idx) => {
      const item = document.createElement('div');
      item.className = 'file-item';

      const info = document.createElement('div');
      info.className = 'file-info';

      const name = document.createElement('div');
      name.className = 'file-name';
      name.textContent = file.name;

      const meta = document.createElement('div');
      meta.className = 'file-meta';
      meta.textContent = `${Core.formatBytes(file.size)} • ${file.type || 'image'}`;

      info.appendChild(name);
      info.appendChild(meta);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'file-remove';
      removeBtn.innerHTML = '✕';
      removeBtn.title = 'Remove file';
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeFile(idx);
      });

      item.appendChild(info);
      item.appendChild(removeBtn);
      this.listEl.appendChild(item);
    });
  }
}
