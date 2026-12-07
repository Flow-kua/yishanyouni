export function loadImage(source: string) {
  const image = new Image();
  image.src = source;
  return image.decode().then(() => image);
}

export async function avatarImage(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  await Promise.all(Array.from(copy.querySelectorAll('image'), async node => {
    const sprite = await loadImage(node.getAttribute('href')!);
    const layer = document.createElement('canvas');
    layer.width = sprite.naturalWidth; layer.height = sprite.naturalHeight;
    layer.getContext('2d')!.drawImage(sprite, 0, 0);
    node.setAttribute('href', layer.toDataURL());
  }));
  const markup = new XMLSerializer().serializeToString(copy);
  return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup));
}
