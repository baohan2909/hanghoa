// NEW - 3.253.0: nút "Cột" của bảng — bấm để thêm hoặc bỏ cột khi xem; máy tính mở khung cạnh nút, điện thoại mở từ dưới lên.
// Props: nhom [[mã, tên]], ds [{ k, o, ten }] các cột có thể bật, chon [k], macDinh [k], dat(chon)
//   chu (không bắt buộc): { nut, tieuDe, moTa, dem, rong } đổi lời khi dùng cho thứ khác cột; rong = cho phép bỏ hết
import { useEffect, useRef, useState } from 'react';
import './cotChon.css';

export function useCot(khoa, macDinh) {   // nhớ cột đã chọn của từng bảng trên máy này
  const [chon, setChon] = useState(() => { try { const a = JSON.parse(localStorage.getItem(khoa) || 'null'); return Array.isArray(a) && a.length ? a : macDinh; } catch { return macDinh; } });
  const dat = (a) => { setChon(a); try { localStorage.setItem(khoa, JSON.stringify(a)); } catch { /* bỏ qua */ } };
  return [chon, dat];
}

const CHU = { nut: 'Cột', tieuDe: 'Chọn cột để xem', moTa: 'Bấm để thêm hoặc bỏ. In ra cũng theo các cột này.', dem: 'cột đang hiện' };
export default function CotChon({ nhom, ds, chon, macDinh, dat, chu = CHU }) {
  const [mo, setMo] = useState(false), o = useRef(null), co = ds.filter((c) => !c.tuy && chon.includes(c.k));   // tuy: một lựa chọn đi kèm, không phải cột
  useEffect(() => {
    if (!mo) return undefined;
    const ngoai = (e) => { if (!o.current?.contains(e.target)) setMo(false); }, phim = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setMo(false); } };
    document.addEventListener('mousedown', ngoai); document.addEventListener('touchstart', ngoai, { passive: true }); window.addEventListener('keydown', phim, true);
    return () => { document.removeEventListener('mousedown', ngoai); document.removeEventListener('touchstart', ngoai); window.removeEventListener('keydown', phim, true); };
  }, [mo]);
  const bam = (k) => { if (!chon.includes(k)) dat([...chon, k]); else if (chu.rong || co.length > 1 || ds.find((c) => c.k === k)?.tuy) dat(chon.filter((x) => x !== k)); };
  const tatCa = (g, bat) => { const k = ds.filter((c) => c.o === g && !c.tuy).map((c) => c.k), a = chon.filter((x) => !k.includes(x)); dat(bat ? [...a, ...k] : chu.rong || ds.some((c) => a.includes(c.k)) ? a : chon); };
  return (
    <div className={'cotc' + (mo ? ' mo' : '')} ref={o}>
      <button type="button" className="sc5-nut cotc-nut" aria-expanded={mo} aria-haspopup="dialog" onClick={() => setMo((x) => !x)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M9 4v16M15 4v16" /></svg>
        {chu.nut} <b>{co.length}</b>
      </button>
      {mo && <><div className="cotc-nen" onClick={() => setMo(false)} /><div className="cotc-khung" role="dialog" aria-label={chu.tieuDe}>
        <header><div><h3>{chu.tieuDe}</h3><p>{chu.moTa}</p></div><button type="button" className="cotc-xong" onClick={() => setMo(false)}>Xong</button></header>
        <div className="cotc-than">{nhom.map(([g, t]) => { const c = ds.filter((x) => x.o === g); if (!c.length) return null; const du = c.filter((x) => !x.tuy).every((x) => chon.includes(x.k)); return (
          <section key={g}><div className="cotc-ten"><span>{t}</span>{c.length > 1 && <button type="button" onClick={() => tatCa(g, !du)}>{du ? 'Bỏ cả nhóm' : 'Chọn cả nhóm'}</button>}</div>
            <div className="cotc-chip">{c.map((x) => { const on = chon.includes(x.k); return <button key={x.k} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => bam(x.k)}>{x.ten}</button>; })}</div></section>); })}</div>
        <footer><button type="button" onClick={() => dat(macDinh)}>Về mặc định</button><span>{co.length} {chu.dem}</span></footer>
      </div></>}
    </div>);
}
