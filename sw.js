const V='3dtogo-v26';
const FILES=['./',
'css/layout.css',
'css/theme.css',
'index.html',
'js/core/array.js',
'js/core/commands.js',
'js/core/editmesh.js',
'js/core/i18n.js',
'js/core/keys.js',
'js/core/layers.js',
'js/core/meshops.js',
'js/core/modifiers.js',
'js/core/nozoom.js',
'js/core/primitives.js',
'js/core/project.js',
'js/core/session.js',
'js/core/side.js',
'js/core/solidify.js',
'js/core/state.js',
'js/lang/de.js',
'js/lang/en.js',
'js/main.js',
'js/platform/storage.js',
'js/ui/bottombar.js',
'js/ui/header.js',
'js/ui/outliner.js',
'js/ui/projects.js',
'js/ui/properties.js',
'js/ui/shading.js',
'js/ui/sidetab.js',
'js/ui/toolbar.js',
'js/ui/transform.js',
'js/ui/viewcube.js',
'js/ui/viewport.js',
'lib/fflate/fflate.js',
'lib/three/addons/controls/OrbitControls.js',
'lib/three/addons/lines/LineMaterial.js',
'lib/three/addons/lines/LineSegments2.js',
'lib/three/addons/lines/LineSegmentsGeometry.js',
'lib/three/three.core.js',
'lib/three/three.module.js',
'js/io/exchange.js',
'js/io/fbx.js',
'lib/three/addons/loaders/GLTFLoader.js',
'lib/three/addons/loaders/FBXLoader.js',
'lib/three/addons/loaders/STLLoader.js',
'lib/three/addons/exporters/GLTFExporter.js',
'lib/three/addons/exporters/STLExporter.js',
'lib/three/addons/utils/BufferGeometryUtils.js',
'lib/three/addons/utils/SkeletonUtils.js',
'lib/three/addons/curves/NURBSCurve.js',
'lib/three/addons/curves/NURBSUtils.js',
'manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==V).map(n=>caches.delete(n)))));self.clients.claim();});
// Netzwerk zuerst: online kommt immer die neueste Version, offline wird aus dem Cache geladen
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{
    if(r.ok){const c=r.clone(); caches.open(V).then(x=>x.put(e.request,c));}
    return r;
  }).catch(()=>caches.match(e.request)));
});
