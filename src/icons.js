const paths = {
  leaf: '<path d="M5 16C1 6 10 2 21 3c0 11-5 16-12 14M3 22 17 7"/>',
  cycle: '<path d="M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5"/>',
  book: '<path d="M12 5v16M12 5C8 2 4 3 2 4v15c3-1 6-1 10 2 4-3 7-3 10-2V4c-3-1-6-2-10 1Z"/>',
  star: '<path d="m12 2 2.7 6.3L22 9l-5.5 4.7 1.7 7.3-6.2-3.8L5.8 21l1.7-7.3L2 9l7.3-.7Z"/>',
  heart: '<path d="M20.5 4.5a5.3 5.3 0 0 0-7.5 0L12 6l-1-1.5a5.3 5.3 0 0 0-7.5 7.5L12 21l8.5-9a5.3 5.3 0 0 0 0-7.5Z"/>',
  bug: '<ellipse cx="12" cy="14" rx="5" ry="7"/><path d="M9 8V5l-2-2m8 5V5l2-2M7 11H3m4 5H2m5 3-3 3m13-11h4m-4 5h5m-5 3 3 3M12 8v12"/>',
  fish: '<path d="M2 12c5-9 11-9 16-3l4-3v12l-4-3C13 21 7 21 2 12Z"/><circle cx="8" cy="11" r="1"/><path d="m10 5 5-3v5m-5 12 5 3v-5"/>',
  bird: '<path d="M3 18c6-1 5-6 7-10 2-4 7-4 9 0l3 2-4 1c1 9-9 11-15 7Z"/><path d="m4 13 7 2 3-4m-4 9-1 3m5-4 1 4"/><circle cx="16" cy="8" r=".5"/>',
  paw: '<ellipse cx="12" cy="17" rx="6" ry="5"/><ellipse cx="4" cy="10" rx="2.5" ry="3"/><ellipse cx="9" cy="5" rx="2.5" ry="3"/><ellipse cx="16" cy="5" rx="2.5" ry="3"/><ellipse cx="21" cy="11" rx="2" ry="3"/>',
  human: '<circle cx="12" cy="5" r="3"/><path d="M4 11h16m-8-3v8m0-3L6 22m6-9 6 9"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3v.1"/>',
  spark: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/>',
  lock: '<rect x="5" y="10" width="14" height="12" rx="3"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v3"/>',
  check: '<path d="m5 12 4 4L20 5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
};
export function icon(name, cls = '') {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.leaf}</svg>`;
}

export function orbitArt() {
  return `<div class="orbit-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="orbit orbit-three"></div>
    <div class="planet"><svg viewBox="0 0 260 260" fill="none"><circle cx="130" cy="130" r="112" fill="#e0e8cb"/><path d="M37 89c26-35 52-40 66-25 10 10-3 25 12 35 12 8 33-5 43 8 9 12-10 23-6 38 4 17-6 39-19 45-20 9-25-20-35-29-12-12-36-2-40-23-3-15-30-18-21-49Z" fill="#7e9b78"/><path d="M173 34c27 12 47 30 58 56-23 20-53 13-63-9-8-18 18-27 5-47ZM181 148c15-16 46-9 49 7-8 25-27 48-51 61-7-22-15-49 2-68Z" fill="#7e9b78"/><path d="M32 116c50 18 147 26 201 0M51 180c45-11 112-10 159 0" stroke="#f8faef" stroke-width="1.5" opacity=".6"/><ellipse cx="130" cy="130" rx="56" ry="112" stroke="#f8faef" opacity=".45"/><circle cx="130" cy="130" r="111" stroke="#55795b" stroke-opacity=".2"/></svg><span class="planet-spark">✦</span></div>
    <span class="orbit-badge ob-one">${icon('bird')}</span><span class="orbit-badge ob-two">${icon('fish')}</span><span class="orbit-badge ob-three">${icon('paw')}</span><span class="orbit-badge ob-four">${icon('bug')}</span>
    <span class="orbit-dot od-one"></span><span class="orbit-dot od-two"></span><span class="orbit-label">EVERY LIFE IS A NEW BEGINNING</span>
  </div>`;
}
