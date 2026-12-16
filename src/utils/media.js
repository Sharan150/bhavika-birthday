import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../firebase';

/**
 * Compress an image File/Blob on an offscreen canvas.
 * Max width 1280px, JPEG quality 0.8.
 */
export function compressImage(fileOrBlob, maxWidth = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(fileOrBlob);

    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Canvas compression produced null blob'));
            return;
          }
          resolve({ blob, width, height });
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };

    img.src = url;
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Upload a media blob to Firebase Storage and return its download URL.
 * Falls back to a compact data URL if Storage bucket/CORS is unavailable.
 */
export async function uploadMedia(blob, folder = 'media', ext = 'jpg') {
  const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `${folder}/${uniqueId}.${ext}`;
  const fileRef = storageRef(storage, path);

  const contentType =
    blob.type ||
    (ext === 'jpg' || ext === 'jpeg'
      ? 'image/jpeg'
      : ext === 'png'
      ? 'image/png'
      : ext === 'mp4'
      ? 'audio/mp4'
      : 'audio/webm');

  try {
    const snapshot = await uploadBytes(fileRef, blob, { contentType });
    const downloadUrl = await getDownloadURL(snapshot.ref);
    return downloadUrl;
  } catch (err) {
    console.warn('Firebase Storage upload failed, falling back to inline media:', err?.code || err?.message);
    if (ext === 'jpg' && blob.size > 350 * 1024) {
      const compact = await compressImage(blob, 760, 0.65);
      return blobToDataUrl(compact.blob);
    }
    return blobToDataUrl(blob);
  }
}
