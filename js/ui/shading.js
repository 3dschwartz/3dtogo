import {state} from '../core/state.js';
import {t} from '../core/i18n.js';
const S='fill="none" stroke="currentColor" stroke-width="1.4"';
const MODES=[
 ['wire',`<circle cx="10" cy="10" r="7" ${S}/><ellipse cx="10" cy="10" rx="3" ry="7" ${S}/><path d="M3 10h14" ${S}/>`],
 ['solid',`<circle cx="10" cy="10" r="7" fill="currentColor"/>`],
 ['material',`<circle cx="10" cy="10" r="7" ${S}/><path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor"/>`],
 ['licht',`<circle cx="10" cy="10" r="3.5" fill="currentColor"/><path d="M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M4.3 15.7l1.8-1.8M13.9 6.1l1.8-1.8" ${S}/>`],
 ['eevee',`<circle cx="10" cy="10" r="7" ${S}/><circle cx="7.5" cy="7.5" r="2.2" fill="currentColor"/><path d="M5 14.5a7 7 0 0 0 10-10a9 9 0 0 1-10 10z" fill="currentColor"/>`],
 ['normal',`<circle cx="10" cy="12" r="5.5" ${S}/><path d="M10 12V2M7 5l3-3 3 3" ${S}/>`]
];
// Darstellungs-Icons als HTML-Baustein für die Kopfzeile (Klicks verarbeitet header.js über data-m)
export const shadingHtml=()=>`<span class="shading" role="group">`+MODES.map(([id,svg])=>
  `<button data-m="${id}" title="${t('shade.'+id)}" aria-label="${t('shade.'+id)}"${state.shade===id?' class="active"':''}><svg width="18" height="18" viewBox="0 0 20 20">${svg}</svg></button>`).join('')+`</span><button class="flat${state.grid?' active':''}" data-g="grid" title="${t('view.grid')}" aria-label="${t('view.grid')}"><svg width="18" height="18" viewBox="0 0 20 20"><path d="M3 7h14M3 13h14M7 3v14M13 3v14" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button><input type="range" class="gridalpha" data-g="alpha" min="0" max="1" step="0.05" value="${state.gridTransp}" title="${t('view.gridalpha')}" aria-label="${t('view.gridalpha')}">`;
