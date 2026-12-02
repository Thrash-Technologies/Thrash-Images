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

    items.forEach(item => {
      zip.file(item.name, item.blob);
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    Core.downloadBlob(zipBlob, zipFilename);
  }
};
