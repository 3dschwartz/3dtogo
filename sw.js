const V='3dtogo-v15';
const FILES=['./','index.html','manifest.webmanifest','css/theme.css','css/layout.css',
'js/main.js','js/core/state.js','js/core/i18n.js','js/core/editmesh.js','js/core/keys.js','js/core/meshops.js','js/core/layers.js','js/core/primitives.js','js/core/side.js','js/core/nozoom.js','js/core/commands.js','js/lang/de.js','js/lang/en.js',
'js/ui/header.js','js/ui/toolbar.js','js/ui/outliner.js','js/ui/properties.js','js/ui/bottombar.js','js/ui/viewport.js','js/ui/shading.js','js/ui/sidetab.js','js/ui/viewcube.js',
'lib/three/three.module.js','lib/three/three.core.js','lib/three/addons/controls/OrbitControls.js','lib/three/addons/lines/LineSegments2.js','lib/three/addons/lines/LineSegmentsGeometry.js','lib/three/addons/lines/LineMaterial.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==V).map(n=>caches.delete(n)))));self.clients.claim();});
self.addEventListener('fetch',e=>{e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));});
