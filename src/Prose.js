const emphasis = /\*\*(?=[^\s*])([^*\r\n]*?[^\s*])\*\*/g;

export function plainProse(value) {
  return value.replace(emphasis, '$1');
}

export function writeProse(node, value) {
  node.classList.add('portfolio-prose');
  node.replaceChildren();
  let index = 0;
  for (const match of value.matchAll(emphasis)) {
    node.append(value.slice(index, match.index));
    const strong = document.createElement('strong');
    strong.textContent = match[1];
    node.append(strong);
    index = match.index + match[0].length;
  }
  node.append(value.slice(index));
  return node;
}
