const shapes = {
  play: '<path d="M5 4.4q0-2.9 2.7-1.5l13 7.5q2.5 1.6 0 3.2l-13 7.5Q5 22.5 5 19.6Z" fill="currentColor" stroke-width="1.5"/>',
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5" stroke-width="1.9"/><path d="M3 12h18"/>',
  map: '<path d="M2 5.5 8.7 3l6.6 2.6L22 3v15.5L15.3 21l-6.6-2.5L2 21zM8.7 3v15.5M15.3 5.6V21"/>',
  game: '<path d="M8 5.2c-3.8-.5-5 2.7-6.3 9.3-1 5.1 2.4 6.4 5.1 3.5l2.1-2h6.2l2.1 2c2.7 2.9 6.1 1.6 5.1-3.5C21 7.9 19.8 4.7 16 5.2Q12 6 8 5.2Z"/><path d="M5.2 11h4.4M7.4 8.8v4.4M15 12h.1m2.8-2.5h.1"/>',
  sound:
    '<path d="M2 9h4l5-4.8v15.6L6 15H2Z" fill="currentColor"/><path d="M15.3 8.3q3 3.7 0 7.4M18.8 5q6.2 7 0 14"/>',
  mute: '<path d="M2 9h4l5-4.8v15.6L6 15H2Z" fill="currentColor"/><path d="m16 9 6 6m-6 0 6-6"/>',
  settings:
    '<path fill="currentColor" fill-rule="evenodd" stroke-width="1.3" d="m9.7 1.5-.6 2.4-1.9.9-2.4-.9L2 8.2 4 10v3.8l-2 2 2.8 4.3 2.4-.9 1.9.9.6 2.4h4.6l.6-2.4 1.9-.9 2.4.9 2.8-4.3-2-2V10l2-1.8-2.8-4.3-2.4.9-1.9-.9-.6-2.4Zm6.4 10.5a4.1 4.1 0 1 1-8.2 0 4.1 4.1 0 1 1 8.2 0Z"/>',
  close: '<path d="m6 6 12 12M6 18 18 6" stroke-width="3.6"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="3.4"/>',
  pause: '<path d="M7.5 5v14m9-14v14" stroke-width="5"/>',
  restart: '<path d="M3 4v6h6M3.5 9a9 9 0 1 1 .4 7"/>',
  home: '<path d="m2 11 10-9 10 9m-17-2v12h5v-6h4v6h5V9"/>',
  star: '<path d="M12 1.6 15.4 8l7.2 1.1-5.1 5.2 1.1 7.2-6.6-3.3-6.6 3.3 1.1-7.2-5.1-5.2L8.6 8Z" fill="var(--star,#ffc918)" stroke-width="1.8"/>',
  left: '<path d="m15.5 5-7 7 7 7" stroke-width="4"/>',
  right: '<path d="m8.5 5 7 7-7 7" stroke-width="4"/>',
  jump: '<path d="M12 20V4M4 12l8-8 8 8" stroke-width="3.2"/>',
  pull: '<path d="m2 7 5 5-5 5m20-10-5 5 5 5M12 4v16" stroke-width="3"/>',
  time: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M15 5V3H3v12h2"/>',
}
export type Icon = keyof typeof shapes
export function icon(name: Icon) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5">${shapes[name]}</svg>`
}
