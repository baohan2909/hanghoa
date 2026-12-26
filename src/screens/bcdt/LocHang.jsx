// NEW - 3.258.0: BỘ LỌC HÀNG HÓA dùng chung cho mọi bảng hàng hóa của Báo cáo doanh thu & hàng hóa (SQL 461)
//   Ô tìm (mã, tên, nhóm cấp 3, tên màu; không cần dấu) · loại hàng (Mũ bảo hiểm / Nón vải) · hàng chính / hàng sale · nhóm cấp 3 (chọn nhiều).
//   loc = { ng, cs, n3: [], tim } — đưa thẳng cho máy chủ qua p_loc; màn đã có đủ dòng (hồ sơ cửa hàng, chiến dịch sale) thì lọc tại chỗ bằng khopTim.
//   n3 = [[nhóm, ngành, số chính, số phụ, số mẫu]] do máy chủ trả (theo mọi bộ lọc trừ chính nhóm cấp 3) hoặc nhomN3() gom tại chỗ.
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt, n0 } from './chung.js';
import { TEN } from './ten.js';
import { IcSearch } from '../../lib/icons.jsx';
import './locHang.css';

export const LOC_TRONG = { ng: '', cs: '', n3: [], tim: '' };
export const coLoc = (l) => !!(l.ng || l.cs || l.n3.length || l.tim.trim());
export const khoaLoc = (l) => [l.ng, l.cs, l.n3.join('~'), l.tim.trim()].join('^');
export const guiLoc = (l) => ({ ng: l.ng, cs: l.cs, n3: l.n3, tim: l.tim.trim() });
const NGANH = [['', 'Tất cả'], ['BH', TEN.bh], ['NV', TEN.nv]];
const CS = [['', 'Chính và sale'], ['C', 'Hàng chính'], ['S', 'Hàng sale']];
const NG_TEN = { BH: TEN.bh, NV: TEN.nv, PK: 'Phụ kiện' };

// bỏ dấu, bỏ ký tự lạ — cùng cách so của máy chủ
export const gon = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
// lọc tại chỗ: mọi từ đang tìm đều có trong mã, tên hoặc nhóm. Nón vải đã gom màu nên gõ đủ mã có màu (MC001-ĐN) vẫn ra mẫu MC001
export const khopTim = (tim, r) => {
  const tu = tim.trim().split(/\s+/).map(gon).filter(Boolean); if (!tu.length) return true;
  const ma = gon(String(r.mm).split(' · ')[0]), k = gon(r.mm) + '|' + gon(r.ten) + '|' + gon(r.n3);
  return tu.every((x) => k.includes(x) || (r.ng === 'NV' && ma.length > 3 && x.startsWith(ma)));
};
export const nhomN3 = (ds, so) => {
  const m = new Map();
  ds.forEach((r) => { const t = r.n3 || 'Chưa rõ nhóm', k = r.ng + t, a = m.get(k) || [t, r.ng, 0, 0, 0]; a[2] += n0(so(r)); a[4] += 1; m.set(k, a); });
  return [...m.values()].sort((a, b) => b[2] - a[2]);
};

const Nut = ({ ds, v, doi, nhan }) => (
  <div className="lh-seg" role="group" aria-label={nhan}>
    {ds.map(([k, t]) => <button key={k} type="button" className={v === k ? 'on' : ''} aria-pressed={v === k} onClick={() => doi(k)}>{t}</button>)}
  </div>);

/* ---------- nhóm cấp 3: bấm mở danh sách, chọn được nhiều ---------- */
export function ChonNhom({ n3, chon, dat, ng = '', donVi = 'số lượng' }) {
  const [mo, setMo] = useState(false);
  const [q, setQ] = useState('');
  const [phai, setPhai] = useState(false);   // sát mép phải màn hình thì mở lệch sang trái
  const ref = useRef(null);
  useEffect(() => {
    if (!mo) return undefined;
    const h = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setMo(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', h);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', h); };
  }, [mo]);
  const ds = (n3 || []).filter((r) => (!ng || r[1] === ng) && (!q.trim() || gon(r[0]).includes(gon(q))));
  const nhom = ['BH', 'NV', 'PK'].map((g) => [g, ds.filter((r) => r[1] === g)]).filter(([, a]) => a.length);
  const bam = (t) => dat(chon.includes(t) ? chon.filter((x) => x !== t) : [...chon, t]);
  return (
    <div className="lh-nhom" ref={ref}>
      <button type="button" className={'lh-nut' + (chon.length ? ' co' : '') + (mo ? ' mo' : '')} aria-expanded={mo} onClick={() => { const r = ref.current?.getBoundingClientRect(); setPhai(!!r && r.left + 416 > window.innerWidth && r.right > 416); setMo((x) => !x); setQ(''); }}>
        <span>{!chon.length ? 'Tất cả nhóm cấp 3' : chon.length === 1 ? chon[0] : `${chon.length} nhóm cấp 3`}</span>
        <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {mo && (
        <div className={'lh-bang' + (phai ? ' phai' : '')}>
          <div className="lh-bang-dau">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm nhóm cấp 3" aria-label="Tìm nhóm cấp 3" />
            <button type="button" disabled={!chon.length} onClick={() => dat([])}>Bỏ chọn</button>
          </div>
          <div className="lh-bang-ds">
            {!nhom.length && <p>Không có nhóm nào khớp.</p>}
            {nhom.map(([g, a]) => (
              <div key={g}>
                <h4>{NG_TEN[g]}<small>{donVi}</small></h4>
                {a.map((r) => { const on = chon.includes(r[0]); return (
                  <button key={r[0]} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => bam(r[0])}><i aria-hidden="true" /><span>{r[0]}</span><b>{fmt(r[2])}</b></button>); })}
              </div>))}
          </div>
          <button type="button" className="lh-xong" onClick={() => setMo(false)}>Xem kết quả</button>
        </div>)}
    </div>);
}

/* ---------- ô tìm: gửi sau khi ngừng gõ ---------- */
export function OTim({ v, doi, cho = 450, nhan = 'Tìm mã, tên, màu' }) {
  const [q, setQ] = useState(v);
  const gui = useRef(v);
  useEffect(() => { if (v !== gui.current) { gui.current = v; setQ(v); } }, [v]);
  useEffect(() => {
    if (q === gui.current) return undefined;
    const t = setTimeout(() => { gui.current = q; doi(q); }, cho);
    return () => clearTimeout(t);
  }, [q]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ngay = (x) => { gui.current = x; setQ(x); doi(x); };
  return (
    <label className="lh-tim">
      <IcSearch />
      <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') ngay(q); }} placeholder={nhan} aria-label={nhan} enterKeyHint="search" autoComplete="off" />
      {q && <button type="button" onClick={() => ngay('')} aria-label="Xóa nội dung tìm">×</button>}
    </label>);
}

export default function LocHang({ loc, dat, n3, nganh = NGANH, coCs = true, donVi, cho, ket, nhanTim, nhan = 'Lọc hàng hóa', lop = '' }) {
  const sua = (x) => dat({ ...loc, ...x });
  // đổi loại hàng thì bỏ các nhóm cấp 3 không thuộc loại đó
  const thuoc = useMemo(() => new Map((n3 || []).map((r) => [r[0], r[1]])), [n3]);
  const doiNg = (ng) => sua({ ng, n3: loc.n3.filter((t) => !ng || !thuoc.has(t) || thuoc.get(t) === ng) });
  const batBuoc = !nganh.some(([k]) => k === '');   // màn luôn phải chọn một loại hàng thì loại hàng không tính là đang lọc
  const dangLoc = coLoc(batBuoc ? { ...loc, ng: '' } : loc);
  return (
    <section className={'lh ' + lop} aria-label={nhan}>
      <div className="lh-hang">
        <OTim v={loc.tim} doi={(tim) => sua({ tim })} cho={cho} nhan={nhanTim} />
        <Nut ds={nganh} v={loc.ng} doi={doiNg} nhan="Loại hàng" />
        {coCs && <Nut ds={CS} v={loc.cs} doi={(cs) => sua({ cs })} nhan="Hàng chính, hàng sale" />}
        <ChonNhom n3={n3} chon={loc.n3} dat={(x) => sua({ n3: x })} ng={loc.ng} donVi={donVi} />
        {dangLoc && <button type="button" className="lh-xoa" onClick={() => dat({ ...LOC_TRONG, ng: batBuoc ? loc.ng : '' })}>Xóa bộ lọc</button>}
      </div>
      {(loc.n3.length > 0 || ket) && (
        <div className="lh-hang lh-duoi">
          {loc.n3.map((t) => <button key={t} type="button" className="lh-the" onClick={() => sua({ n3: loc.n3.filter((x) => x !== t) })} aria-label={'Bỏ nhóm ' + t}>{t}<i>×</i></button>)}
          {ket && <span className="lh-ket">{ket}</span>}
        </div>)}
    </section>);
}
