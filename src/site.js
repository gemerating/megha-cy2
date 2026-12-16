async function loadArtworkGalleries() {
  const galleries = [
    { key: 'wip', element: document.getElementById('wip-gallery'), empty: 'The WIP image archive is taking shape.' },
    { key: 'final', element: document.getElementById('final-gallery'), empty: 'Finished images will be collected here.' }
  ].filter(gallery => gallery.element);

  try {
    const manifestPath = document.body.dataset.galleryManifest || 'gallery.json';
    const response = await fetch(manifestPath);
    if (!response.ok) throw new Error(`Gallery list returned ${response.status}`);
    const data = await response.json();

    for (const gallery of galleries) {
      renderGallery(gallery.element, data[gallery.key] || [], gallery.empty, response.url);
    }
  } catch (error) {
    console.warn('Could not load the image galleries:', error);
  }
}

function renderGallery(container, items, emptyMessage, manifestUrl) {
  container.replaceChildren();
  const pngs = items.filter(item => {
    const src = typeof item === 'string' ? item : item.src;
    return typeof src === 'string' && src.toLowerCase().endsWith('.png');
  });

  if (pngs.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-gallery';
    empty.textContent = emptyMessage;
    container.append(empty);
    return;
  }

  for (const item of pngs) {
    const entry = typeof item === 'string' ? { src: item } : item;
    const figure = document.createElement('figure');
    figure.className = 'gallery-card';

    const image = document.createElement('img');
    image.src = new URL(entry.src, manifestUrl).href;
    image.alt = entry.alt || entry.caption || 'Tzins artwork image';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.addEventListener('error', () => figure.remove(), { once: true });
    figure.append(image);

    if (entry.caption) {
      const caption = document.createElement('figcaption');
      caption.textContent = entry.caption;
      figure.append(caption);
    }
    container.append(figure);
  }
}

loadArtworkGalleries();
