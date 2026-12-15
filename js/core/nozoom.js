// Browser-Zoom unterbinden: Doppeltipp/Doppelklick und Pinch-Gesten der Seite (iOS/iPadOS)
['gesturestart','gesturechange','gestureend'].forEach(n=>document.addEventListener(n,e=>e.preventDefault()));
document.addEventListener('dblclick',e=>{if(!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault();});
