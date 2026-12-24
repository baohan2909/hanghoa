// NEW - 3.240.x: CÂU HỎI CỬA HÀNG — ghi âm bản lưu (MediaRecorder) + đo âm lượng (AnalyserNode) cho sóng âm
//   iPhone Safari: chỉ ghi được audio/mp4 (AAC) -> chọn định dạng máy hỗ trợ theo thứ tự bên dưới.
//   Chữ vẫn do src/lib/sttGiong.js (Web Speech) nhận dạng; tệp ghi âm chỉ là bản lưu để nghe lại.
//   AudioContext + getUserMedia được gọi NGAY trong lúc bấm (chưa qua await) để iPhone cho phép.
import { useEffect, useRef, useState } from 'react';

const MIME = ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
export const coGhiAm = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window.MediaRecorder !== 'undefined';
export function chonMime() {
  for (const m of MIME) { try { if (window.MediaRecorder?.isTypeSupported?.(m)) return m; } catch { /* */ } }
  return '';
}

export function useGhiAm() {
  const st = useRef(null);
  const [dang, setDang] = useState(false);
  const [an, setAn] = useState(null);

  const donDep = (s) => {
    try { s.stream?.getTracks().forEach((t) => t.stop()); } catch { /* */ }
    try { s.ctx?.close(); } catch { /* */ }
  };

  // trả true nếu đã bắt đầu ghi; ném lỗi nếu bị từ chối quyền micro
  const batDau = async () => {
    if (st.current) return true;
    if (!coGhiAm()) return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null;
    try { ctx = AC ? new AC() : null; ctx?.resume?.(); } catch { ctx = null; }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { try { ctx?.close(); } catch { /* */ } throw e; }
    const mime = chonMime();
    let rec;
    try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined); }
    catch { try { rec = new MediaRecorder(stream); } catch (e) { donDep({ stream, ctx }); throw e; } }
    const s = { rec, stream, ctx, an: null, chunks: [], t0: Date.now(), mime: rec.mimeType || mime || 'audio/mp4' };
    rec.ondataavailable = (e) => { if (e.data && e.data.size) s.chunks.push(e.data); };
    try { rec.start(1000); } catch (e) { donDep(s); throw e; }
    if (ctx) {
      try {
        const src = ctx.createMediaStreamSource(stream);
        const a = ctx.createAnalyser();
        a.fftSize = 1024; a.smoothingTimeConstant = 0.55;
        src.connect(a);
        s.an = a;
      } catch { /* không có sóng âm vẫn ghi được */ }
    }
    st.current = s; setDang(true); setAn(s.an);
    return true;
  };

  // dừng: trả { blob, mime, giay } hoặc null
  const dung = () => new Promise((ok) => {
    const s = st.current;
    if (!s) { ok(null); return; }
    st.current = null; setDang(false); setAn(null);
    let xong = false;
    const ket = () => {
      if (xong) return; xong = true;
      donDep(s);
      const giay = Math.max(1, Math.round((Date.now() - s.t0) / 1000));
      if (!s.chunks.length) { ok(null); return; }
      const loai = s.chunks[0].type || s.mime;
      ok({ blob: new Blob(s.chunks, { type: loai }), mime: loai, giay });
    };
    if (s.rec.state === 'inactive') { ket(); return; }
    s.rec.onstop = ket;
    try { s.rec.stop(); } catch { ket(); }
    setTimeout(ket, 3000);
  });

  useEffect(() => () => {
    const s = st.current;
    if (s) { try { s.rec.stop(); } catch { /* */ } donDep(s); st.current = null; }
  }, []);

  return { dang, an, batDau, dung, co: coGhiAm(), t0: () => st.current?.t0 || 0 };
}
