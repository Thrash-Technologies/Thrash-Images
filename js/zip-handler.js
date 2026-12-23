/**
 * Zip Handler for bundling batch outputs into a single ZIP download using JSZip
 */
const ZipHandler = {
  /**
   * Package items into a ZIP file and trigger download
   * @param {Array<{blob: Blob, name: string}>} items
   * @param {string} zipFilename
   */
  async createAndDownloadZip(items, zipFilename = 'processed_images.zip') {
    if (typeof JSZip === 'undefined') {
      throw new Error('JSZip library is not loaded');
    }

    const zip = new JSZip();

    // photo.png and photo.jpg can both become photo.webp: number repeats so none is lost.
    const used = new Set();
    items.forEach(item => {
      const dot = item.name.lastIndexOf('.');
      const stem = dot > 0 ? item.name.slice(0, dot) : item.name;
      const ext = dot > 0 ? item.name.slice(dot) : '';
      let name = item.name;
      for (let n = 2; used.has(name.toLowerCase()); n++) name = `${stem}-${n}${ext}`;
      used.add(name.toLowerCase());
      zip.file(name, item.blob);
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    Core.downloadBlob(zipBlob, zipFilename);
  }
};
