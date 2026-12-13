import './core/keys.js';
import {mountViewport} from './ui/viewport.js';
import {mountShading} from './ui/shading.js';
import {mountHeader} from './ui/header.js';
import {mountToolbar} from './ui/toolbar.js';
import {mountOutliner} from './ui/outliner.js';
import {mountProperties} from './ui/properties.js';
import {mountStatusbar} from './ui/statusbar.js';

const $=id=>document.getElementById(id);
mountViewport($('viewport'));   // zuerst: berechnet Auswahlzähler für die Statusleiste
mountShading($('viewport'));
mountHeader($('header'));
mountToolbar($('toolbar'));
mountOutliner($('outliner'));
mountProperties($('properties'));
mountStatusbar($('statusbar'));

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
