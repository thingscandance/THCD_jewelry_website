importScripts('silver.js', 'export.js');
onmessage = e => {
  const { id, caps, h, fine, out } = e.data;
  try {
    const m = CAST.meshFrom(caps, h, fine); if (!out) return postMessage({ id, m }, [m.data.buffer, m.index.buffer]);
    const file = SAVE[out.format](m, out); postMessage({ id, file, verts: m.data.length / 11, faces: m.index.length / 3 }, [file.buffer]);
  } catch (err) { postMessage({ id, error: String(err) }); }
};
