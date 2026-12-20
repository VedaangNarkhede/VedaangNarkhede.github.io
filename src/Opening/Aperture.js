import './Aperture.css';

function makeMatrix() {
  const matrix = document.createElement('div');
  matrix.className = 'polar-matrix';
  matrix.setAttribute('aria-hidden','true');
  const sweep = document.createElement('div');
  sweep.className = 'polar-sweep';
  matrix.append(sweep);
  const samples = [
    [12, 25, '0101'], [35, 15, '1010'], [68, 21, '1100'], [86, 39, '0011'],
    [18, 63, '0110'], [37, 82, '1001'], [70, 75, '1011'], [88, 86, '0100']
  ];
  for (const [x, y, bits] of samples) {
    const sample = document.createElement('span');
    sample.className = 'polar-bits';
    sample.style.left = x + '%';
    sample.style.top = y + '%';
    sample.textContent = bits;
    matrix.append(sample);
  }
  return matrix;
}

export function showAperture(host) {
  const stage = document.createElement('section');
  stage.className = 'whiteout-opening';
  stage.setAttribute('aria-label','Portfolio entrance');
  stage.dataset.step = 'loading';
  const loader = document.createElement('div');
  loader.className = 'polar-loader';
  loader.setAttribute('role','status');
  loader.setAttribute('aria-label','Loading portfolio');
  const dial = document.createElement('div');
  dial.className = 'polar-dial';
  dial.setAttribute('aria-hidden','true');
  for (let i = 0; i < 4; i++) {
    const band = document.createElement('i');
    band.className = 'polar-band';
    dial.append(band);
  }
  loader.append(makeMatrix(), dial);
  stage.append(loader);
  host.replaceChildren(stage);
  return stage;
}
