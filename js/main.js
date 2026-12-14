import './core/keys.js';
import {mountViewport} from './ui/viewport.js';
import {mountHeader} from './ui/header.js';
import {mountToolbar} from './ui/toolbar.js';
import {mountOutliner} from './ui/outliner.js';
import {mountProperties} from './ui/properties.js';
import {mountNumbar} from './ui/numbar.js';
import {mountStatusbar} from './ui/statusbar.js';

const $=id=>document.getElementById(id);
mountViewport($('viewport'));   // zuerst: berechnet Auswahlzähler und Mittelpunkt für Statusleiste/Numbar
mountHeader($('header'));
mountToolbar($('toolbar'));
mountOutliner($('outliner'));
mountProperties($('properties'));
mountNumbar($('numbar'));
mountStatusbar($('statusbar'));

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
