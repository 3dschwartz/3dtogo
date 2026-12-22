import './core/nozoom.js';
import './core/keys.js';
import {mountViewport} from './ui/viewport.js';
import {mountHeader} from './ui/header.js';
import {mountToolbar} from './ui/toolbar.js';
import {mountOutliner} from './ui/outliner.js';
import {mountProperties} from './ui/properties.js';
import {mountBottomBar} from './ui/bottombar.js';
import {mountSideTab} from './ui/sidetab.js';
import {mountTransform} from './ui/transform.js';
import {mountProjects} from './ui/projects.js';
import {initSession} from './core/session.js';

const $=id=>document.getElementById(id);
mountViewport($('viewport'));   // zuerst: berechnet Auswahlzähler und Mittelpunkt für die untere Leiste
mountHeader($('header'));
mountToolbar($('toolbar'));
mountOutliner($('outliner'));
mountProperties($('properties'));
mountSideTab($('main'));
mountTransform($('transform'));
mountProjects();
mountBottomBar($('statusbar'));

initSession();   // letztes Projekt öffnen bzw. neues Projekt anlegen; Autosave

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
