<div align="left">

# Thrash Image Tools
**Local-first browser-based image utilities with zero file uploads.**

[![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-fed001?style=for-the-badge&logo=github&logoColor=1a1a00)](https://github.com/Thrash-Technologies/Thrash-Images)
[![License](https://img.shields.io/badge/License-GPL_3.0-2d2d2d?style=for-the-badge&logo=gnu&logoColor=fed001)](LICENSE)
[![Vanilla JS](https://img.shields.io/badge/Vanilla_JS-fed001?style=for-the-badge&logo=javascript&logoColor=1a1a00)](index.html)

</div>

## Preview

<p align="center">
  <img src="preview/converter.png" width="48%" alt="Format Converter">
  <img src="preview/cropper.png" width="48%" alt="Image Cropper">
</p>

> Clean dark-and-gold interface providing five essential image tools directly inside the browser.

## Features

* **Format conversion:** Convert PNG, JPEG, WebP, and BMP images to PNG, JPEG or WebP with quality and background color settings. A damaged file does not stop the rest of a batch.
* **Batch resizer:** Resize single or multiple images using custom exact dimensions or scaling percentages while preserving aspect ratios.
* **Interactive cropper:** Starts with the full image selected, then crop precisely with freeform or standard aspect ratio presets (1:1, 4:3, 3:2, 16:9, 9:16). The selection keeps its relative position when the window resizes and stays inside the image.
* **Rotator & Flipper:** Rotate and flip one or many images by 90°, 180°, 270° or free angle; each result can be downloaded individually or all together as a ZIP.
* **Favicon generator:** Generate a complete website icon asset package, multi-frame `.ico`, manifest, and HTML headers.

## Shortcuts

Drop files anywhere on the page or paste them.

| Shortcut | Action |
| --- | --- |
| `Ctrl+O` | Choose files |
| `Ctrl+V` | Paste copied files or a screenshot |
| `Ctrl+Enter` | Run the active tool, also while typing in a field |

On macOS use `Cmd` instead of `Ctrl`.

## GitHub Pages ready

No build step required. Every dependency is bundled locally (JSZip in `js/vendor/`), so conversions, resizing, cropping, rotation and favicon packaging work from a static host with no server or CDN. After the first visit the app also works offline.

## Installation

```bash
# 1. Clone repository
git clone https://github.com/Thrash-Technologies/Thrash-Images.git

# 2. Navigate to directory
cd Thrash-Images

# 3. Serve locally
python3 -m http.server 8080
```

## Project structure

```
Thrash-Images/
├── index.html                 # Single-page application markup and styles
├── README.md                  # Project documentation
├── LICENSE                    # GPL-3.0 license
├── manifest.json              # Web app manifest
├── sw.js                      # Offline copy of the app, never your images
├── preview/                   # README screenshots
├── css/
│   └── shell.css              # Header, tabs and drop zone shared by all Thrash tools
└── js/
    ├── core.js                # Core utility functions
    ├── file-handler.js        # File drop & list management
    ├── image-processor.js     # Canvas image filters & transforms
    ├── cropper.js             # Interactive crop controller
    ├── favicon-generator.js   # Favicon package builder
    ├── zip-handler.js         # JSZip archive generator
    ├── app.js                 # UI wiring & event listeners
    ├── shell.js               # Page-wide drop, paste and shortcuts, shared
    └── vendor/
        └── jszip.min.js       # Bundled JSZip library
```

> Options and the active tool are remembered in local storage. All image operations run entirely on client-side memory with zero server uploads.

## License

GPL-3.0 © [Thrash Tech](https://github.com/Thrash-Technologies)

## Privacy

[![No Uploads](https://img.shields.io/badge/Uploads-None-fed001?style=for-the-badge&logo=shield&logoColor=1a1a00)](index.html)

## Connect

[![GitHub](https://img.shields.io/badge/GitHub-Thrash_Tech-2d2d2d?style=for-the-badge&logo=github&logoColor=fed001)](https://github.com/Thrash-Technologies)
