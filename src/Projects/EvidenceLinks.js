const origins = new Set([
  'https://github.com',
  'https://www.kaggle.com',
  'https://kaggle.com',
  'https://data.mendeley.com',
  'https://zenodo.org',
  'https://loki.disi.unitn.it',
  'https://kedema.org',
  'https://r0k.us',
  'https://doi.org'
]);

export function supportsEvidenceSource(url) {
  return origins.has(url.origin);
}
