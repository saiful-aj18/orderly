
export function optimizeImage(url, width = 600) {
  if (typeof url !== 'string' || !url) return url;

  try {
    // Cloudinary: .../upload/<existing transforms?>/v123/...
    if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
      if (/\/upload\/[^/]*(f_auto|q_auto)/.test(url)) return url;
      return url.replace(
        '/upload/',
        `/upload/f_auto,q_auto,c_limit,w_${width}/`
      );
    }

    // Unsplash
    if (url.includes('images.unsplash.com')) {
      const u = new URL(url);
      u.searchParams.set('w', String(width));
      u.searchParams.set('q', '75');
      u.searchParams.set('auto', 'format');
      u.searchParams.set('fit', 'crop');
      return u.toString();
    }
  } catch {
    // fall through
  }

  return url;
}

// srcSet for responsive cards (browser picks the smallest that fits).
export function imageSrcSet(url, widths = [320, 480, 720]) {
  if (typeof url !== 'string' || !url) return undefined;

  const isKnown =
    url.includes('res.cloudinary.com') ||
    url.includes('images.unsplash.com');

  if (!isKnown) return undefined;

  return widths.map((w) => `${optimizeImage(url, w)} ${w}w`).join(', ');
}