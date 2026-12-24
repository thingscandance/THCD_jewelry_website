// meshes the metal off the main thread while the finger is moving
importScripts('cast.js');
onmessage = e => { const m = CAST.meshFrom(e.data.caps, e.data.h); postMessage({ id: e.data.id, m }, [m.data.buffer, m.index.buffer]); };
