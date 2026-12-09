/* Compression des photos avant leur envoi : les fichiers déposés sont allégés pour un affichage rapide sur mobile. */
window.IMMO = window.IMMO || {};

(function (IMMO) {
  'use strict';

  const MAX_SIDE = 1600;
  const QUALITY = 0.72;
  const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/webp': '.webp' };

  // Le PNG est converti en WebP : la transparence est conservée et le fichier reste léger.
  function outputType(type) {
    return type === 'image/png' ? 'image/webp' : type;
  }

  function decode(file) {
    if (typeof createImageBitmap === 'function') return createImageBitmap(file);
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image_unreadable')); };
      image.src = url;
    });
  }

  // Renvoie le fichier d'origine si le format n'est pas pris en charge ou si le résultat n'est pas plus léger.
  IMMO.compressPhoto = async function (file) {
    const type = outputType(file.type);
    if (!EXTENSIONS[type]) return file;

    let source;
    try {
      source = await decode(file);
    } catch {
      return file;
    }

    const scale = Math.min(1, MAX_SIDE / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (typeof source.close === 'function') source.close();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
    if (!blob || blob.size >= file.size) return file;

    const name = `${file.name.replace(/\.[^.]+$/, '')}${EXTENSIONS[type]}`;
    return new File([blob], name, { type, lastModified: Date.now() });
  };
})(window.IMMO);
