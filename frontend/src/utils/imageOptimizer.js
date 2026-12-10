/**
 * Client-Side Adaptive Image Optimizer & WebP Text Converter
 * Automatically resizes and adaptively compresses images into lightweight WebP
 * Data-URL text (`data:image/webp;base64,...`) under a strict KB cap so
 * database storage stays tiny even with thousands of products!
 */
export async function compressAndOptimizeImage(
  file,
  maxWidth = 850,
  maxHeight = 850,
  quality = 0.78,
  targetMaxKB = 65
) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('Selected file is not an image'));
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;

      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate aspect-ratio preserved dimensions
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const encodeAt = (w, h, q) => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL('image/webp', q);
        };

        let currentQuality = quality;
        let compressedBase64 = encodeAt(width, height, currentQuality);

        // Adaptive quality step-down to keep saved WebP text under targetMaxKB
        while (
          compressedBase64.length / 1024 > targetMaxKB &&
          currentQuality > 0.42
        ) {
          currentQuality = Math.max(0.42, Number((currentQuality - 0.08).toFixed(2)));
          compressedBase64 = encodeAt(width, height, currentQuality);
        }

        // If still over target cap (very complex/detailed image), scale down once more
        if (compressedBase64.length / 1024 > targetMaxKB && width > 480 && height > 320) {
          width = Math.round(width * 0.8);
          height = Math.round(height * 0.8);
          compressedBase64 = encodeAt(width, height, Math.max(0.55, currentQuality));
        }

        const originalSizeKB = (file.size / 1024).toFixed(1);
        const compressedSizeKB = (compressedBase64.length / 1024).toFixed(1);
        const rawSavings = Math.round(
          ((file.size - compressedBase64.length) / Math.max(1, file.size)) * 100
        );

        resolve({
          dataUrl: compressedBase64,
          originalSizeKB,
          compressedSizeKB,
          savings: Math.max(0, rawSavings),
          format: compressedBase64.startsWith('data:image/webp') ? 'WebP' : 'Compressed',
          width,
          height,
        });
      };

      img.onerror = (err) => reject(err);
    };

    reader.onerror = (err) => reject(err);
  });
}
