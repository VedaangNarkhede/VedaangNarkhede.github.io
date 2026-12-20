export function initials(label) {
  const words = label.trim().split(/\s+/u);
  const letters = words.length < 2 ? Array.from(words[0]).slice(0, 2) : [Array.from(words[0])[0], Array.from(words.at(-1))[0]];
  return letters.join('').toLocaleUpperCase();
}

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function link(address, text, className) {
  const anchor = element('a', className, text);
  const url = URL.canParse(address) ? new URL(address) : null;
  if (url && (url.protocol === 'https:' || url.protocol === 'mailto:')) anchor.href = url.href;
  return anchor;
}
