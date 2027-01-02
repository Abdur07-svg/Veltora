const App = (() => {

  const TOOLS_DATA = [
    {
      id: 'pvc-card-maker',
      name: 'PVC Card Maker',
      category: ['pdf', 'image', 'edit'],
      desc: 'Extract PAN, Aadhaar, Voter ID and Ayushman cards from PDFs or images, adjust cropping, and prepare print-ready PVC card layouts.',
      icon: 'credit-card',
      badge: 'CR80 Studio',
      accepts: ['.pdf', 'application/pdf', 'image/*']
    },
    {
      id: 'passport-photo-maker',
      name: 'Passport Photo Maker',
      category: ['image', 'edit'],
      desc: 'Create 300 DPI passport & visa photo print sheets with custom size presets, background replacement, and automatic grid layout.',
      icon: 'passport-photo',
      badge: 'New',
      accepts: ['image/jpeg', 'image/png', 'image/webp', '.jpg', '.jpeg', '.png', '.webp']
    },
    {
      id: 'pdf-compressor',
      name: 'PDF Compressor',
      category: ['pdf', 'compress'],
      desc: 'Reduce PDF file size while preserving document quality. Choose Low, Medium or High compression.',
      icon: 'compress-pdf',
      badge: 'Popular',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'image-compressor',
      name: 'Image Compressor',
      category: ['image', 'compress'],
      desc: 'Compress JPG, PNG, and WebP images with custom quality slider, aspect ratio lock & live preview.',
      icon: 'compress-img',
      badge: 'Real-time',
      accepts: ['image/*']
    },
    {
      id: 'pdf-to-jpg',
      name: 'PDF to JPG',
      category: ['pdf', 'convert'],
      desc: 'Render PDF pages into high-resolution JPG images. Download single pages or all in a ZIP archive.',
      icon: 'pdf-to-img',
      badge: 'High DPI',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-to-png',
      name: 'PDF to PNG',
      category: ['pdf', 'convert'],
      desc: 'Convert PDF pages into crystal clear, lossless PNG images with selective page extraction.',
      icon: 'pdf-to-img',
      badge: 'Lossless',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'jpg-to-png',
      name: 'JPG to PNG',
      category: ['image', 'convert'],
      desc: 'Transform JPEG photos into crisp PNG files with high visual fidelity and zero quality degradation.',
      icon: 'convert-img',
      badge: null,
      accepts: ['image/jpeg', '.jpg', '.jpeg']
    },
    {
      id: 'png-to-jpg',
      name: 'PNG to JPG',
      category: ['image', 'convert'],
      desc: 'Convert PNG images to compact JPGs with custom background color picker for transparent areas.',
      icon: 'convert-img',
      badge: null,
      accepts: ['image/png', '.png']
    },
    {
      id: 'jpg-to-pdf',
      name: 'JPG to PDF',
      category: ['image', 'pdf', 'convert'],
      desc: 'Combine multiple JPG photos into a single PDF. Reorder pages, set A4/Letter size & margins.',
      icon: 'img-to-pdf',
      badge: 'Multi-Page',
      accepts: ['image/jpeg', '.jpg', '.jpeg']
    },
    {
      id: 'png-to-pdf',
      name: 'PNG to PDF',
      category: ['image', 'pdf', 'convert'],
      desc: 'Convert PNG graphics and transparent artwork into a clean PDF document with custom margins.',
      icon: 'img-to-pdf',
      badge: null,
      accepts: ['image/png', '.png']
    },
    {
      id: 'image-resizer',
      name: 'Image Resizer',
      category: ['image', 'edit'],
      desc: 'Resize images by exact pixel dimensions or percentages with aspect ratio lock and batch output.',
      icon: 'resize-img',
      badge: 'Batch',
      accepts: ['image/*']
    },
    {
      id: 'image-converter',
      name: 'Image Converter',
      category: ['image', 'convert'],
      desc: 'Universal image converter for JPG, PNG, WebP, SVG, GIF and BMP formats with instant ZIP download.',
      icon: 'convert-img',
      badge: 'Universal',
      accepts: ['image/*']
    },
    {
      id: 'pdf-extractor',
      name: 'PDF Page Extractor',
      category: ['pdf', 'edit'],
      desc: 'Visual thumbnail viewer to select and extract specific pages into an entirely new PDF file.',
      icon: 'extract-pdf',
      badge: 'Visual',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-merger',
      name: 'PDF Merger',
      category: ['pdf', 'edit'],
      desc: 'Merge multiple PDF documents into one single file. Drag and drop to arrange page order.',
      icon: 'merge-pdf',
      badge: 'Fast',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-splitter',
      name: 'PDF Splitter',
      category: ['pdf', 'edit'],
      desc: 'Split PDFs by custom page ranges (e.g. 1-3, 5) or split into individual single-page files.',
      icon: 'split-pdf',
      badge: 'Ranges',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-rotate',
      name: 'PDF Rotate',
      category: ['pdf', 'edit'],
      desc: 'Rotate specific PDF pages or all pages 90°, 180° or 270° with live thumbnail preview.',
      icon: 'rotate-pdf',
      badge: 'Visual',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-delete-pages',
      name: 'PDF Delete Pages',
      category: ['pdf', 'edit'],
      desc: 'Click to select and delete unwanted pages from PDF documents with instant preview.',
      icon: 'delete-pdf',
      badge: 'Organize',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-reorder-pages',
      name: 'PDF Reorder Pages',
      category: ['pdf', 'edit'],
      desc: 'Drag and drop page thumbnails to rearrange and sort PDF pages effortlessly.',
      icon: 'reorder-pdf',
      badge: 'Drag & Drop',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-watermark',
      name: 'PDF Watermark',
      category: ['pdf', 'edit'],
      desc: 'Add custom text or image logo watermarks to PDF pages with opacity and angle controls.',
      icon: 'watermark-pdf',
      badge: 'Custom',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-page-number',
      name: 'PDF Page Number',
      category: ['pdf', 'edit'],
      desc: 'Add clean page numbers and headers/footers with custom formats and positioning.',
      icon: 'number-pdf',
      badge: 'Format',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-protect',
      name: 'PDF Protect',
      category: ['pdf', 'security'],
      desc: 'Encrypt PDF files with strong password protection and optional permission restrictions.',
      icon: 'protect-pdf',
      badge: '128-bit',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-metadata-editor',
      name: 'PDF Metadata Editor',
      category: ['pdf', 'edit', 'security'],
      desc: 'View, edit, or strip PDF document title, author, subject, and keyword metadata.',
      icon: 'metadata-pdf',
      badge: 'Privacy',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-to-word',
      name: 'PDF to Word',
      category: ['pdf', 'convert'],
      desc: 'Convert normal and scanned PDF files into editable Microsoft Word (.docx) documents directly in your browser using local OCR.',
      icon: 'pdf-to-img',
      badge: 'OCR + DOCX',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-to-text',
      name: 'PDF to Text',
      category: ['pdf', 'convert'],
      desc: 'Extract clean selectable text from PDF documents with instant copy & .txt download.',
      icon: 'text-pdf',
      badge: 'Extract',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-crop',
      name: 'PDF Crop',
      category: ['pdf', 'edit'],
      desc: 'Trim margins or custom crop PDF pages with visual bounding box preview.',
      icon: 'crop-pdf',
      badge: 'Lossless',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'pdf-grayscale',
      name: 'PDF Grayscale',
      category: ['pdf', 'convert', 'edit'],
      desc: 'Convert color PDF documents into clean, ink-saving monochrome & grayscale files.',
      icon: 'grayscale-pdf',
      badge: 'Ink Saver',
      accepts: ['.pdf', 'application/pdf']
    },
    {
      id: 'image-cropper',
      name: 'Image Cropper',
      category: ['image', 'edit'],
      desc: 'Crop photos with standard aspect ratios (1:1, 16:9, 4:3, 9:16) or custom dimensions.',
      icon: 'crop-img',
      badge: 'Interactive',
      accepts: ['image/*']
    },
    {
      id: 'image-rotate',
      name: 'Image Rotate',
      category: ['image', 'edit'],
      desc: 'Rotate photos 90° CW/CCW, 180°, or fine-tune with custom angle slider.',
      icon: 'rotate-img',
      badge: 'Precise',
      accepts: ['image/*']
    },
    {
      id: 'image-flip',
      name: 'Image Flip',
      category: ['image', 'edit'],
      desc: 'Mirror photos horizontally or flip vertically with instant live preview.',
      icon: 'flip-img',
      badge: 'Mirror',
      accepts: ['image/*']
    },
    {
      id: 'image-watermark',
      name: 'Image Watermark',
      category: ['image', 'edit'],
      desc: 'Stamp text or logo watermarks onto photos with transparency and tile effects.',
      icon: 'watermark-img',
      badge: 'Branding',
      accepts: ['image/*']
    },
    {
      id: 'image-metadata-remover',
      name: 'Image Metadata Remover',
      category: ['image', 'security'],
      desc: 'Strip EXIF, GPS location tags, and device metadata from photos for 100% privacy.',
      icon: 'exif-img',
      badge: '100% Privacy',
      accepts: ['image/*']
    },
    {
      id: 'image-grayscale',
      name: 'Image Grayscale',
      category: ['image', 'edit', 'convert'],
      desc: 'Convert photos to crisp black & white grayscale with adjustable contrast and brightness.',
      icon: 'grayscale-img',
      badge: 'B&W',
      accepts: ['image/*']
    },
    {
      id: 'image-to-base64',
      name: 'Image to Base64',
      category: ['image', 'convert'],
      desc: 'Convert image files to Base64 strings, Data URIs, HTML <img> tags, and CSS background snippets.',
      icon: 'base64-img',
      badge: 'Data URI',
      accepts: ['image/*']
    },
    {
      id: 'base64-to-image',
      name: 'Base64 to Image',
      category: ['image', 'convert'],
      desc: 'Decode Base64 strings or Data URIs back into PNG, JPG, or WebP image files.',
      icon: 'img-base64',
      badge: 'Decoder',
      accepts: ['.txt', 'text/plain']
    },
    {
      id: 'image-color-picker',
      name: 'Image Color Picker',
      category: ['image', 'edit'],
      desc: 'Sample colors from images with a zoom loupe magnifier, HEX/RGB/HSL codes, and custom palette history.',
      icon: 'color-picker-img',
      badge: 'Eyedropper',
      accepts: ['image/*']
    },
    {
      id: 'image-preview-tool',
      name: 'Image Preview Tool',
      category: ['image', 'edit'],
      desc: 'Inspect images with zoom, pan, rotation, aspect ratio analyzer, and dimension details.',
      icon: 'preview-img',
      badge: 'Inspector',
      accepts: ['image/*']
    },
    {
      id: 'webp-to-jpg',
      name: 'WebP to JPG',
      category: ['image', 'convert'],
      desc: 'Convert modern WebP images into universally compatible JPEG photos.',
      icon: 'convert-img',
      badge: null,
      accepts: ['image/webp', '.webp']
    },
    {
      id: 'webp-to-png',
      name: 'WebP to PNG',
      category: ['image', 'convert'],
      desc: 'Convert WebP images into lossless PNG format with transparent alpha preserved.',
      icon: 'convert-img',
      badge: null,
      accepts: ['image/webp', '.webp']
    },
    {
      id: 'jpg-to-webp',
      name: 'JPG to WebP',
      category: ['image', 'convert'],
      desc: 'Convert JPEG photos into lightweight WebP format for fast web page loading.',
      icon: 'convert-img',
      badge: 'Web Ready',
      accepts: ['image/jpeg', '.jpg', '.jpeg']
    },
    {
      id: 'png-to-webp',
      name: 'PNG to WebP',
      category: ['image', 'convert'],
      desc: 'Convert PNG graphics into modern WebP format with preserved transparency and smaller file size.',
      icon: 'convert-img',
      badge: 'Web Ready',
      accepts: ['image/png', '.png']
    },
    {
      id: 'gif-to-jpg',
      name: 'GIF to JPG',
      category: ['image', 'convert'],
      desc: 'Extract still image from GIF into a high-quality JPG image.',
      icon: 'convert-img',
      badge: null,
      accepts: ['image/gif', '.gif']
    },
    {
      id: 'gif-to-png',
      name: 'GIF to PNG',
      category: ['image', 'convert'],
      desc: 'Convert GIF frames into crisp transparent PNG graphics.',
      icon: 'convert-img',
      badge: null,
      accepts: ['image/gif', '.gif']
    },
    {
      id: 'bmp-to-jpg',
      name: 'BMP to JPG',
      category: ['image', 'convert'],
      desc: 'Convert uncompressed bitmap BMP images into compact JPEG photos.',
      icon: 'convert-img',
      badge: null,
      accepts: ['image/bmp', '.bmp']
    },
    {
      id: 'bmp-to-png',
      name: 'BMP to PNG',
      category: ['image', 'convert'],
      desc: 'Convert raw BMP files into lossless and sharp PNG graphics.',
      icon: 'convert-img',
      badge: null,
      accepts: ['image/bmp', '.bmp']
    },
    {
      id: 'svg-to-png',
      name: 'SVG to PNG',
      category: ['image', 'convert'],
      desc: 'Rasterize vector SVG files into crisp high-resolution PNG images.',
      icon: 'convert-img',
      badge: 'Vector',
      accepts: ['image/svg+xml', '.svg']
    },
    {
      id: 'svg-to-jpg',
      name: 'SVG to JPG',
      category: ['image', 'convert'],
      desc: 'Convert vector SVG illustrations into standard JPEG image files.',
      icon: 'convert-img',
      badge: 'Vector',
      accepts: ['image/svg+xml', '.svg']
    },
    {
      id: 'zip-creator',
      name: 'ZIP File Creator',
      category: ['file', 'compress', 'edit'],
      desc: 'Combine multiple files or folders into a single compressed ZIP archive with adjustable compression level.',
      icon: 'zip-creator',
      badge: 'Multi-File',
      accepts: ['*/*']
    },
    {
      id: 'zip-extractor',
      name: 'ZIP File Extractor',
      category: ['file', 'edit'],
      desc: 'Unpack and inspect ZIP archives directly in your browser. Preview files, extract individually or download all.',
      icon: 'zip-extractor',
      badge: 'Unzip',
      accepts: ['.zip', 'application/zip', 'application/x-zip-compressed']
    },
    {
      id: 'file-analyzer',
      name: 'File Size Analyzer',
      category: ['file', 'security'],
      desc: 'Analyze exact file metrics: byte size, MIME type, format details, and generate SHA-256 cryptographic checksums.',
      icon: 'file-analyzer',
      badge: 'SHA-256',
      accepts: ['*/*']
    },
    {
      id: 'file-previewer',
      name: 'Universal File Previewer',
      category: ['file', 'edit'],
      desc: 'Instant multi-format file inspector for PDF pages, images, text documents, source code, and JSON.',
      icon: 'file-previewer',
      badge: 'Multi-Format',
      accepts: ['*/*']
    },
    {
      id: 'file-renamer',
      name: 'Batch File Renamer',
      category: ['file', 'edit'],
      desc: 'Batch rename files with custom prefixes, suffixes, search & replace patterns, numbering, and casing transforms.',
      icon: 'file-renamer',
      badge: 'Batch',
      accepts: ['*/*']
    },
    {
      id: 'batch-processor',
      name: 'Batch File Processor',
      category: ['file', 'convert', 'compress', 'edit'],
      desc: 'Apply actions (image compression, conversion, bulk renaming, ZIP archiving) to multiple files at once.',
      icon: 'batch-processor',
      badge: 'Multi-Action',
      accepts: ['*/*']
    },
    {
      id: 'download-all-zip',
      name: 'Download All as ZIP',
      category: ['file', 'compress'],
      desc: 'Bundle any collection of files into a single instant ZIP package with custom archive naming.',
      icon: 'download-all-zip',
      badge: 'Bundle',
      accepts: ['*/*']
    },
    {
      id: 'qr-generator',
      name: 'QR Code Generator',
      category: ['file', 'edit'],
      desc: 'Generate customized scannable QR codes for URLs, text, images & PDFs with colors, patterns, and center logo.',
      icon: 'qr-generator',
      badge: 'Studio',
      accepts: ['*/*']
    },
    {
      id: 'ocr-scanner',
      name: 'OCR Scanner',
      category: ['pdf', 'image', 'convert'],
      desc: 'Extract editable text from images (JPG, PNG, WebP) and scanned PDFs locally using English, Bengali, and Hindi OCR.',
      icon: 'pdf-to-img',
      badge: 'Local OCR',
      accepts: ['image/jpeg', 'image/png', 'image/webp', '.pdf', 'application/pdf']
    },
    {
      id: 'photo-signature-resizer',
      name: 'Photo & Signature Resizer',
      category: ['image', 'edit', 'compress'],
      desc: 'Resize & compress photos and signatures to exact pixels, mm/in, DPI, and target KB limits for application forms.',
      icon: 'resize-img',
      badge: 'Target KB',
      accepts: ['image/jpeg', 'image/png', 'image/webp', '.jpg', '.jpeg', '.png', '.webp']
    },
    {
      id: 'json-formatter',
      name: 'JSON Formatter & Validator',
      category: ['utility'],
      desc: 'Format, minify, validate, and inspect JSON with line/column error details and full Unicode/Bengali support.',
      icon: 'file-info',
      badge: 'Offline',
      accepts: ['.json', 'application/json', 'text/plain']
    },
    {
      id: 'color-palette-generator',
      name: 'Color Palette Generator',
      category: ['image', 'utility'],
      desc: 'Generate harmonious color palettes, extract dominant colors from images, and export CSS, JSON, or PNG swatches.',
      icon: 'image-color-picker',
      badge: 'Studio',
      accepts: ['image/*']
    },
    {
      id: 'invoice-generator',
      name: 'Invoice Generator',
      category: ['pdf', 'utility'],
      desc: 'Create professional GST-ready invoices (CGST/SGST/IGST) with logo, discounts, live preview, print & PDF export.',
      icon: 'img-to-pdf',
      badge: 'GST Ready',
      accepts: []
    },
    {
      id: 'image-to-pdf',
      name: 'Image to PDF',
      category: ['image', 'pdf', 'convert'],
      desc: 'Convert JPG, PNG, and WebP photos into a PDF with built-in crop, rotate, flip, adjustments, filters, and page layouts.',
      icon: 'img-to-pdf',
      badge: 'New',
      accepts: ['image/*']
    },
    {
      id: 'password-generator',
      name: 'Password Generator',
      category: ['security'],
      desc: 'Generate strong, unbiased random passwords (4–128 chars) locally using Web Crypto CSPRNG.',
      icon: 'password-generator',
      badge: 'CSPRNG',
      accepts: []
    },
    {
      id: 'password-strength-checker',
      name: 'Password Strength Checker',
      category: ['security'],
      desc: 'Estimate entropy, detect weak patterns, sequences, repeats, and common passwords privately.',
      icon: 'password-strength-checker',
      badge: 'Local',
      accepts: []
    },
    {
      id: 'passphrase-generator',
      name: 'Passphrase Generator',
      category: ['security'],
      desc: 'Create memorable multi-word passphrases from a bundled 512-word offline list with entropy meter.',
      icon: 'passphrase-generator',
      badge: 'Offline',
      accepts: []
    },
    {
      id: 'pin-generator',
      name: 'PIN Generator',
      category: ['security'],
      desc: 'Generate single or bulk numeric PINs with rules to block repeated digits and sequences.',
      icon: 'pin-generator',
      badge: 'CSPRNG',
      accepts: []
    },
    {
      id: 'random-token-generator',
      name: 'Random Token Generator',
      category: ['security'],
      desc: 'Generate cryptographically strong Hex, Base64URL, or alphanumeric API keys and tokens.',
      icon: 'random-token-generator',
      badge: 'Dev',
      accepts: []
    },
    {
      id: 'text-encryptor',
      name: 'Text Encryptor',
      category: ['security'],
      desc: 'Encrypt sensitive notes or messages locally using AES-256-GCM and PBKDF2-SHA256.',
      icon: 'text-encryptor',
      badge: 'AES-256',
      accepts: []
    },
    {
      id: 'text-decryptor',
      name: 'Text Decryptor',
      category: ['security'],
      desc: 'Decrypt VELTORA1 AES-256-GCM encrypted text payloads locally with password verification.',
      icon: 'text-decryptor',
      badge: 'AES-256',
      accepts: ['.txt', 'text/plain']
    },
    {
      id: 'file-encryptor',
      name: 'File Encryptor',
      category: ['security'],
      desc: 'Encrypt files locally into authenticated .veltora containers with AES-256-GCM.',
      icon: 'file-encryptor',
      badge: 'AES-256',
      accepts: ['*/*']
    },
    {
      id: 'file-decryptor',
      name: 'File Decryptor',
      category: ['security'],
      desc: 'Decrypt .veltora AES-256-GCM containers locally and restore original files byte-for-byte.',
      icon: 'file-decryptor',
      badge: 'AES-256',
      accepts: ['.veltora', 'application/octet-stream']
    },
    {
      id: 'hash-generator',
      name: 'Hash Generator',
      category: ['security'],
      desc: 'Compute SHA-256, SHA-384, and SHA-512 digests for Unicode text or files with comparison.',
      icon: 'hash-generator',
      badge: 'SHA',
      accepts: ['*/*']
    },
    {
      id: 'file-checksum-verifier',
      name: 'File Checksum Verifier',
      category: ['security'],
      desc: 'Verify file integrity against a trusted SHA-256, SHA-384, or SHA-512 checksum locally.',
      icon: 'file-checksum-verifier',
      badge: 'Verify',
      accepts: ['*/*']
    },
    {
      id: 'hmac-generator',
      name: 'HMAC Generator & Verifier',
      category: ['security'],
      desc: 'Sign and verify HMAC-SHA-256, SHA-384, and SHA-512 signatures locally using Web Crypto.',
      icon: 'hmac-generator',
      badge: 'HMAC',
      accepts: []
    },
    {
      id: 'uuid-generator',
      name: 'UUID Generator',
      category: ['security'],
      desc: 'Generate single or bulk RFC 4122 UUID v4 identifiers (1–1000) with CSPRNG randomness.',
      icon: 'uuid-generator',
      badge: 'v4',
      accepts: []
    },
    {
      id: 'jwt-decoder',
      name: 'JWT Decoder',
      category: ['security'],
      desc: 'Inspect JWT header, payload, claims, and expiration locally without uploading tokens.',
      icon: 'jwt-decoder',
      badge: 'Decode',
      accepts: []
    },
    {
      id: 'totp-authenticator',
      name: 'TOTP Authenticator',
      category: ['security'],
      desc: 'Generate live RFC 6238 time-based OTP codes from Base32 secrets in session memory only.',
      icon: 'totp-authenticator',
      badge: '2FA',
      accepts: []
    },
    {
      id: 'certificate-decoder',
      name: 'Certificate Decoder',
      category: ['security'],
      desc: 'Parse PEM and DER X.509 certificates locally to inspect SANs, validity, keys & fingerprints.',
      icon: 'certificate-decoder',
      badge: 'X.509',
      accepts: ['.pem', '.crt', '.cer', '.der']
    },
    {
      id: 'barcode-generator',
      name: 'Barcode Generator',
      category: ['file', 'utility'],
      desc: 'Generate scannable Code 128, EAN-13, EAN-8, UPC-A, and Code 39 barcodes as PNG or SVG.',
      icon: 'barcode-generator',
      badge: 'Offline',
      accepts: []
    }
  ];

  const PRIMARY_CATEGORY_MAP = {
    // 01 — PDF Tools (9)
    'pdf-compressor': 'pdf',
    'pdf-merger': 'pdf',
    'pdf-splitter': 'pdf',
    'pdf-extractor': 'pdf',
    'pdf-page-number': 'pdf',
    'pdf-protect': 'pdf',
    'pdf-metadata-editor': 'pdf',
    'pdf-grayscale': 'pdf',
    'pdf-to-text': 'pdf',
    // 02 — Image Tools (10)
    'image-compressor': 'image',
    'image-resizer': 'image',
    'image-cropper': 'image',
    'image-rotate': 'image',
    'image-flip': 'image',
    'image-grayscale': 'image',
    'image-color-picker': 'image',
    'image-preview-tool': 'image',
    'image-metadata-remover': 'image',
    'photo-signature-resizer': 'image',
    // 03 — Convert (21)
    'image-converter': 'convert',
    'jpg-to-png': 'convert',
    'png-to-jpg': 'convert',
    'jpg-to-webp': 'convert',
    'png-to-webp': 'convert',
    'webp-to-jpg': 'convert',
    'webp-to-png': 'convert',
    'gif-to-jpg': 'convert',
    'gif-to-png': 'convert',
    'bmp-to-jpg': 'convert',
    'bmp-to-png': 'convert',
    'svg-to-png': 'convert',
    'svg-to-jpg': 'convert',
    'pdf-to-jpg': 'convert',
    'pdf-to-png': 'convert',
    'pdf-to-word': 'convert',
    'image-to-pdf': 'convert',
    'jpg-to-pdf': 'convert',
    'png-to-pdf': 'convert',
    'image-to-base64': 'convert',
    'base64-to-image': 'convert',
    // 04 — Edit & Organize (8)
    'pvc-card-maker': 'edit',
    'passport-photo-maker': 'edit',
    'pdf-reorder-pages': 'edit',
    'pdf-delete-pages': 'edit',
    'pdf-rotate': 'edit',
    'pdf-crop': 'edit',
    'pdf-watermark': 'edit',
    'image-watermark': 'edit',
    // 05 — Security & Privacy (15)
    'password-generator': 'security',
    'password-strength-checker': 'security',
    'passphrase-generator': 'security',
    'pin-generator': 'security',
    'random-token-generator': 'security',
    'text-encryptor': 'security',
    'text-decryptor': 'security',
    'file-encryptor': 'security',
    'file-decryptor': 'security',
    'hash-generator': 'security',
    'file-checksum-verifier': 'security',
    'hmac-generator': 'security',
    'jwt-decoder': 'security',
    'totp-authenticator': 'security',
    'certificate-decoder': 'security',
    // 06 — File & Utilities (13)
    'zip-creator': 'file',
    'zip-extractor': 'file',
    'file-analyzer': 'file',
    'file-previewer': 'file',
    'file-renamer': 'file',
    'batch-processor': 'file',
    'download-all-zip': 'file',
    'qr-generator': 'file',
    'ocr-scanner': 'file',
    'json-formatter': 'file',
    'color-palette-generator': 'file',
    'invoice-generator': 'file',
    'uuid-generator': 'file',
    'barcode-generator': 'file'
  };

  TOOLS_DATA.forEach((t) => {
    t.primaryCategory = PRIMARY_CATEGORY_MAP[t.id] || 'file';
  });

  const SEARCH_ALIASES = {
    'pvc-card-maker': 'pan epan aadhaar voter epic ayushman pmjay abha mmsby cr80 id card pvc print studio crop',
    'passport-photo-maker': 'passport visa photo id 35x45 2x2 background remove white blue a4 4r 5r print sheet 300 dpi',
    'pdf-compressor': 'reduce shrink pdf size smaller document kb mb',
    'image-compressor': 'reduce shrink photo image size kb quality web',
    'pdf-to-jpg': 'export render pdf pages jpeg photos',
    'pdf-to-png': 'export render pdf pages lossless png',
    'jpg-to-png': 'convert jpeg photo png',
    'png-to-jpg': 'convert png photo jpeg background',
    'jpg-to-pdf': 'photos images compile pdf',
    'png-to-pdf': 'screenshots graphics compile pdf',
    'image-resizer': 'dimensions width height pixels scale aspect ratio',
    'image-converter': 'format webp jpg png svg vector gif bmp png to svg jpg to svg',
    'pdf-extractor': 'extract select keep specific pages',
    'pdf-merger': 'combine join bind append pdfs',
    'pdf-splitter': 'divide separate cut pages ranges',
    'pdf-rotate': 'turn orientation 90 180 270 portrait landscape',
    'pdf-delete-pages': 'remove drop erase pages',
    'pdf-reorder-pages': 'sort rearrange move order pages',
    'pdf-watermark': 'stamp logo text confidential',
    'pdf-page-number': 'footer header numbering pagination',
    'pdf-protect': 'password lock encrypt security',
    'pdf-metadata-editor': 'author title subject keywords strip tags',
    'ocr-scanner': 'ocr scan extract text image pdf bengali bangla hindi english tesseract',
    'photo-signature-resizer': 'photo signature resize kb target dpi govt form passport exam upload',
    'json-formatter': 'json format pretty print minify validate lint syntax unicode',
    'color-palette-generator': 'color palette generator hex rgb hsl harmony monochromatic complementary analogous triadic tetradic dominant',
    'invoice-generator': 'invoice bill gst cgst sgst igst receipt pdf print business billing',
    'pdf-to-word': 'word docx doc ocr scanned editable bangla bengali hindi english convert text',
    'pdf-to-text': 'extract copy plain txt words',
    'pdf-crop': 'trim margins bounding box',
    'pdf-grayscale': 'black and white monochrome ink saver',
    'image-cropper': 'trim cut aspect ratio 1:1 16:9',
    'image-rotate': 'turn angle straighten',
    'image-flip': 'mirror horizontal vertical',
    'image-watermark': 'stamp brand text overlay',
    'image-metadata-remover': 'strip exif gps location camera privacy',
    'image-grayscale': 'black white monochrome contrast',
    'image-to-base64': 'data uri html css encode',
    'base64-to-image': 'decode string data uri',
    'image-color-picker': 'eyedropper hex rgb hsl loupe palette',
    'image-preview-tool': 'zoom pan inspect dimensions',
    'zip-creator': 'compress archive bundle folder',
    'zip-extractor': 'unzip unpack extract archive',
    'file-analyzer': 'sha256 hash checksum mime bytes size',
    'file-previewer': 'inspect view json code pdf text',
    'file-renamer': 'bulk rename prefix suffix replace numbering',
    'batch-processor': 'multiple bulk convert compress zip',
    'download-all-zip': 'bundle package zip',
    'qr-generator': 'qrcode barcode url svg png visual image art photo logo upi wifi',
    'image-to-pdf': 'photos signature crop editor a4 id card',
    'password-generator': 'password strong random generator csprng security credentials symbols bulk',
    'password-strength-checker': 'password strength entropy checker crack meter common pattern audit',
    'passphrase-generator': 'passphrase diceware words memorable security offline wordlist separator',
    'pin-generator': 'pin code numeric atm otp bulk digits sequence repeat',
    'random-token-generator': 'token secret api key hex base64url alphanumeric csprng uuid entropy',
    'text-encryptor': 'encrypt text message note aes gcm pbkdf2 password cipher veltora1',
    'text-decryptor': 'decrypt text message note aes gcm pbkdf2 password unlock veltora1',
    'file-encryptor': 'encrypt file vault container aes gcm pbkdf2 veltora lock',
    'file-decryptor': 'decrypt unlock file vault veltora aes gcm pbkdf2 restore',
    'hash-generator': 'hash digest sha256 sha384 sha512 text file compare integrity',
    'file-checksum-verifier': 'checksum verify sha256 sha384 sha512 match mismatch integrity',
    'hmac-generator': 'hmac sign verify secret key mac sha256 sha384 sha512 signature',
    'uuid-generator': 'uuid guid v4 random bulk rfc4122 csprng identifier',
    'jwt-decoder': 'jwt json web token decode header payload claims exp iat base64url',
    'totp-authenticator': 'totp 2fa otp authenticator base32 rfc6238 hotp sha1 sha256 sha512',
    'certificate-decoder': 'certificate x509 pem der ssl tls san fingerprint issuer subject decode',
    'barcode-generator': 'barcode code128 ean13 ean8 upca code39 label sku retail generator png svg'
  };

  const CATEGORY_LABELS = {
    all: 'All',
    pdf: 'PDF',
    image: 'Images',
    file: 'Files',
    compress: 'Compress',
    convert: 'Convert',
    edit: 'Edit & Organize',
    security: 'Privacy'
  };

  let activeToolId = null;
  let activeFilter = 'all';
  let activeCapability = '';
  let currentPage = 1;
  let showAllTools = false;
  const ITEMS_PER_PAGE = 12;

  function init() {
    setupTheme();
    setupToolModules();
    setupNavigation();
    updateDynamicFilterCounts();
    setupSearchAndFilters();
    setupCommandPalette();
    setupFeaturedTools();
    setupUniversalDropzone();
    setupModals();
    handleInitialRoute();

    window.addEventListener('hashchange', handleInitialRoute);

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCommandPalette();
      } else if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        openCommandPalette();
      }
    });
  }

  function setupToolModules() {
    if (window.ImageCompressor) ImageCompressor.init();
    if (window.ImageConverter) ImageConverter.init();
    if (window.ImageResizer) ImageResizer.init();
    if (window.PDFCompressor) PDFCompressor.init();
    if (window.PDFToImage) PDFToImage.init();
    if (window.ImageToPDF) ImageToPDF.init();
    if (window.PDFMerger) PDFMerger.init();
    if (window.PDFSplitter) PDFSplitter.init();
    if (window.PDFExtractor) PDFExtractor.init();
    if (window.PDFRotator) PDFRotator.init();
    if (window.PDFDeletePages) PDFDeletePages.init();
    if (window.PDFReorderPages) PDFReorderPages.init();
    if (window.PDFWatermark) PDFWatermark.init();
    if (window.PDFPageNumber) PDFPageNumber.init();
    if (window.PDFProtect) PDFProtect.init();
    if (window.PDFMetadataEditor) PDFMetadataEditor.init();
    if (window.PDFToWord) PDFToWord.init();
    if (window.PDFToText) PDFToText.init();
    if (window.PDFCrop) PDFCrop.init();
    if (window.PDFGrayscale) PDFGrayscale.init();
    if (window.ImageCropper) ImageCropper.init();
    if (window.ImageRotator) ImageRotator.init();
    if (window.ImageFlip) ImageFlip.init();
    if (window.ImageWatermark) ImageWatermark.init();
    if (window.ImageMetadataRemover) ImageMetadataRemover.init();
    if (window.ImageGrayscale) ImageGrayscale.init();
    if (window.ImageToBase64) ImageToBase64.init();
    if (window.Base64ToImage) Base64ToImage.init();
    if (window.ImageColorPicker) ImageColorPicker.init();
    if (window.ImagePreviewTool) ImagePreviewTool.init();
    if (window.ZipCreator) ZipCreator.init();
    if (window.ZipExtractor) ZipExtractor.init();
    if (window.FileAnalyzer) FileAnalyzer.init();
    if (window.FilePreviewer) FilePreviewer.init();
    if (window.FileRenamer) FileRenamer.init();
    if (window.BatchProcessor) BatchProcessor.init();
    if (window.PVCCardMaker) PVCCardMaker.init();
    if (window.OCRScanner) OCRScanner.init();
    if (window.PhotoSignatureResizer) PhotoSignatureResizer.init();
    if (window.JSONFormatter) JSONFormatter.init();
    if (window.ColorPaletteGenerator) ColorPaletteGenerator.init();
    if (window.InvoiceGenerator) InvoiceGenerator.init();
    if (window.PassportPhotoMaker) PassportPhotoMaker.init();
  }

  function setupTheme() {
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const savedTheme = localStorage.getItem('fileforge_theme') || 'light';

    applyTheme(savedTheme);

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', (e) => {
        const current = document.documentElement.getAttribute('data-theme') || 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        switchThemeSmoothly(next, themeToggleBtn, e);
      });
    }
  }

  function switchThemeSmoothly(theme, triggerEl, event) {
    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      applyTheme(theme);
      return;
    }

    if (typeof document.startViewTransition === 'function') {
      let x = window.innerWidth / 2;
      let y = 24;
      if (event && typeof event.clientX === 'number' && event.clientX > 0) {
        x = event.clientX;
        y = event.clientY;
      } else if (triggerEl && typeof triggerEl.getBoundingClientRect === 'function') {
        const rect = triggerEl.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = document.startViewTransition(() => {
        applyTheme(theme);
      });

      if (transition && transition.ready && typeof document.documentElement.animate === 'function') {
        transition.ready.then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`
              ]
            },
            {
              duration: 420,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)'
            }
          );
        }).catch(() => {});
      }
      return;
    }

    if (document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.add('theme-transitioning');
      clearTimeout(switchThemeSmoothly._timer);
      switchThemeSmoothly._timer = setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning');
      }, 320);
    }
    applyTheme(theme);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('fileforge_theme', theme);
    if (typeof document.querySelector === 'function') {
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta && typeof themeMeta.setAttribute === 'function') {
        themeMeta.setAttribute('content', theme === 'dark' ? '#14130F' : '#A6331B');
      }
    }
    const sunIcon = document.getElementById('theme-icon-sun');
    const moonIcon = document.getElementById('theme-icon-moon');
    if (sunIcon && moonIcon) {
      if (theme === 'dark') {
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
      } else {
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
      }
    }
  }

  function closeAllDropdowns() {
    if (document.activeElement && document.activeElement.closest('.nav-item-dropdown') && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    document.querySelectorAll('.nav-item-dropdown').forEach(dropdown => {
      dropdown.classList.add('nav-dropdown-closed');
    });
  }

  function closeMobileNav() {
    const mobileNav = document.getElementById('mobile-nav');
    const backdrop = document.getElementById('mobile-nav-backdrop');
    if (mobileNav) mobileNav.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    document.body.classList.remove('mobile-drawer-active');
  }

  function toggleMobileNav() {
    const mobileNav = document.getElementById('mobile-nav');
    const backdrop = document.getElementById('mobile-nav-backdrop');
    if (mobileNav) {
      const willOpen = !mobileNav.classList.contains('open');
      mobileNav.classList.toggle('open', willOpen);
      if (backdrop) backdrop.classList.toggle('open', willOpen);
      document.body.classList.toggle('mobile-drawer-active', willOpen);
    }
  }

  function setupNavigation() {

    document.querySelectorAll('.nav-item-dropdown').forEach(dropdown => {
      dropdown.addEventListener('mouseleave', () => {
        dropdown.classList.remove('nav-dropdown-closed');
      });
      dropdown.addEventListener('mouseenter', () => {
        dropdown.classList.remove('nav-dropdown-closed');
      });
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.nav-item-dropdown')) {
        closeAllDropdowns();
      }
      if (!e.target.closest('#mobile-nav') && !e.target.closest('#mobile-menu-toggle')) {
        closeMobileNav();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllDropdowns();
        closeMobileNav();
      }
    });

    document.querySelectorAll('[data-nav-filter]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const filter = link.getAttribute('data-nav-filter');
        closeAllDropdowns();
        closeMobileNav();
        showHomeView();
        setFilter(filter);
      });
    });

    document.querySelectorAll('.nav-home-link, .brand-home-link, .brand-logo').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        closeAllDropdowns();
        closeMobileNav();
        setFilter('all', false);
        showHomeView();
      });
    });

    document.querySelectorAll('.back-to-tools-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        closeAllDropdowns();
        closeMobileNav();
        showHomeView();
      });
    });

    const mobileMenuBtn = document.getElementById('mobile-menu-toggle');
    const mobileCloseBtn = document.getElementById('mobile-nav-close');
    const mobileBackdrop = document.getElementById('mobile-nav-backdrop');
    const mobileNav = document.getElementById('mobile-nav');

    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleMobileNav();
      });
    }

    if (mobileCloseBtn) {
      mobileCloseBtn.addEventListener('click', (e) => {
        e.preventDefault();
        closeMobileNav();
      });
    }

    if (mobileBackdrop) {
      mobileBackdrop.addEventListener('click', () => {
        closeMobileNav();
      });
    }

    if (mobileNav) {

      mobileNav.querySelectorAll('a, button:not(#mobile-nav-close)').forEach(item => {
        item.addEventListener('click', () => {
          closeMobileNav();
        });
      });
    }
  }

  function updateDynamicFilterCounts() {
    const counts = { all: TOOLS_DATA.length };
    TOOLS_DATA.forEach(t => {
      t.category.forEach(c => {
        counts[c] = (counts[c] || 0) + 1;
      });
    });

    document.querySelectorAll('.filter-pill').forEach(pill => {
      const cat = pill.dataset.filter;
      if (cat && CATEGORY_LABELS[cat]) {
        const count = counts[cat] || 0;
        pill.textContent = CATEGORY_LABELS[cat];
        pill.setAttribute('aria-label', `${CATEGORY_LABELS[cat]} (${count} tools)`);
        pill.title = `${CATEGORY_LABELS[cat]} (${count})`;
      }
    });
  }

  function setupFeaturedTools() {
    document.querySelectorAll('[data-open-tool]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-open-tool');
        if (id) openTool(id);
      });
    });
  }

  let cpActiveIndex = 0;
  let cpCurrentMatches = [];

  function openCommandPalette() {
    const modal = document.getElementById('command-palette-modal');
    const input = document.getElementById('cp-search-input');
    if (!modal || !input) {
      const fallback = document.getElementById('tool-search');
      if (fallback) { fallback.focus(); fallback.select(); }
      return;
    }
    openModal(modal);
    input.value = '';
    renderCommandPaletteResults('');
    setTimeout(() => {
      input.focus();
    }, 30);
  }

  function closeCommandPalette() {
    const modal = document.getElementById('command-palette-modal');
    if (modal) closeModal(modal);
  }

  function matchesToolQuery(tool, query) {
    if (!query) return true;
    const alias = SEARCH_ALIASES[tool.id] || '';
    const hay = `${tool.name} ${tool.desc} ${tool.category.join(' ')} ${alias}`.toLowerCase();
    return query.split(/\s+/).every(token => hay.includes(token));
  }

  function renderCommandPaletteResults(rawQuery) {
    const list = document.getElementById('cp-results-list');
    const empty = document.getElementById('cp-empty-state');
    const countEl = document.getElementById('cp-result-count');
    const clearBtn = document.getElementById('cp-clear-btn');
    if (!list) return;

    const query = (rawQuery || '').toLowerCase().trim();
    if (clearBtn) clearBtn.classList.toggle('hidden', !query);

    const curatedDefaults = ['pvc-card-maker', 'pdf-compressor', 'image-compressor', 'pdf-merger', 'image-to-pdf', 'pdf-splitter', 'image-converter', 'qr-generator'];
    cpCurrentMatches = query
      ? TOOLS_DATA.filter(t => matchesToolQuery(t, query))
      : curatedDefaults.map(id => TOOLS_DATA.find(t => t.id === id)).filter(Boolean);

    cpActiveIndex = 0;
    list.innerHTML = '';

    if (cpCurrentMatches.length === 0) {
      if (empty) empty.classList.remove('hidden');
      if (countEl) countEl.textContent = '0 results';
      return;
    }

    if (empty) empty.classList.add('hidden');
    if (countEl) {
      countEl.textContent = query
        ? `${cpCurrentMatches.length} result${cpCurrentMatches.length === 1 ? '' : 's'}`
        : `Suggested (${TOOLS_DATA.length} total)`;
    }

    cpCurrentMatches.forEach((tool, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cp-item ${idx === 0 ? 'active' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      const primaryCat = CATEGORY_LABELS[tool.category[0]] || tool.category[0];
      btn.innerHTML = `
        <div class="cp-item-main">
          <div style="min-width: 0;">
            <div class="cp-item-title">${Utils.escapeHtml(tool.name)}</div>
            <div class="cp-item-desc">${Utils.escapeHtml(tool.desc)}</div>
          </div>
        </div>
        <span class="cp-item-badge">${Utils.escapeHtml(primaryCat)}</span>
      `;
      btn.addEventListener('click', () => {
        closeCommandPalette();
        openTool(tool.id);
      });
      btn.addEventListener('mouseenter', () => {
        cpActiveIndex = idx;
        updateCommandPaletteHighlight();
      });
      list.appendChild(btn);
    });
  }

  function updateCommandPaletteHighlight() {
    const list = document.getElementById('cp-results-list');
    if (!list) return;
    const items = list.querySelectorAll('.cp-item');
    items.forEach((el, idx) => {
      const isActive = idx === cpActiveIndex;
      el.classList.toggle('active', isActive);
      el.setAttribute('aria-selected', isActive ? 'true' : 'false');
      if (isActive && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function setupCommandPalette() {
    const mobileTrigger = document.getElementById('mobile-search-trigger');
    const input = document.getElementById('cp-search-input');
    const clearBtn = document.getElementById('cp-clear-btn');

    if (mobileTrigger) {
      mobileTrigger.addEventListener('click', (e) => {
        e.preventDefault();
        closeMobileNav();
        openCommandPalette();
      });
    }

    if (clearBtn && input) {
      clearBtn.addEventListener('click', () => {
        input.value = '';
        renderCommandPaletteResults('');
        input.focus();
      });
    }

    if (input) {
      input.addEventListener('input', (e) => {
        renderCommandPaletteResults(e.target.value);
      });

      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (cpCurrentMatches.length > 0) {
            cpActiveIndex = (cpActiveIndex + 1) % cpCurrentMatches.length;
            updateCommandPaletteHighlight();
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (cpCurrentMatches.length > 0) {
            cpActiveIndex = (cpActiveIndex - 1 + cpCurrentMatches.length) % cpCurrentMatches.length;
            updateCommandPaletteHighlight();
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const chosen = cpCurrentMatches[cpActiveIndex];
          if (chosen) {
            closeCommandPalette();
            openTool(chosen.id);
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          closeCommandPalette();
        }
      });
    }
  }

  function setupSearchAndFilters() {
    const searchInput = document.getElementById('tool-search');
    const clearBtn = document.getElementById('tool-search-clear');
    const resetDirBtn = document.getElementById('reset-directory-search-btn');
    const showAllBtn = document.getElementById('toggle-show-all-btn');
    const capSelect = document.getElementById('secondary-capability-filter');
    const filterPills = document.querySelectorAll('.filter-pill');
    const prevBtn = document.getElementById('pagination-prev');
    const nextBtn = document.getElementById('pagination-next');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        currentPage = 1;
        const query = e.target.value.toLowerCase().trim();
        if (clearBtn) clearBtn.classList.toggle('hidden', !query);
        filterTools(query, activeFilter, currentPage);
      });
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.classList.add('hidden');
        currentPage = 1;
        filterTools('', activeFilter, 1);
        searchInput.focus();
      });
    }

    if (capSelect) {
      capSelect.addEventListener('change', () => {
        activeCapability = capSelect.value || '';
        currentPage = 1;
        const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
        filterTools(query, activeFilter, 1);
      });
    }

    if (resetDirBtn) {
      resetDirBtn.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        if (clearBtn) clearBtn.classList.add('hidden');
        activeCapability = '';
        if (capSelect) capSelect.value = '';
        showAllTools = false;
        if (showAllBtn) {
          showAllBtn.textContent = 'Show All';
          showAllBtn.setAttribute('aria-pressed', 'false');
        }
        setFilter('all');
      });
    }

    if (showAllBtn) {
      showAllBtn.addEventListener('click', () => {
        showAllTools = !showAllTools;
        showAllBtn.textContent = showAllTools ? 'Paginate (12)' : 'Show All';
        showAllBtn.setAttribute('aria-pressed', showAllTools ? 'true' : 'false');
        currentPage = 1;
        const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
        filterTools(query, activeFilter, 1);
      });
    }

    filterPills.forEach(pill => {
      pill.addEventListener('click', () => {
        filterPills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        activeFilter = pill.dataset.filter;
        currentPage = 1;
        const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
        filterTools(query, activeFilter, currentPage);
      });
    });

    document.querySelectorAll('.tool-card').forEach(card => {
      card.addEventListener('click', () => {
        const toolId = card.dataset.tool;
        closeAllDropdowns();
        openTool(toolId);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const toolId = card.dataset.tool;
          closeAllDropdowns();
          openTool(toolId);
        }
      });
    });

    document.querySelectorAll('.dropdown-item[data-tool]').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const toolId = item.dataset.tool;
        closeAllDropdowns();
        openTool(toolId);
      });
    });

    document.querySelectorAll('.footer-view-all').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const filter = link.getAttribute('data-nav-filter');
        closeAllDropdowns();
        showHomeView();
        setFilter(filter);
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
          filterTools(query, activeFilter, currentPage);
          scrollToToolsGrid();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
        const matchingCards = getMatchingCards(query, activeFilter);
        const totalPages = Math.ceil(matchingCards.length / ITEMS_PER_PAGE) || 1;
        if (currentPage < totalPages) {
          currentPage++;
          filterTools(query, activeFilter, currentPage);
          scrollToToolsGrid();
        }
      });
    }

    const activeResetBtn = document.getElementById('active-tool-reset-btn');
    if (activeResetBtn) {
      activeResetBtn.addEventListener('click', () => {
        if (activeToolId) {
          openTool(activeToolId);
          if (window.Utils) Utils.showToast('Tool workspace reset', 'info', 2000);
        }
      });
    }

    filterTools('', activeFilter, 1);
  }

  function scrollToToolsGrid() {
    const toolsSection = document.getElementById('tools-grid-section');
    if (toolsSection) {
      toolsSection.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function getMatchingCards(query, category) {
    const cards = Array.from(document.querySelectorAll('.tool-card'));
    return cards.filter(card => {
      const toolId = card.dataset.tool;
      const tool = TOOLS_DATA.find(t => t.id === toolId);
      if (!tool) return false;

      const matchesCategory = category === 'all' || tool.category.includes(category);
      const matchesCapability = !activeCapability || tool.category.includes(activeCapability);
      const matchesQuery = matchesToolQuery(tool, query);

      return matchesCategory && matchesCapability && matchesQuery;
    });
  }

  function setFilter(filter, shouldScroll = true) {
    const capabilityFilters = new Set(['compress', 'convert', 'edit', 'security']);
    if (capabilityFilters.has(filter)) {
      activeFilter = 'all';
      activeCapability = filter;
    } else {
      activeFilter = filter || 'all';
      activeCapability = '';
    }

    currentPage = 1;
    const filterPills = document.querySelectorAll('.filter-pill');
    filterPills.forEach(pill => {
      pill.classList.toggle('active', pill.dataset.filter === activeFilter);
    });

    updateNavActiveState(!activeToolId);

    const capSelect = document.getElementById('secondary-capability-filter');
    if (capSelect) {
      capSelect.value = activeCapability;
    }

    const searchInput = document.getElementById('tool-search');
    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    filterTools(query, activeFilter, 1);
    if (shouldScroll) {
      scrollToToolsGrid();
    }
  }

  function filterTools(query, category, page = 1) {
    currentPage = page;
    const allCards = Array.from(document.querySelectorAll('.tool-card'));
    const matchingCards = getMatchingCards(query, category);
    const totalCount = matchingCards.length;
    const perPage = showAllTools ? Math.max(totalCount, 1) : ITEMS_PER_PAGE;
    const totalPages = Math.ceil(totalCount / perPage) || 1;

    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = (currentPage - 1) * perPage;
    const endIdx = Math.min(startIdx + perPage, totalCount);
    const visibleSet = new Set(matchingCards.slice(startIdx, endIdx));

    allCards.forEach(card => {
      if (visibleSet.has(card)) {
        card.classList.remove('hidden');
      } else {
        card.classList.add('hidden');
      }
    });

    const featuredBlock = document.getElementById('featured-tools-block');
    if (featuredBlock) {
      const isFiltering = Boolean((query && query.trim()) || (category && category !== 'all') || activeCapability);
      featuredBlock.classList.toggle('hidden', isFiltering);
    }

    const countMeta = document.getElementById('directory-count-meta');
    if (countMeta) {
      countMeta.textContent = totalCount === TOOLS_DATA.length
        ? `${totalCount} tools`
        : `${totalCount} of ${TOOLS_DATA.length} tools`;
    }

    const noResults = document.getElementById('no-tools-found');
    if (noResults) {
      noResults.classList.toggle('hidden', totalCount > 0);
    }

    renderPagination(totalCount, totalPages, startIdx, endIdx);
  }

  function renderPagination(totalCount, totalPages, startIdx, endIdx) {
    const paginationWrap = document.getElementById('tools-pagination');
    const paginationInfo = document.getElementById('pagination-info');
    const paginationControls = document.getElementById('pagination-controls');
    const showAllBtn = document.getElementById('toggle-show-all-btn');
    const numbersContainer = document.getElementById('pagination-numbers');
    const prevBtn = document.getElementById('pagination-prev');
    const nextBtn = document.getElementById('pagination-next');

    if (!paginationWrap) return;

    if (totalCount === 0) {
      paginationWrap.classList.add('hidden');
      return;
    }

    paginationWrap.classList.remove('hidden');

    if (paginationInfo) {
      paginationInfo.textContent = `Showing ${startIdx + 1}–${endIdx} of ${totalCount} tools`;
    }

    if (showAllBtn) {
      const canToggleShowAll = showAllTools || totalCount > ITEMS_PER_PAGE;
      showAllBtn.classList.toggle('hidden', !canToggleShowAll);
    }

    if (paginationControls) {
      paginationControls.classList.toggle('hidden', showAllTools || totalPages <= 1);
    }

    if (prevBtn) prevBtn.disabled = (currentPage <= 1 || showAllTools);
    if (nextBtn) nextBtn.disabled = (currentPage >= totalPages || showAllTools);

    if (numbersContainer) {
      numbersContainer.innerHTML = '';
      if (!showAllTools && totalPages > 1) {
        for (let i = 1; i <= totalPages; i++) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `page-num-btn ${i === currentPage ? 'active' : ''}`;
          btn.textContent = i;
          btn.setAttribute('aria-label', `Page ${i}`);
          btn.addEventListener('click', () => {
            const searchInput = document.getElementById('tool-search');
            const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
            filterTools(query, activeFilter, i);
            scrollToToolsGrid();
          });
          numbersContainer.appendChild(btn);
        }
      }
    }
  }

  let lastUniversalSelection = null;
  let lastUniversalThumbUrl = null;

  function revokeUniversalThumb() {
    if (lastUniversalThumbUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try { URL.revokeObjectURL(lastUniversalThumbUrl); } catch (e) {}
    }
    lastUniversalThumbUrl = null;
  }

  function updateQuickDropFilePreview(files, kind) {
    const fileRow = document.getElementById('quick-drop-file-row');
    const nameEl = document.getElementById('quick-drop-file-name');
    const infoEl = document.getElementById('quick-drop-file-info');
    const thumbImg = document.getElementById('quick-drop-thumb-img');
    const thumbBadge = document.getElementById('quick-drop-thumb-badge');

    if (!fileRow) return;
    if (!files || files.length === 0) {
      revokeUniversalThumb();
      fileRow.classList.add('hidden');
      if (thumbImg) {
        thumbImg.src = '';
        thumbImg.classList.add('hidden');
      }
      if (thumbBadge) thumbBadge.classList.remove('hidden');
      return;
    }

    const file = files[0];
    const totalBytes = files.reduce((acc, f) => acc + (typeof f.size === 'number' ? f.size : 0), 0);
    const sizeText = totalBytes > 0 && window.Utils && typeof Utils.formatBytes === 'function'
      ? Utils.formatBytes(totalBytes)
      : '0 B';
    const ext = file.name && file.name.includes('.')
      ? file.name.split('.').pop().toUpperCase()
      : (kind ? kind.toUpperCase() : 'FILE');

    if (nameEl) {
      nameEl.textContent = files.length > 1 ? `${file.name} (+${files.length - 1} more)` : file.name;
    }
    if (infoEl) {
      const kindLabel = kind === 'pdf' ? 'PDF' : kind === 'zip' ? 'ZIP' : 'Image';
      infoEl.textContent = `${kindLabel} • ${sizeText} • ${ext}`;
    }

    revokeUniversalThumb();
    if (
      (kind === 'image' || kind === 'svg') &&
      thumbImg &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function'
    ) {
      try {
        lastUniversalThumbUrl = URL.createObjectURL(file);
        thumbImg.src = lastUniversalThumbUrl;
        thumbImg.classList.remove('hidden');
        if (thumbBadge) thumbBadge.classList.add('hidden');
      } catch (e) {
        if (thumbBadge) {
          thumbBadge.textContent = ext.slice(0, 4);
          thumbBadge.classList.remove('hidden');
        }
        thumbImg.classList.add('hidden');
      }
    } else {
      if (thumbImg) {
        thumbImg.src = '';
        thumbImg.classList.add('hidden');
      }
      if (thumbBadge) {
        thumbBadge.textContent = ext.slice(0, 4);
        thumbBadge.classList.remove('hidden');
      }
    }

    fileRow.classList.remove('hidden');
  }

  function setQuickDropState(state, message = '') {
    const zone = document.getElementById('hero-universal-dropzone');
    const titleEl = document.getElementById('quick-drop-title');
    const subEl = document.getElementById('quick-drop-subtitle');
    const statusEl = document.getElementById('quick-drop-status');
    const clearBtn = document.getElementById('quick-drop-clear-btn');
    const reopenBtn = document.getElementById('quick-drop-reopen-btn');
    const browseBtn = document.getElementById('hero-browse-btn');
    const fileRow = document.getElementById('quick-drop-file-row');

    if (!zone) return;

    zone.setAttribute('data-state', state);
    zone.classList.remove(
      'qd-state-selected',
      'qd-state-processing',
      'qd-state-success',
      'qd-state-invalid',
      'qd-state-error'
    );
    if (state !== 'default' && state !== 'drag-over') {
      zone.classList.add(`qd-state-${state}`);
    }

    if (titleEl) {
      if (state === 'default') {
        titleEl.innerHTML = 'Drag &amp; drop <span class="qd-accent">PDFs</span>,<br><span class="qd-accent">images</span>, or any <span class="qd-accent">file</span>';
      } else {
        const titleMap = {
          'drag-over': "Drop'em right here!",
          'selected': 'File selected',
          'processing': 'Checking file...',
          'success': 'File ready to process!',
          'invalid': 'Unsupported file format',
          'error': 'Unable to read file'
        };
        titleEl.textContent = titleMap[state] || 'Drag & drop PDFs, images, or any file';
      }
    }

    if (subEl) {
      if (state === 'default') {
        subEl.innerHTML = 'or <span class="qd-inline-browse">browse files</span> on your device';
      } else {
        const subMap = {
          'drag-over': 'Release to validate locally and pick a tool',
          'selected': 'Preparing local inspection...',
          'processing': 'Checking file structure in browser RAM',
          'success': 'Choose a compatible tool or drop another file',
          'invalid': 'Supported: PDF, JPG, PNG, WebP, GIF, BMP, SVG, ZIP',
          'error': 'Verify the file is readable and try again'
        };
        subEl.textContent = subMap[state] || '';
      }
    }

    if (statusEl) {
      const showInlineStatus = message && (state === 'invalid' || state === 'error' || state === 'processing');
      if (showInlineStatus) {
        statusEl.textContent = message;
        statusEl.classList.remove('hidden');
      } else {
        statusEl.textContent = '';
        statusEl.classList.add('hidden');
      }
    }

    if (state === 'default' || state === 'drag-over') {
      if (fileRow && state === 'default') updateQuickDropFilePreview(null);
    }

    if (clearBtn) {
      clearBtn.classList.toggle('hidden', state === 'default' || state === 'drag-over' || state === 'processing');
    }
    if (reopenBtn) {
      reopenBtn.classList.toggle('hidden', state !== 'success' || !lastUniversalSelection);
    }
    if (browseBtn) {
      browseBtn.classList.toggle('hidden', state === 'success' && Boolean(lastUniversalSelection));
    }
  }

  function resetQuickDropState() {
    lastUniversalSelection = null;
    updateQuickDropFilePreview(null);
    setQuickDropState('default');
  }

  function detectQuickDropKind(file) {
    if (!file || !file.name) return null;
    const lower = file.name.toLowerCase();
    const type = (file.type || '').toLowerCase();

    if (lower.endsWith('.pdf') || type === 'application/pdf') return 'pdf';
    if (lower.endsWith('.svg') || type === 'image/svg+xml') return 'svg';
    if (lower.endsWith('.zip') || type === 'application/zip' || type === 'application/x-zip-compressed') return 'zip';
    if (type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(lower)) return 'image';
    return null;
  }

  async function validateQuickDropFile(file, kind) {
    if (typeof file.size === 'number' && file.size === 0) {
      if (!file.type && !file.name.includes('.')) {
        return { state: 'error', reason: 'Folders cannot be processed here. Please select files.' };
      }
      return { state: 'invalid', reason: `"${file.name}" is empty (0 bytes).` };
    }

    if (typeof file.slice === 'function') {
      const slice = file.slice(0, 64);
      if (slice && typeof slice.arrayBuffer === 'function') {
        const buf = await slice.arrayBuffer();
        const bytes = new Uint8Array(buf);
        if (bytes.length === 0) {
          return { state: 'error', reason: `"${file.name}" could not be read from disk.` };
        }
        if (kind === 'pdf') {
          const head = String.fromCharCode(...bytes.slice(0, Math.min(bytes.length, 16)));
          if (!head.includes('%PDF')) {
            return { state: 'error', reason: `"${file.name}" does not contain a valid PDF header.` };
          }
        } else if (kind === 'zip') {
          if (bytes.length < 2 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
            return { state: 'error', reason: `"${file.name}" is not a valid ZIP archive.` };
          }
        } else if (kind === 'svg') {
          const snippet = String.fromCharCode(...bytes).toLowerCase();
          if (!snippet.includes('<svg') && !snippet.includes('<?xml')) {
            return { state: 'error', reason: `"${file.name}" does not contain valid SVG markup.` };
          }
        }
      }
    }

    return { state: 'success' };
  }

  function setupUniversalDropzone() {
    const heroDropzone = document.getElementById('hero-universal-dropzone');
    const heroFileInput = document.getElementById('hero-file-input');
    const heroBrowseBtn = document.getElementById('hero-browse-btn');
    const clearBtn = document.getElementById('quick-drop-clear-btn');
    const reopenBtn = document.getElementById('quick-drop-reopen-btn');

    if (heroBrowseBtn && heroFileInput) {
      heroBrowseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        heroFileInput.click();
      });
      heroFileInput.addEventListener('change', (e) => {
        const picked = Array.from(e.target.files || []);
        if (picked.length > 0) {
          handleUniversalFiles(picked);
        }
        heroFileInput.value = '';
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        lastUniversalSelection = null;
        setQuickDropState('default');
      });
    }

    if (reopenBtn) {
      reopenBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (lastUniversalSelection) {
          showQuickToolModal(lastUniversalSelection.files, lastUniversalSelection.kind);
        }
      });
    }

    if (heroDropzone) {
      heroDropzone.addEventListener('click', (e) => {
        if (heroFileInput && !e.target.closest('button') && !e.target.closest('#quick-drop-file-row')) {
          heroFileInput.click();
        }
      });

      ['dragenter', 'dragover'].forEach(evName => {
        heroDropzone.addEventListener(evName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          heroDropzone.classList.add('drag-active');
          setQuickDropState('drag-over');
        });
      });

      heroDropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.relatedTarget || !heroDropzone.contains(e.relatedTarget)) {
          heroDropzone.classList.remove('drag-active');
          setQuickDropState(lastUniversalSelection ? 'success' : 'default',
            lastUniversalSelection ? lastUniversalSelection.summary : '');
        }
      });

      heroDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        heroDropzone.classList.remove('drag-active');
        const dt = e.dataTransfer;
        const files = Array.from((dt && dt.files) || []);
        if (files.length === 0) {
          lastUniversalSelection = null;
          setQuickDropState('error', 'No readable file found in drop payload.');
          Utils.showToast('No readable file detected. Try browsing from your device.', 'error');
          return;
        }
        handleUniversalFiles(files);
      });
    }
  }

  async function handleUniversalFiles(files) {
    if (!files || files.length === 0) {
      setQuickDropState('invalid', 'No files were selected.');
      return;
    }

    const file = files[0];
    const totalBytes = files.reduce((acc, f) => acc + (typeof f.size === 'number' ? f.size : 0), 0);
    const sizeText = totalBytes > 0 && window.Utils && typeof Utils.formatBytes === 'function'
      ? Utils.formatBytes(totalBytes)
      : '';
    const countLabel = files.length > 1 ? `${files[0].name} (+${files.length - 1} more)` : file.name;
    const summaryText = sizeText ? `${countLabel} • ${sizeText}` : countLabel;

    setQuickDropState('selected', summaryText);

    const kind = detectQuickDropKind(file);
    if (!kind) {
      lastUniversalSelection = null;
      updateQuickDropFilePreview(null);
      const ext = file.name.includes('.') ? `.${file.name.split('.').pop().toLowerCase()}` : 'unknown';
      const msg = `Unsupported type (${ext}). Supported: PDF, JPG, PNG, WebP, GIF, BMP, SVG, ZIP.`;
      setQuickDropState('invalid', msg);
      Utils.showToast(msg, 'warning');
      return;
    }

    setQuickDropState('processing', `Validating ${countLabel}...`);

    try {
      const check = await validateQuickDropFile(file, kind);
      if (check.state !== 'success') {
        lastUniversalSelection = null;
        updateQuickDropFilePreview(null);
        setQuickDropState(check.state, check.reason);
        Utils.showToast(check.reason, check.state === 'error' ? 'error' : 'warning');
        return;
      }

      lastUniversalSelection = { files, kind, summary: summaryText };
      updateQuickDropFilePreview(files, kind);
      setQuickDropState('success', summaryText);
      showQuickToolModal(files, kind);
    } catch (err) {
      lastUniversalSelection = null;
      updateQuickDropFilePreview(null);
      const errMsg = err && err.message ? err.message : 'Unable to inspect selected file.';
      setQuickDropState('error', errMsg);
      Utils.showToast(errMsg, 'error');
    }
  }

  function showQuickToolModal(files, type) {
    const modal = document.getElementById('universal-modal');
    const title = document.getElementById('universal-modal-title');
    const optionsList = document.getElementById('universal-modal-options');

    if (!modal) {
      if (type === 'pdf') openTool('pdf-compressor', files);
      else if (type === 'zip') openTool('zip-extractor', files);
      else if (type === 'svg') openTool('svg-to-png', files);
      else openTool('image-compressor', files);
      return;
    }

    title.textContent = `Choose a tool for "${files[0].name}" (${files.length} file${files.length > 1 ? 's' : ''}):`;
    optionsList.innerHTML = '';

    let suggestions;
    if (type === 'pdf') {
      suggestions = [
        { id: 'pvc-card-maker', name: 'PVC Card Maker', desc: 'Extract & print PAN, Aadhaar or Voter ID' },
        { id: 'pdf-compressor', name: 'Compress PDF', desc: 'Reduce PDF file size' },
        { id: 'pdf-to-word', name: 'PDF to Word', desc: 'Convert normal & scanned PDFs to editable .docx' },
        { id: 'pdf-to-jpg', name: 'Convert to JPG', desc: 'Extract pages as JPG images' },
        { id: 'pdf-to-png', name: 'Convert to PNG', desc: 'Extract pages as PNG images' },
        { id: 'pdf-extractor', name: 'Extract Pages', desc: 'Select specific pages to extract' },
        { id: 'pdf-merger', name: 'Merge PDF', desc: 'Combine with other PDFs' },
        { id: 'pdf-splitter', name: 'Split PDF', desc: 'Divide PDF by page ranges' }
      ];
    } else if (type === 'zip') {
      suggestions = [
        { id: 'zip-extractor', name: 'ZIP File Extractor', desc: 'Browse and extract archive files' },
        { id: 'file-analyzer', name: 'File Size Analyzer', desc: 'Inspect metadata & SHA-256 checksum' },
        { id: 'file-previewer', name: 'Universal File Previewer', desc: 'Inspect file details safely' }
      ];
    } else if (type === 'svg') {
      suggestions = [
        { id: 'svg-to-png', name: 'SVG to PNG', desc: 'Render crisp vector graphics to PNG' },
        { id: 'svg-to-jpg', name: 'SVG to JPG', desc: 'Export SVG vector artwork as JPG' },
        { id: 'image-resizer', name: 'Resize Image', desc: 'Scale SVG output dimensions' },
        { id: 'image-preview-tool', name: 'Image Preview Tool', desc: 'Inspect dimensions and details' }
      ];
    } else {
      suggestions = [
        { id: 'passport-photo-maker', name: 'Passport Photo Maker', desc: 'Size, remove bg & print multi-copy sheets' },
        { id: 'pvc-card-maker', name: 'PVC Card Maker', desc: 'Extract & print PAN, Aadhaar or Voter ID' },
        { id: 'image-compressor', name: 'Compress Image', desc: 'Reduce image file size with live preview' },
        { id: 'image-resizer', name: 'Resize Image', desc: 'Scale by dimensions or percentage' },
        { id: 'image-converter', name: 'Convert Format', desc: 'Convert between JPG, PNG, WebP' },
        { id: 'jpg-to-pdf', name: 'Convert to PDF', desc: 'Compile image into a PDF document' }
      ];
    }

    suggestions.forEach(item => {
      const btn = document.createElement('button');
      btn.className = 'quick-tool-option';
      btn.innerHTML = `
        <strong>${Utils.escapeHtml(item.name)}</strong>
        <span>${Utils.escapeHtml(item.desc)}</span>
      `;
      btn.addEventListener('click', () => {
        closeModal('universal-modal');
        resetQuickDropState();
        openTool(item.id, files);
      });
      optionsList.appendChild(btn);
    });

    openModal('universal-modal');
  }

  function setupModals() {

    document.querySelectorAll('.modal-close-btn, .modal-close-btn-text, .modal-backdrop').forEach(el => {
      el.addEventListener('click', () => {
        const modal = el.closest('.modal-container');
        if (modal) closeModal(modal);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-container:not(.hidden)').forEach(modal => {
          closeModal(modal);
        });
      }
    });

    document.querySelectorAll('.open-privacy-link, .open-terms-link, .open-about-link').forEach(link => {
      link.addEventListener('click', () => {
        if (typeof closeMobileMenu === 'function') closeMobileMenu();
      });
    });

    setupWebFeedbackForm();

    document.querySelectorAll('.open-contact-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof closeMobileMenu === 'function') closeMobileMenu();
        if (window.VeltoraWebFeedback && typeof window.VeltoraWebFeedback.open === 'function') {
          window.VeltoraWebFeedback.open();
        } else {
          openModal('contact-modal');
        }
      });
    });

    const openMobileAppLandingPage = (e) => {
      if (e) e.preventDefault();
      window.location.href = 'mobile-app.html';
    };
    const apkDownloadBtn = document.getElementById('apk-download-btn');
    const mobileApkDownloadBtn = document.getElementById('mobile-apk-download-btn');
    const footerApkLink = document.getElementById('footer-apk-link');
    if (apkDownloadBtn) {
      apkDownloadBtn.addEventListener('click', openMobileAppLandingPage);
    }
    if (mobileApkDownloadBtn) {
      mobileApkDownloadBtn.addEventListener('click', openMobileAppLandingPage);
    }
    if (footerApkLink) {
      footerApkLink.addEventListener('click', openMobileAppLandingPage);
    }

    document.querySelectorAll('.footer-group-links a[data-tool]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openTool(link.dataset.tool);
      });
    });
  }

  const GITHUB_REPO_OWNER = 'Abdur07-svg';
  const GITHUB_REPO_NAME = 'Veltora';
  const GITHUB_APK_FILENAME = 'Veltora-Mobile.apk';

  const LATEST_RELEASE_APK_URL = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest/download/${GITHUB_APK_FILENAME}`;
  const GITHUB_RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases`;

  let isTriggeringApkDownload = false;

  function detectDeviceType() {
    const ua = navigator.userAgent || '';
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    const maxTouchPoints = navigator.maxTouchPoints || 0;

    if (/Android/i.test(ua) || /Android/i.test(platform)) {
      return 'android';
    }

    if (/iPad|iPhone|iPod/.test(ua) || (/MacIntel/i.test(platform) && maxTouchPoints > 1)) {
      return 'ios';
    }

    return 'desktop';
  }

  function handleGetApkClick(e) {
    if (e) e.preventDefault();

    const device = detectDeviceType();

    if (device === 'android') {

      if (isTriggeringApkDownload) return;
      isTriggeringApkDownload = true;
      setTimeout(() => { isTriggeringApkDownload = false; }, 3000);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (window.Utils && typeof window.Utils.showToast === 'function') {
          window.Utils.showToast('You are offline. Connect to the internet to download the APK.', 'warning', 4000);
        }
        return;
      }

      if (window.Utils && typeof window.Utils.showToast === 'function') {
        window.Utils.showToast('Starting Veltora-Mobile.apk download...', 'info', 3500);
      }

      const link = document.createElement('a');
      link.href = LATEST_RELEASE_APK_URL;
      link.setAttribute('download', GITHUB_APK_FILENAME);
      link.setAttribute('rel', 'noopener noreferrer');
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (link.parentElement) link.parentElement.removeChild(link);
      }, 1500);

    } else if (device === 'ios') {

      const msg1 = document.getElementById('apk-modal-message-1');
      const msg2 = document.getElementById('apk-modal-message-2');
      const tag = document.getElementById('apk-modal-device-tag');
      const title = document.getElementById('apk-modal-title');

      if (title) {
        const span = title.querySelector('span');
        if (span) span.textContent = 'Android Application';
      }
      if (msg1) msg1.textContent = 'The Veltora APK is designed for Android devices only.';
      if (msg2) msg2.textContent = 'iOS does not support installing APK packages. You can continue using all 52 tools directly in Safari on this iPhone or iPad.';
      if (tag) tag.textContent = 'Android devices only • 100% Client-Side Privacy';

      openModal('apk-info-modal');

    } else {

      const msg1 = document.getElementById('apk-modal-message-1');
      const msg2 = document.getElementById('apk-modal-message-2');
      const tag = document.getElementById('apk-modal-device-tag');
      const title = document.getElementById('apk-modal-title');

      if (title) {
        const span = title.querySelector('span');
        if (span) span.textContent = 'Veltora Android App';
      }
      if (msg1) msg1.textContent = 'This APK is designed for Android mobile devices only.';
      if (msg2) msg2.textContent = 'Please open this website on your Android phone to download and install the app.';
      if (tag) tag.textContent = 'Android 5.0+ (APK) • 100% Client-Side Privacy';

      openModal('apk-info-modal');
    }
  }

  function setupWebFeedbackForm() {
    const GOOGLE_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfvlTN-fyCr5GdGi3RpOoOHdERjCz92T53LxAxIdkKMbGQsWA/formResponse';
    const ENTRY_CATEGORY = 'entry.2130251572';
    const ENTRY_TOOL = 'entry.1075406008';
    const ENTRY_MESSAGE = 'entry.1066923060';
    const ENTRY_APP_INFO = 'entry.294959004';

    const modal = document.getElementById('contact-modal');
    const formStep = document.getElementById('web-fb-form-step');
    const successStep = document.getElementById('web-fb-success-step');
    const chips = document.querySelectorAll('#web-fb-category-group .web-fb-chip');
    const toolSelect = document.getElementById('web-fb-tool');
    const messageEl = document.getElementById('web-fb-message');
    const charCountEl = document.getElementById('web-fb-char-count');
    const errorEl = document.getElementById('web-fb-error');
    const infoPreview = document.getElementById('web-fb-info-preview');
    const submitBtn = document.getElementById('web-fb-submit-btn');
    const doneBtn = document.getElementById('web-fb-done-btn');

    if (!modal || !submitBtn) return;

    let selectedCategory = 'Bug Report';
    let isSubmitting = false;

    function getWebInfoString() {
      const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || 'Browser';
      const isMob = /Android|iPhone|iPad/i.test(navigator.userAgent || '') ? 'Mobile Browser' : 'Desktop Browser';
      return `Veltora Web v2.1.0 · ${isMob} (${plat})`;
    }

    function setCategory(cat) {
      selectedCategory = cat || 'Feedback';
      chips.forEach(c => c.classList.toggle('active', c.dataset.category === selectedCategory));
    }

    function clearError() {
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
      }
    }

    function showError(msg) {
      if (errorEl) {
        errorEl.textContent = msg;
        errorEl.classList.remove('hidden');
      }
    }

    function preselectActiveTool() {
      if (!toolSelect) return;
      if (!activeToolId) {
        toolSelect.value = 'General Website';
        return;
      }
      if (activeToolId === 'pvc-card-maker') toolSelect.value = 'PVC Card Maker';
      else if (activeToolId === 'passport-photo-maker') toolSelect.value = 'Passport Photo Maker';
      else if (activeToolId === 'pdf-protect') toolSelect.value = 'PDF Protect';
      else if (['pdf-compressor', 'pdf-merger', 'pdf-splitter', 'pdf-extractor'].includes(activeToolId)) toolSelect.value = 'PDF Compressor / Merger / Splitter';
      else if (['pdf-to-jpg', 'pdf-to-png'].includes(activeToolId)) toolSelect.value = 'PDF to JPG / PNG';
      else if (['image-to-pdf', 'jpg-to-pdf', 'png-to-pdf'].includes(activeToolId)) toolSelect.value = 'Image to PDF';
      else if (activeToolId.startsWith('image-') || activeToolId.includes('-to-')) toolSelect.value = 'Image Tools';
      else if (activeToolId === 'qr-generator') toolSelect.value = 'QR Code Generator';
      else if (['zip-creator', 'zip-extractor', 'download-all-zip', 'file-analyzer', 'file-previewer', 'file-renamer', 'batch-processor'].includes(activeToolId)) toolSelect.value = 'ZIP & File Utilities';
      else toolSelect.value = 'General Website';
    }

    function openWebFeedbackModal(defaultCat = 'Bug Report') {
      setCategory(defaultCat);
      clearError();
      preselectActiveTool();
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Feedback';
      if (formStep) formStep.classList.remove('hidden');
      if (successStep) successStep.classList.add('hidden');
      if (infoPreview) infoPreview.textContent = `Includes: ${getWebInfoString()}`;
      if (charCountEl && messageEl) charCountEl.textContent = `${messageEl.value.length} / 1500`;
      openModal('contact-modal');
    }

    window.VeltoraWebFeedback = { open: openWebFeedbackModal };

    chips.forEach(chip => {
      chip.addEventListener('click', () => setCategory(chip.dataset.category));
    });

    if (messageEl && charCountEl) {
      messageEl.addEventListener('input', () => {
        charCountEl.textContent = `${messageEl.value.length} / 1500`;
        clearError();
      });
    }

    if (doneBtn) {
      doneBtn.addEventListener('click', () => closeModal('contact-modal'));
    }

    submitBtn.addEventListener('click', async () => {
      if (isSubmitting) return;
      clearError();

      const msg = (messageEl ? messageEl.value : '').trim();
      if (msg.length < 5) {
        showError('Please write at least 5 characters so we understand your feedback.');
        if (messageEl) messageEl.focus();
        return;
      }

      if (navigator.onLine === false) {
        showError('You appear to be offline. Please connect to the internet to submit.');
        return;
      }

      isSubmitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';

      try {
        const params = new URLSearchParams();
        params.append(ENTRY_CATEGORY, selectedCategory);
        params.append(ENTRY_TOOL, toolSelect ? toolSelect.value : 'General Website');
        params.append(ENTRY_MESSAGE, msg);
        params.append(ENTRY_APP_INFO, getWebInfoString());

        await fetch(GOOGLE_FORM_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: params.toString()
        });

        if (messageEl) messageEl.value = '';
        if (charCountEl) charCountEl.textContent = '0 / 1500';
        if (formStep) formStep.classList.add('hidden');
        if (successStep) successStep.classList.remove('hidden');
        if (window.Utils && typeof Utils.showToast === 'function') {
          Utils.showToast('Thank you! Feedback submitted.', 'success');
        }
      } catch (_err) {
        showError('Unable to send feedback. Please check your internet connection.');
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Feedback';
      }
    });
  }

  function openModal(id) {

    document.querySelectorAll('.modal-container').forEach(m => {
      m.classList.add('hidden');
      const c = m.querySelector('.modal-card');
      if (c) {
        c.scrollTop = 0;
        c.scrollTo(0, 0);
      }
      m.scrollTop = 0;
    });

    const modal = typeof id === 'string' ? document.getElementById(id) : id;
    if (modal) {
      modal.classList.remove('hidden');
      const card = modal.querySelector('.modal-card');
      if (card) {
        card.scrollTop = 0;
        card.scrollTo(0, 0);

        requestAnimationFrame(() => {
          card.scrollTop = 0;
          card.scrollTo(0, 0);
        });
      }
      modal.scrollTop = 0;
    }
  }

  function closeModal(id) {
    const modal = typeof id === 'string' ? document.getElementById(id) : id;
    if (modal) {
      modal.classList.add('hidden');
      const card = modal.querySelector('.modal-card');
      if (card) {
        card.scrollTop = 0;
      }
      modal.scrollTop = 0;
    }
  }

  const TOOL_MODULE_GETTERS = [
    () => window.ImageCompressor,
    () => window.ImageConverter,
    () => window.ImageResizer,
    () => window.PDFCompressor,
    () => window.PDFToImage,
    () => window.ImageToPDF,
    () => window.PDFMerger,
    () => window.PDFSplitter,
    () => window.PDFExtractor,
    () => window.PDFRotator,
    () => window.PDFDeletePages,
    () => window.PDFReorderPages,
    () => window.PDFWatermark,
    () => window.PDFPageNumber,
    () => window.PDFProtect,
    () => window.PDFMetadataEditor,
    () => window.OCRScanner,
    () => window.PhotoSignatureResizer,
    () => window.JSONFormatter,
    () => window.ColorPaletteGenerator,
    () => window.InvoiceGenerator,
    () => window.PDFToWord,
    () => window.PDFToText,
    () => window.PDFCrop,
    () => window.PDFGrayscale,
    () => window.ImageCropper,
    () => window.ImageRotator,
    () => window.ImageFlip,
    () => window.ImageWatermark,
    () => window.ImageMetadataRemover,
    () => window.ImageGrayscale,
    () => window.ImageToBase64,
    () => window.Base64ToImage,
    () => window.ImageColorPicker,
    () => window.ImagePreviewTool,
    () => window.ZipCreator,
    () => window.ZipExtractor,
    () => window.FileAnalyzer,
    () => window.FilePreviewer,
    () => window.FileRenamer,
    () => window.BatchProcessor,
    () => window.QRCodeGenerator,
    () => window.PVCCardMaker,
    () => window.PassportPhotoMaker
  ];

  function resetAllToolStates() {

    TOOL_MODULE_GETTERS.forEach(getMod => {
      try {
        const mod = getMod();
        if (mod && typeof mod.reset === 'function') {
          mod.reset();
        }
      } catch (err) {
        console.warn('Tool reset notice:', err);
      }
    });

    document.querySelectorAll('input[type="file"]').forEach(input => {
      try {
        input.value = '';
      } catch (e) {}
    });

    document.querySelectorAll('.progress-container').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.drag-active').forEach(el => el.classList.remove('drag-active'));

    if (window.Utils && typeof window.Utils.setProcessing === 'function') {
      window.Utils.setProcessing(false);
    }

    if (window.Utils && typeof window.Utils.resetAllUrls === 'function') {
      window.Utils.resetAllUrls();
    }
  }

  function resetToolState(toolId) {
    resetAllToolStates();
  }

  function handleInitialRoute() {
    const hash = window.location.hash.replace(/^#\/?/, '');
    if (hash === 'feedback' || hash === 'contact' || hash === 'report-issue') {
      showHomeView(false);
      if (window.VeltoraWebFeedback && typeof window.VeltoraWebFeedback.open === 'function') {
        window.VeltoraWebFeedback.open(hash === 'report-issue' ? 'Bug Report' : 'Feedback');
      } else {
        openModal('contact-modal');
      }
    } else if (hash && TOOLS_DATA.some(t => t.id === hash)) {
      openTool(hash);
    } else {
      showHomeView(false);
    }
  }

  function updateNavActiveState(isHome = true) {
    const isHomeDefault = isHome && activeFilter === 'all' && !activeCapability;
    document.querySelectorAll('.nav-link.nav-home-link, .mobile-nav-item.nav-home-link').forEach(link => {
      link.classList.toggle('active', isHomeDefault);
      if (isHomeDefault) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    document.querySelectorAll('.nav-menu .nav-link[data-nav-filter]').forEach(navLink => {
      const isActiveFilter = isHome && navLink.getAttribute('data-nav-filter') === activeFilter;
      navLink.classList.toggle('active', isActiveFilter);
      if (isActiveFilter) {
        navLink.setAttribute('aria-current', 'page');
      } else {
        navLink.removeAttribute('aria-current');
      }
    });
  }

  function renderRelatedTools(currentTool) {
    const container = document.getElementById('related-tools-grid');
    const section = document.getElementById('related-tools-section');
    if (!container || !section || !currentTool) return;

    const primaryCat = currentTool.category[0];
    const related = TOOLS_DATA
      .filter(t => t.id !== currentTool.id && t.category.includes(primaryCat))
      .slice(0, 4);

    if (related.length === 0) {
      section.classList.add('hidden');
      return;
    }

    section.classList.remove('hidden');
    container.innerHTML = '';
    related.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'related-tool-item';
      btn.innerHTML = `
        <div style="min-width: 0;">
          <strong>${Utils.escapeHtml(item.name)}</strong>
          <span>${Utils.escapeHtml(CATEGORY_LABELS[item.category[0]] || item.category[0])}</span>
        </div>
        <svg style="width:14px;height:14px;color:var(--text-muted);flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
      `;
      btn.addEventListener('click', () => openTool(item.id));
      container.appendChild(btn);
    });
  }

  function showHomeView(updateHash = true) {

    resetAllToolStates();
    resetQuickDropState();
    activeToolId = null;
    document.body.classList.remove('has-active-tool');
    if (updateHash) history.pushState(null, '', window.location.pathname);
    updateNavActiveState(true);

    const heroEl = document.getElementById('hero-section');
    const searchEl = document.getElementById('search-controls-section');
    const discEl = document.getElementById('discovery-section');
    const gridEl = document.getElementById('tools-grid-section');

    if (heroEl) heroEl.classList.remove('hidden');
    if (searchEl) searchEl.classList.remove('hidden');
    if (discEl) discEl.classList.remove('hidden');
    if (gridEl) gridEl.classList.remove('hidden');

    document.getElementById('active-tool-view').classList.add('hidden');

    document.querySelectorAll('.tool-workspace-container').forEach(c => c.classList.add('hidden'));

    const searchInput = document.getElementById('tool-search');
    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    filterTools(query, activeFilter, currentPage);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openTool(toolId, preloadedFiles = null) {

    resetAllToolStates();
    resetQuickDropState();

    activeToolId = toolId;
    window.location.hash = toolId;
    document.body.classList.add('has-active-tool');
    updateNavActiveState(false);

    const tool = TOOLS_DATA.find(t => t.id === toolId);
    if (!tool) return;

    if (window.ToolGuides) {
      window.ToolGuides.renderGuide(toolId);
    }

    const heroEl = document.getElementById('hero-section');
    const searchEl = document.getElementById('search-controls-section');
    const discEl = document.getElementById('discovery-section');
    const gridEl = document.getElementById('tools-grid-section');

    if (heroEl) heroEl.classList.add('hidden');
    if (searchEl) searchEl.classList.add('hidden');
    if (discEl) discEl.classList.add('hidden');
    if (gridEl) gridEl.classList.add('hidden');

    const activeView = document.getElementById('active-tool-view');
    activeView.classList.remove('hidden');

    document.getElementById('active-tool-title').textContent = tool.name;
    document.getElementById('active-tool-desc').textContent = tool.desc;

    const catBtn = document.getElementById('breadcrumb-category-btn');
    const crumbName = document.getElementById('breadcrumb-tool-name');
    const primaryCat = tool.category[0] || 'all';
    if (catBtn) {
      catBtn.textContent = CATEGORY_LABELS[primaryCat] || 'Tools';
      catBtn.onclick = () => {
        showHomeView();
        setFilter(primaryCat);
      };
    }
    if (crumbName) {
      crumbName.textContent = tool.name;
    }

    renderRelatedTools(tool);

    document.querySelectorAll('.tool-workspace-container').forEach(c => c.classList.add('hidden'));

    let targetContainerId = `tool-${toolId}`;
    let handlerModule = null;

    if (toolId === 'pdf-compressor') {
      handlerModule = window.PDFCompressor;
    } else if (toolId === 'image-compressor') {
      handlerModule = window.ImageCompressor;
    } else if (toolId === 'pdf-to-jpg') {
      targetContainerId = 'tool-pdf-to-image';
      handlerModule = window.PDFToImage;
      if (handlerModule) handlerModule.setPreset('jpeg');
    } else if (toolId === 'pdf-to-png') {
      targetContainerId = 'tool-pdf-to-image';
      handlerModule = window.PDFToImage;
      if (handlerModule) handlerModule.setPreset('png');
    } else if (toolId === 'jpg-to-png') {
      targetContainerId = 'tool-image-converter';
      handlerModule = window.ImageConverter;
      if (handlerModule) handlerModule.setPreset('jpg-to-png');
    } else if (toolId === 'png-to-jpg') {
      targetContainerId = 'tool-image-converter';
      handlerModule = window.ImageConverter;
      if (handlerModule) handlerModule.setPreset('png-to-jpg');
    } else if (toolId === 'image-to-pdf') {
      targetContainerId = 'tool-image-to-pdf';
      handlerModule = window.ImageToPDF;
      if (handlerModule && typeof handlerModule.setPreset === 'function') handlerModule.setPreset('general');
    } else if (toolId === 'jpg-to-pdf') {
      targetContainerId = 'tool-image-to-pdf';
      handlerModule = window.ImageToPDF;
      if (handlerModule && typeof handlerModule.setPreset === 'function') handlerModule.setPreset('jpg-to-pdf');
    } else if (toolId === 'png-to-pdf') {
      targetContainerId = 'tool-image-to-pdf';
      handlerModule = window.ImageToPDF;
      if (handlerModule && typeof handlerModule.setPreset === 'function') handlerModule.setPreset('png-to-pdf');
    } else if (toolId === 'image-resizer') {
      handlerModule = window.ImageResizer;
    } else if (toolId === 'image-converter') {
      handlerModule = window.ImageConverter;
      if (handlerModule) handlerModule.setPreset('general');
    } else if (toolId === 'pdf-extractor') {
      handlerModule = window.PDFExtractor;
    } else if (toolId === 'pdf-merger') {
      handlerModule = window.PDFMerger;
    } else if (toolId === 'pdf-splitter') {
      handlerModule = window.PDFSplitter;
    } else if (toolId === 'pdf-rotate') {
      handlerModule = window.PDFRotator;
    } else if (toolId === 'pdf-delete-pages') {
      handlerModule = window.PDFDeletePages;
    } else if (toolId === 'pdf-reorder-pages') {
      handlerModule = window.PDFReorderPages;
    } else if (toolId === 'pdf-watermark') {
      handlerModule = window.PDFWatermark;
    } else if (toolId === 'pdf-page-number') {
      handlerModule = window.PDFPageNumber;
    } else if (toolId === 'pdf-protect') {
      handlerModule = window.PDFProtect;
    } else if (toolId === 'pdf-metadata-editor') {
      handlerModule = window.PDFMetadataEditor;
    } else if (toolId === 'pdf-to-word') {
      targetContainerId = 'tool-pdf-to-word';
      handlerModule = window.PDFToWord;
    } else if (toolId === 'pdf-to-text') {
      handlerModule = window.PDFToText;
    } else if (toolId === 'pdf-crop') {
      handlerModule = window.PDFCrop;
    } else if (toolId === 'pdf-grayscale') {
      handlerModule = window.PDFGrayscale;
    } else if (toolId === 'image-cropper') {
      handlerModule = window.ImageCropper;
    } else if (toolId === 'image-rotate') {
      handlerModule = window.ImageRotator;
    } else if (toolId === 'image-flip') {
      handlerModule = window.ImageFlip;
    } else if (toolId === 'image-watermark') {
      handlerModule = window.ImageWatermark;
    } else if (toolId === 'image-metadata-remover') {
      handlerModule = window.ImageMetadataRemover;
    } else if (toolId === 'image-grayscale') {
      handlerModule = window.ImageGrayscale;
    } else if (toolId === 'image-to-base64') {
      handlerModule = window.ImageToBase64;
    } else if (toolId === 'base64-to-image') {
      handlerModule = window.Base64ToImage;
    } else if (toolId === 'image-color-picker') {
      handlerModule = window.ImageColorPicker;
    } else if (toolId === 'image-preview-tool') {
      handlerModule = window.ImagePreviewTool;
    } else if (['webp-to-jpg', 'webp-to-png', 'jpg-to-webp', 'png-to-webp', 'gif-to-jpg', 'gif-to-png', 'bmp-to-jpg', 'bmp-to-png', 'svg-to-png', 'svg-to-jpg'].includes(toolId)) {
      targetContainerId = 'tool-image-converter';
      handlerModule = window.ImageConverter;
      if (handlerModule) handlerModule.setPreset(toolId);
    } else if (toolId === 'zip-creator' || toolId === 'download-all-zip') {
      targetContainerId = 'tool-zip-creator';
      handlerModule = window.ZipCreator;
    } else if (toolId === 'zip-extractor') {
      handlerModule = window.ZipExtractor;
    } else if (toolId === 'file-analyzer') {
      handlerModule = window.FileAnalyzer;
    } else if (toolId === 'file-previewer') {
      handlerModule = window.FilePreviewer;
    } else if (toolId === 'file-renamer') {
      handlerModule = window.FileRenamer;
    } else if (toolId === 'batch-processor') {
      handlerModule = window.BatchProcessor;
    } else if (toolId === 'qr-generator') {
      targetContainerId = 'tool-qr-generator';
      handlerModule = window.QRCodeGenerator;
      if (handlerModule && typeof handlerModule.reset === 'function') {
        handlerModule.reset();
      }
    } else if (toolId === 'pvc-card-maker') {
      targetContainerId = 'tool-pvc-card-maker';
      handlerModule = window.PVCCardMaker;
      if (handlerModule && typeof handlerModule.open === 'function') {
        handlerModule.open();
      }
    } else if (toolId === 'ocr-scanner') {
      targetContainerId = 'tool-ocr-scanner';
      handlerModule = window.OCRScanner;
    } else if (toolId === 'photo-signature-resizer') {
      targetContainerId = 'tool-photo-signature-resizer';
      handlerModule = window.PhotoSignatureResizer;
    } else if (toolId === 'json-formatter') {
      targetContainerId = 'tool-json-formatter';
      handlerModule = window.JSONFormatter;
    } else if (toolId === 'color-palette-generator') {
      targetContainerId = 'tool-color-palette-generator';
      handlerModule = window.ColorPaletteGenerator;
    } else if (toolId === 'invoice-generator') {
      targetContainerId = 'tool-invoice-generator';
      handlerModule = window.InvoiceGenerator;
    } else if (toolId === 'passport-photo-maker') {
      targetContainerId = 'tool-passport-photo-maker';
      handlerModule = window.PassportPhotoMaker;
    } else if (toolId === 'password-generator') {
      targetContainerId = 'tool-password-generator';
    } else if (toolId === 'password-strength-checker') {
      targetContainerId = 'tool-password-strength-checker';
    } else if (toolId === 'passphrase-generator') {
      targetContainerId = 'tool-passphrase-generator';
    } else if (toolId === 'pin-generator') {
      targetContainerId = 'tool-pin-generator';
    } else if (toolId === 'random-token-generator') {
      targetContainerId = 'tool-random-token-generator';
    } else if (toolId === 'text-encryptor') {
      targetContainerId = 'tool-text-encryptor';
    } else if (toolId === 'text-decryptor') {
      targetContainerId = 'tool-text-decryptor';
    } else if (toolId === 'file-encryptor') {
      targetContainerId = 'tool-file-encryptor';
      if (window.SecurityTools && window.SecurityTools.handleFileEncryptorFiles) {
        handlerModule = { handleFiles: window.SecurityTools.handleFileEncryptorFiles };
      }
    } else if (toolId === 'file-decryptor') {
      targetContainerId = 'tool-file-decryptor';
      if (window.SecurityToolsP2 && window.SecurityToolsP2.handleFileDecryptorFiles) {
        handlerModule = { handleFiles: window.SecurityToolsP2.handleFileDecryptorFiles };
      }
    } else if (toolId === 'hash-generator') {
      targetContainerId = 'tool-hash-generator';
    } else if (toolId === 'file-checksum-verifier') {
      targetContainerId = 'tool-file-checksum-verifier';
      if (window.SecurityToolsP2 && window.SecurityToolsP2.handleChecksumFiles) {
        handlerModule = { handleFiles: window.SecurityToolsP2.handleChecksumFiles };
      }
    } else if (toolId === 'hmac-generator') {
      targetContainerId = 'tool-hmac-generator';
    } else if (toolId === 'uuid-generator') {
      targetContainerId = 'tool-uuid-generator';
    } else if (toolId === 'jwt-decoder') {
      targetContainerId = 'tool-jwt-decoder';
    } else if (toolId === 'totp-authenticator') {
      targetContainerId = 'tool-totp-authenticator';
    } else if (toolId === 'certificate-decoder') {
      targetContainerId = 'tool-certificate-decoder';
      if (window.SecurityToolsP2 && window.SecurityToolsP2.handleCertFiles) {
        handlerModule = { handleFiles: window.SecurityToolsP2.handleCertFiles };
      }
    } else if (toolId === 'barcode-generator') {
      targetContainerId = 'tool-barcode-generator';
    }

    const targetEl = document.getElementById(targetContainerId);
    if (targetEl) {
      targetEl.classList.remove('hidden');
    }

    if (preloadedFiles && handlerModule && typeof handlerModule.handleFiles === 'function') {
      handlerModule.handleFiles(preloadedFiles);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return {
    init,
    openTool,
    showHomeView,
    setFilter,
    handleUniversalFiles,
    setQuickDropState,
    resetAllToolStates,
    resetToolState,
    getTools: () => TOOLS_DATA
  };
})();

document.addEventListener('DOMContentLoaded', () => {

  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
  }
  App.init();
});
