// SILVER video: frames are painted one by one, then encoded to H.264 + AAC with WebCodecs, or recorded as WebM where H.264 is missing
import { Muxer, ArrayBufferTarget } from './mp4-muxer.mjs';
export const FPS = 30;
async function vcfgFor(w, h) { if (typeof VideoEncoder === 'undefined') return null; for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42E028']) { const cfg = { codec, width: w, height: h, bitrate: 18_000_000, bitrateMode: 'variable', latencyMode: 'quality', framerate: FPS, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) {} } return null; }
async function acfgFor() { const cfg = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 }; try { if (typeof AudioEncoder !== 'undefined' && (await AudioEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) {} return null; }
// job: n frames, paint(i) returns the canvas, audio is an AudioBuffer or null, on(part) reports progress, stop() is true when the visitor cancels
export async function film(job) { const cfg = await vcfgFor(job.w, job.h); return cfg ? mp4(job, cfg) : webm(job); }
async function mp4({ n, w, h, paint, audio, on, stop }, vcfg) {
  const acfg = audio ? await acfgFor() : null, muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h }, audio: acfg ? { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 } : undefined, fastStart: 'in-memory' });
  let err = null; const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => { err = e; } }); ve.configure(vcfg);
  try {
    for (let i = 0; i < n; i++) { if (stop()) return null; if (err) throw err; const cv = await paint(i), vf = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(vf, { keyFrame: i % (FPS * 2) === 0 }); vf.close(); on((i + 1) / n); do await new Promise(r => setTimeout(r, 0)); while (ve.encodeQueueSize > 4 && !err); }
    await ve.flush();
  } finally { if (ve.state !== 'closed') ve.close(); }
  if (acfg) { const ae = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: e => { err = e; } }); ae.configure(acfg); const L = audio.getChannelData(0), R = audio.getChannelData(audio.numberOfChannels > 1 ? 1 : 0), total = Math.min(L.length, Math.round(n / FPS * 48000));
    for (let s = 0; s < total; s += 4800) { const len = Math.min(4800, total - s), data = new Float32Array(len * 2); data.set(L.subarray(s, s + len), 0); data.set(R.subarray(s, s + len), len); const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: len, numberOfChannels: 2, timestamp: Math.round(s / 48000 * 1e6), data }); ae.encode(ad); ad.close(); } await ae.flush(); ae.close(); }
  if (err) throw err; muxer.finalize(); return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), type: 'mp4', silent: !!audio && !acfg };
}
// no H.264 here: the browser records the canvas while it is painted, at its own pace and without sound
async function webm({ n, paint, on, stop, audio }) {
  if (typeof MediaRecorder === 'undefined') throw Error('no encoder'); const cv = await paint(0), stream = cv.captureStream(FPS), mime = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '', rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 14_000_000 }), parts = []; rec.ondataavailable = e => parts.push(e.data); const done = new Promise(r => { rec.onstop = r; }); rec.start(); const t0 = performance.now(); let off = false;
  for (let i = 0; i < n; i++) { if (stop()) { off = true; break; } await paint(i); on((i + 1) / n); await new Promise(r => setTimeout(r, Math.max(0, t0 + (i + 1) * 1000 / FPS - performance.now()))); }
  rec.stop(); await done; stream.getTracks().forEach(t => t.stop()); if (off) return null; const type = mime.startsWith('video/mp4') ? 'mp4' : 'webm'; return { blob: new Blob(parts, { type: 'video/' + type }), type, silent: !!audio };
}
