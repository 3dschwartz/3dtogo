import {mountHeader} from './ui/header.js';
import {mountToolbar} from './ui/toolbar.js';
import {mountOutliner} from './ui/outliner.js';
import {mountProperties} from './ui/properties.js';
import {mountStatusbar} from './ui/statusbar.js';
import {mountViewport} from './ui/viewport.js';
import {mountShading} from './ui/shading.js';

const $=id=>document.getElementById(id);
mountHeader($('header'));
mountToolbar($('toolbar'));
mountOutliner($('outliner'));
mountProperties($('properties'));
mountStatusbar($('statusbar'));
const vp=mountViewport($('viewport'));
mountShading($('viewport'),vp.setShading);

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
