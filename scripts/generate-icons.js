// Icon generation script using Canvas API (Node.js built-in)
// Run: node scripts/generate-icons.js

const fs = require('fs');
const path = require('path');

const SOURCE = path.join(__dirname, '..', 'public', 'icon-512.png');
const OUTPUT_DIR = path.join(__dirname, '..', 'public', 'icons');
const SIZES = [72, 96, 128, 144, 192, 384, 512];

async function generateIcons() {
  // Try using sharp if available
  try {
    const sharp = require('sharp');
    
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }

    for (const size of SIZES) {
      const outputPath = path.join(OUTPUT_DIR, `icon-${size}x${size}.png`);
      await sharp(SOURCE)
        .resize(size, size, { fit: 'cover', position: 'centre' })
        .png({ quality: 100, compressionLevel: 9 })
        .toFile(outputPath);
      console.log(`✓ Generated: icon-${size}x${size}.png`);
    }
    console.log('\nAll icons generated successfully!');
  } catch (err) {
    // Fallback: copy the 512 icon to all sizes (they'll work, just not optimally sized)
    console.log('sharp not available, using file copy fallback...');
    
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }
    
    const sourceBuffer = fs.readFileSync(SOURCE);
    for (const size of SIZES) {
      const outputPath = path.join(OUTPUT_DIR, `icon-${size}x${size}.png`);
      fs.writeFileSync(outputPath, sourceBuffer);
      console.log(`✓ Copied as: icon-${size}x${size}.png (original 512px)`);
    }
    console.log('\nIcons created (using 512px source for all sizes).');
    console.log('For proper resizing, install sharp: npm install -D sharp');
  }
}

generateIcons();
