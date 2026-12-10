/** Read the public website's product cards rather than keeping a second catalog. */
export function storefrontBase() {
  const local = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const fallback = local ? `http://${window.location.hostname}:5500` : 'https://www.telaqua.in';
  return new URL(import.meta.env.VITE_STOREFRONT_URL || fallback).origin;
}

export function parseWebsiteCatalog(html, base, Parser = DOMParser) {
  const document = new Parser().parseFromString(html, 'text/html');
  const cards = [...document.querySelectorAll('.pl-track .pl-card')];
  if (!cards.length) throw new Error('No product cards found on the website.');
  const seen = new Set();
  return cards.map((card) => {
    const name = card.querySelector('.pl-name')?.textContent?.trim();
    if (!name) throw new Error('A website product is missing its name.');
    const id = card.dataset.productId || card.querySelector('[data-product-id]')?.dataset.productId ||
      card.querySelector('[data-prebook]')?.dataset.prebook || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!id || seen.has(id)) throw new Error(`The website has a missing or duplicate product ID: ${id || name}`);
    seen.add(id);
    const imageElement = card.querySelector('.pl-media img');
    const imagePath = imageElement?.getAttribute('src') || '';
    const imageUrl = imagePath ? new URL(imagePath, `${base}/`) : null;
    const fallbackPath = imageElement?.getAttribute('data-fallback-src') || '';
    const fallbackUrl = fallbackPath ? new URL(fallbackPath, `${base}/`) : null;
    const priceText = card.querySelector('.pl-price')?.textContent?.trim() || '';
    const priceNumber = priceText.replace(/[^\d.]/g, '');
    return {
      id, name,
      description: card.querySelector('.pl-desc')?.textContent?.trim() || '',
      category: card.querySelector('.pl-tag')?.textContent?.trim() || '',
      image: imageUrl?.origin === base ? imageUrl.href : '',
      fallbackImage: fallbackUrl?.origin === base ? fallbackUrl.href : '',
      price: priceNumber && Number.isFinite(Number(priceNumber)) ? Number(priceNumber) : null,
      status: card.querySelector('.pl-badge') ? 'Coming soon' : 'Available',
    };
  });
}

export async function getWebsiteCatalog() {
  const base = storefrontBase();
  const response = await fetch(`${base}/products.html`, { credentials: 'omit' });
  if (!response.ok) throw new Error(`Website catalog could not be loaded (HTTP ${response.status}).`);
  return parseWebsiteCatalog(await response.text(), base);
}
