// Every icon of the interface, drawn for this game on a 24 x 24 grid.
const PATHS = {
  play: 'M6 3.4v17.2a1 1 0 0 0 1.5.9l14.2-8.6a1 1 0 0 0 0-1.8L7.5 2.5A1 1 0 0 0 6 3.4z',
  coin: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.3a6.7 6.7 0 1 1 0 13.4 6.7 6.7 0 0 1 0-13.4zm-1.4 3.2v7h2.8v-7z',
  heart: 'M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.6A5 5 0 0 1 22 8c0 4-3 7.5-10 13z',
  bolt: 'M13.5 2 4 13.5h6.5L9 22l11-12.5h-7z',
  garage: 'M2 10 12 3l10 7v11h-3v-9H5v9H2zM7 14h10v2.5H7zM7 18.5h10V21H7z',
  today: 'M7 2h2.5v2h5V2H17v2h4v17H3V4h4zM5.5 10v8.5h13V10zM10 12l5 2.3-5 2.3z',
  back: 'M15.5 4l-8 8 8 8 2-2-6-6 6-6z',
  next: 'M8.5 4l8 8-8 8-2-2 6-6-6-6z',
  lock: 'M7 10V7.5a5 5 0 0 1 10 0V10h2v11H5V10zm2.5 0h5V7.5a2.5 2.5 0 0 0-5 0z',
  sound: 'M3 9v6h4l6 5V4L7 9zM15.5 8.5v7a4 4 0 0 0 0-7zM15.5 3.5v2.6a7 7 0 0 1 0 11.8v2.6a9.5 9.5 0 0 0 0-17z',
  mute: 'M3 9v6h4l6 5V4L7 9zM16 8l2.5 2.5L21 8l1.5 1.5L20 12l2.5 2.5L21 16l-2.5-2.5L16 16l-1.5-1.5L17 12l-2.5-2.5z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  share: 'M13 3l9 7.5-9 7.5v-4.5c-5 0-8 1.5-10 6.5 0-7 3.5-12 10-12.5z',
  home: 'M12 3 2 11.5h3V21h5v-6h4v6h5v-9.5h3z',
  star: 'M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-6.9L2 9.3l7-.8z',
  flag: 'M5 2h2.5v1.5H20L17 8.5l3 5H7.5V22H5z',
  shield: 'M12 2 3.5 5v6.5c0 5 3.5 8.5 8.5 10.5 5-2 8.5-5.5 8.5-10.5V5z',
  tyre: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
  flame: 'M12.5 2c.5 4-6 6-6 12.5a6 6 0 0 0 12 0c0-2.5-1.2-4.2-2.3-5.7-.3 1.5-1 2.3-2 2.7.5-3.5.3-7-1.7-9.5z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.4 4.5h2.8v4.8l3.4 2-1.4 2.3-4.8-2.8z',
  eye: 'M12 5C6.5 5 3 9 1.5 12 3 15 6.5 19 12 19s9-4 10.5-7C21 9 17.5 5 12 5zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  leaf: 'M20 3C9 3 4 8 4 14c0 1.5.3 2.8.8 4L3 20l1.5 1.5 2-2C14 22 21 16 20 3z',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', PATHS[name]); path.setAttribute('fill-rule', 'evenodd');
  svg.append(path); return svg;
}

// Fills every <i data-icon="name"> of the page.
export function fillIcons(root = document) { for (const el of root.querySelectorAll('[data-icon]')) el.replaceChildren(icon(el.dataset.icon)); }
