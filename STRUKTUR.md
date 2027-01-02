# 3dtogo – Struktur
`index.html` Grundgerüst · `sw.js` Offline-Cache (bei Änderungen Version + FILES pflegen) · `manifest.webmanifest`
`css/` layout.css (Aufbau), theme.css (Farben, Buttons)
`lib/` three.js, fflate (nicht ändern)

## js/core
- state.js Zustand, set/on · commands.js Undo/Redo (history), actions · keys.js Tastenkürzel
- editmesh.js Netzdaten, Löschen, Geometrie · meshops.js Extrude, Subdivide, Connect · loopinset.js Inset, Loop Cut (Bedienung: `startOp` in viewport.js) · solidify.js, array.js, mirror.js, boolean.js (BSP-CSG) Modifikatoren · modifiers.js Stapel (`o.mods`, jeder Typ beliebig oft; Objektmatrix `m` für Array bei Drehen/Skalieren; Boolean-Ziel über `setResolver`, Neuberechnung über `depSig`)
- primitives.js · layers.js · project.js (.3dtogo lesen/schreiben) · session.js Autosave, Projekte, Startdatei von GitHub (`START_URL`)
- i18n.js · side.js rechte Leiste · nozoom.js

## js/ui
- viewport.js Szene, Auswahl, fast alle actions (Join, Apply, Modifikatoren (hinzufügen, ändern, verschieben, anwenden), Normalen wenden, Umriss (`outlinePass`), Rendered-Ansicht (`envMap`, shade `eevee`), Drehpunkt, Drahtansicht mit orangem Ursprungsnetz, Material, Schwerpunkt zentrieren, Mausrad: INVERT_WHEEL), Bildobjekte (`o.image`) in allen Ansichten als Bild (`flatOf`)
- vr.js VR-Prototyp (WebXR, Quest): ansehen, bewegen, Ansichtswechsel (`look`), Sperre; Trigger markiert (auch mehrere), Grifftaste bestätigt, erst dann verschieben/drehen/skalieren (Bearbeitungsmodus: Punkt/Kante/Fläche verschieben); markierte Objekte per Kantenlinien (`showMarks`); Sperre = nur 2D-Ebene (`lockN`) (Gizmo: `vrEdit.gizmo/pickGizmo`, rechter Stick-Klick: Schwenk um Nullpunkt/Kamera; actions.startVR; Start per Knopf „VR starten“ oder Adresszeile (`offerSession`), 3D-Modus sofort aktiv; Zugriff auf Daten über `vrEdit`, Elementwahl `vrElement` in viewport.js)
- vrpanel.js VR-Schaltfelder an der linken Hand: Ansichtswürfel, Startansicht, Schloss, Modus, Auswahlart, Werkzeuge
- header.js obere Leiste (VERSION) · toolbar.js linke Leiste
- transform.js Transformieren-Panel (XYZ, Anwenden) · properties.js Material + Modifikatoren (einklappbar, Stapel per Kopfzeile ziehen) · alle rechten Panels einklappbar (`.fold`), ausgeklappt am Desktop hellblau (layout.css)
- outliner.js Ebenen · projects.js · shading.js · viewcube.js · bottombar.js (Undo/Redo, Name des gewählten Objekts) · numbar.js, statusbar.js, sidetab.js

## js/io
- exchange.js Import/Export GLB, STL, FBX (actions.projImp3d/projExp*; Objekte anlegen: `addMeshes` in viewport.js) · fbx.js FBX-ASCII-Schreiber
- Loader/Exporter in lib/three/addons/ (three r187; Draco-/Meshopt-Decoder in addons/libs/)

`js/lang/` de.js, en.js · `js/platform/storage.js` Speicher · `js/main.js` Start
