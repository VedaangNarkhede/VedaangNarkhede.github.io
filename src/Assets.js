const raster = /^[a-z0-9][a-z0-9_-]*\.(?:avif|gif|jpe?g|png|webp)$/i;

export function assetUrl(directory, path) {
  if (typeof path !== 'string') return '';
  const [folder, file, ...extra] = path.split('/');
  if (folder !== directory || extra.length || !raster.test(file ?? '')) return '';
  return import.meta.env.BASE_URL + folder + '/' + file;
}
