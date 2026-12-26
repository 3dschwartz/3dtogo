# 3dtogo – Struktur
`index.html` Grundgerüst · `sw.js` Offline-Cache (bei Änderungen Version + FILES pflegen) · `manifest.webmanifest`
`css/` layout.css (Aufbau), theme.css (Farben, Buttons)
`lib/` three.js, fflate (nicht ändern)

## js/core
- state.js Zustand, set/on · commands.js Undo/Redo (history), actions · keys.js Tastenkürzel
- editmesh.js Netzdaten, Löschen, Geometrie · meshops.js Extrude, Subdivide, Connect · solidify.js, array.js Modifikatoren (Reihenfolge: Solidify, dann Array)
- primitives.js · layers.js · project.js (.3dtogo lesen/schreiben) · session.js Autosave, Projekte
- i18n.js · side.js rechte Leiste · nozoom.js

## js/ui
- viewport.js Szene, Auswahl, fast alle actions (Join, Apply, Solidify, Material, Array, Schwerpunkt zentrieren, Mausrad: INVERT_WHEEL)
- header.js obere Leiste (VERSION) · toolbar.js linke Leiste
- transform.js Transformieren-Panel (XYZ, Anwenden) · properties.js Material + Modifikatoren
- outliner.js Ebenen · projects.js · shading.js · viewcube.js · bottombar.js (Undo/Redo) · numbar.js, statusbar.js, sidetab.js

`js/lang/` de.js, en.js · `js/platform/storage.js` Speicher · `js/main.js` Start
