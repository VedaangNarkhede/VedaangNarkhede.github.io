import './Rime.css';

export function thaw(layer, picture, animate) {
  const [valley, rim, ice, glint] = ['rime-valley', 'rime-rim', 'rime-surface', 'rime-glint'].map(name => {
    const element = document.createElement('div');
    element.className = name;
    return element;
  });
  valley.style.backgroundImage = 'url("' + picture.currentSrc + '")';
  layer.replaceChildren(valley, rim, ice, glint);
  animate(valley, [
    {transform: 'scale(1.17)'}, {transform: 'scale(1)'}
  ], {duration: 6200, easing: 'cubic-bezier(.47,.04,.34,.98)', fill: 'both'});
  animate(valley, [{opacity: 1}, {opacity: 0}], {
    delay: 3700, duration: 1600, easing: 'ease-in-out', fill: 'both'
  });

  const fronts = [
    [0,    .001, .001, .001],
    [.12,  .04,  .001, .001],
    [.26,  .25,  .04,  .001],
    [.42,  .50,  .29,  .09],
    [.58,  .82,  .61,  .38],
    [.77, 1.22,  .94,  .92],
    [1,   2.12, 1.67, 1.61],
  ];
  function clearGlass(element, duration, delay) {
    const frames = fronts.map(([offset, valley, left, right]) => {
      const size = (width, height) => (width * 100).toFixed(2) + '% ' + (height * 100).toFixed(2) + '%';
      return {
        maskSize: ['100% 100%', size(valley * 1.28, valley * 1.65),
          size(left * 1.05, left * .91), size(right * .97, right * 1.28)].join(', '),
        offset
      };
    });
    animate(element, frames, {delay, duration, easing: 'linear', fill: 'both'});
  }
  clearGlass(ice, 5450, 40);
  clearGlass(rim, 5560, 105);
  animate(ice, [{opacity: .97}, {opacity: .97, offset: .63}, {opacity: 0}], {
    duration: 5750, easing: 'linear', fill: 'both'
  });
  animate(rim, [{opacity: .84}, {opacity: .72, offset: .67}, {opacity: 0}], {
    duration: 5850, easing: 'ease-in', fill: 'both'
  });
  animate(glint, [
    {opacity: 0, transform: 'translate(-13%,6%) scaleX(.65)'},
    {opacity: .74, offset: .34}, {opacity: .25, offset: .68},
    {opacity: 0, transform: 'translate(14%,-8%) scaleX(1.11)'}
  ], {duration: 2700, easing: 'ease-in-out', fill: 'both'});
}
