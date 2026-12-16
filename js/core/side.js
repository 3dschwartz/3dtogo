// Rechte Seitenleiste ein-/ausfahren (breit: Spalte schrumpft; schmal: Leiste schiebt sich über den Viewport)
export const narrow=()=>matchMedia('(max-width:760px)').matches;
export const sideOpen=()=>narrow()?document.body.classList.contains('side-open'):!document.body.classList.contains('side-closed');
export const toggleSide=()=>document.body.classList.toggle(narrow()?'side-open':'side-closed');
