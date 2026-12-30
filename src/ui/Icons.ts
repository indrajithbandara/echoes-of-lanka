import type { SymbolId } from '../types/game';

export function getSymbolSvg(id: SymbolId, size = 24): string {
  if (id === 'sun') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="16" cy="16" r="6.2" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.22"/>
      <g stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <line x1="16" y1="3" x2="16" y2="7"/>
        <line x1="16" y1="25" x2="16" y2="29"/>
        <line x1="3" y1="16" x2="7" y2="16"/>
        <line x1="25" y1="16" x2="29" y2="16"/>
        <line x1="6.8" y1="6.8" x2="9.6" y2="9.6"/>
        <line x1="22.4" y1="22.4" x2="25.2" y2="25.2"/>
        <line x1="25.2" y1="6.8" x2="22.4" y2="9.6"/>
        <line x1="9.6" y1="22.4" x2="6.8" y2="25.2"/>
      </g>
    </svg>`;
  }
  if (id === 'lotus') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M16 5 C19.5 11, 20 17, 16 23 C12 17, 12.5 11, 16 5 Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.25"/>
      <path d="M16 23 C10 21, 7.5 15, 9.5 10 C13 13, 15 17.5, 16 23 Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/>
      <path d="M16 23 C22 21, 24.5 15, 22.5 10 C19 13, 17 17.5, 16 23 Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/>
      <path d="M16 23 C10 24.5, 5.5 22, 4.5 17.5 C8.5 18.5, 12.5 20.5, 16 23 Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.1"/>
      <path d="M16 23 C22 24.5, 26.5 22, 27.5 17.5 C23.5 18.5, 19.5 20.5, 16 23 Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.1"/>
      <path d="M10 26.5 Q16 28 22 26.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="16" cy="16" r="10.5" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.12"/>
    <circle cx="16" cy="16" r="3.4" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.32"/>
    <g stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
      <line x1="16" y1="5.5" x2="16" y2="12.6"/>
      <line x1="16" y1="19.4" x2="16" y2="26.5"/>
      <line x1="5.5" y1="16" x2="12.6" y2="16"/>
      <line x1="19.4" y1="16" x2="26.5" y2="16"/>
      <line x1="8.6" y1="8.6" x2="13.6" y2="13.6"/>
      <line x1="18.4" y1="18.4" x2="23.4" y2="23.4"/>
      <line x1="23.4" y1="8.6" x2="18.4" y2="13.6"/>
      <line x1="13.6" y1="18.4" x2="8.6" y2="23.4"/>
    </g>
  </svg>`;
}

export const UI_ICONS = {
  soundOn: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  soundOff: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
  pause: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`,
  jump: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 14 12 8 18 14"/><line x1="12" y1="8" x2="12" y2="20"/></svg>`,
  run: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  interact: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4"/><path d="M12 18v4"/><path d="M4.93 4.93l2.83 2.83"/><path d="M16.24 16.24l2.83 2.83"/><circle cx="12" cy="12" r="4"/></svg>`,
};
