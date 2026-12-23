/**
 * Favicon Generator Module - Generates 16x16, 32x32, 48x48, 180x180, 192x192, 512x512, ICO, manifest & HTML
 */
const FaviconGenerator = {
  SIZES: [
    { name: 'favicon-16x16.png', size: 16 },
    { name: 'favicon-32x32.png', size: 32 },
    { name: 'favicon-48x48.png', size: 48 },
    { name: 'apple-touch-icon.png', size: 180 },
    { name: 'android-chrome-192x192.png', size: 192 },
    { name: 'android-chrome-512x512.png', size: 512 }
  ],

  async generate(file, options = {}) {
    const { cropSquare = true } = options;
    const { img, url: sourceUrl } = await Core.loadImage(file);

    try {
      // Determine square crop bounds
      let srcX = 0, srcY = 0, srcW = img.naturalWidth, srcH = img.naturalHeight;
      if (cropSquare && srcW !== srcH) {
        const minDim = Math.min(srcW, srcH);
        srcX = Math.round((srcW - minDim) / 2);
        srcY = Math.round((srcH - minDim) / 2);
        srcW = minDim;
        srcH = minDim;
      }

      const generatedAssets = [];
      const icoFrames = []; // for 16, 32, 48

      // Generate individual PNG sizes
      for (const spec of this.SIZES) {
        const canvas = document.createElement('canvas');
        canvas.width = spec.size;
        canvas.height = spec.size;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Fit the source inside the icon; a non-square source gets transparent edges, not distortion.
        const fit = spec.size / Math.max(srcW, srcH);
        const drawW = srcW * fit;
        const drawH = srcH * fit;
        ctx.drawImage(img, srcX, srcY, srcW, srcH, (spec.size - drawW) / 2, (spec.size - drawH) / 2, drawW, drawH);

        const blob = await new Promise((resolve) => {
          canvas.toBlob((b) => resolve(b), 'image/png');
        });

        const arrayBuffer = await blob.arrayBuffer();

        generatedAssets.push({
          name: spec.name,
          blob,
          size: spec.size,
          width: spec.size,
          height: spec.size,
          fileSize: blob.size,
          url: URL.createObjectURL(blob),
          arrayBuffer
        });

        if ([16, 32, 48].includes(spec.size)) {
          icoFrames.push({ size: spec.size, arrayBuffer: new Uint8Array(arrayBuffer) });
        }
      }

      // Generate favicon.ico binary from 16, 32, 48 PNG frames
      const icoBlob = this.buildIcoBlob(icoFrames);
      generatedAssets.unshift({
        name: 'favicon.ico',
        blob: icoBlob,
        size: 32,
        width: 32,
        height: 32,
        fileSize: icoBlob.size,
        url: URL.createObjectURL(icoBlob)
      });

      // Generate site.webmanifest
      const manifestContent = JSON.stringify({
        name: "My Website",
        short_name: "Website",
        icons: [
          { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" }
        ],
        theme_color: "#ffffff",
        background_color: "#ffffff",
        display: "standalone"
      }, null, 2);

      const manifestBlob = new Blob([manifestContent], { type: 'application/manifest+json' });
      generatedAssets.push({
        name: 'site.webmanifest',
        blob: manifestBlob,
        fileSize: manifestBlob.size,
        url: URL.createObjectURL(manifestBlob),
        isText: true,
        text: manifestContent
      });

      // HTML Snippet
      const htmlSnippet = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="manifest" href="/site.webmanifest">`;

      return {
        assets: generatedAssets,
        htmlSnippet
      };
    } finally {
      Core.revokeObjectUrl(sourceUrl);
    }
  },

  /**
   * Constructs an ICO binary file containing PNG frames
   */
  buildIcoBlob(frames) {
    const numImages = frames.length;
    const headerSize = 6;
    const dirEntrySize = 16;
    const dataOffsetStart = headerSize + (dirEntrySize * numImages);

    let totalDataSize = 0;
    frames.forEach(f => totalDataSize += f.arrayBuffer.length);

    const buffer = new Uint8Array(dataOffsetStart + totalDataSize);
    const view = new DataView(buffer.buffer);

    // ICO Header
    view.setUint16(0, 0, true); // Reserved
    view.setUint16(2, 1, true); // Type 1 = ICO
    view.setUint16(4, numImages, true); // Number of images

    let currentOffset = dataOffsetStart;

    frames.forEach((frame, idx) => {
      const entryOffset = headerSize + (idx * dirEntrySize);
      const dataLen = frame.arrayBuffer.length;

      buffer[entryOffset] = frame.size >= 256 ? 0 : frame.size; // Width
      buffer[entryOffset + 1] = frame.size >= 256 ? 0 : frame.size; // Height
      buffer[entryOffset + 2] = 0; // Palette count
      buffer[entryOffset + 3] = 0; // Reserved
      view.setUint16(entryOffset + 4, 1, true); // Planes
      view.setUint16(entryOffset + 6, 32, true); // Bits per pixel
      view.setUint32(entryOffset + 8, dataLen, true); // Data size
      view.setUint32(entryOffset + 12, currentOffset, true); // Data offset

      buffer.set(frame.arrayBuffer, currentOffset);
      currentOffset += dataLen;
    });

    return new Blob([buffer], { type: 'image/x-icon' });
  }
};
