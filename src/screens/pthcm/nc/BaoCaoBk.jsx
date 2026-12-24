// NEW - 3.247.0: BÁO CÁO TOÀN DIỆN KHU VỰC (bản 2, ngày và tuần) trên trang web. Nội dung do lib/bcai/bk sinh ra (cùng mã với bản PDF), ở đây chỉ dựng khối.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { dungWeb, TL } from '../../../lib/bcai/bk/web.js';
import { ngayVN, thu } from '../../../lib/bcai/bk/khoi.js';
import './ncbk.css';

export const laBanBk = (r) => Number(r?.bao_cao?.v) === 2 && !!r?.goi?.bk;
const DAM = { M: 500, S: 600, B: 700 };

/* ---------- chữ: **đậm**, tên cửa hàng bấm được ---------- */
const NutCh = ({ ma, mo, children }) => <button type="button" className="ncbk-ten" onClick={() => mo(ma)}>{children}</button>;
function Chu({ t, tim, mo }) {
  return String(t ?? '').split('**').map((d, i) => {
    const than = !tim ? d : d.split(tim.re).map((x, j) => (tim.ma.has(x) ? <NutCh key={j} ma={tim.ma.get(x)} mo={mo}>{x}</NutCh> : <Fragment key={j}>{x}</Fragment>));
    return i % 2 ? <strong key={i}>{than}</strong> : <Fragment key={i}>{than}</Fragment>;
  });
}
const Svg = ({ x, lop, nhan }) => <svg className={lop} viewBox={`0 0 ${x.w} ${x.h}`} width={x.w * TL} height={x.h * TL} role={nhan ? 'img' : undefined} aria-label={nhan} aria-hidden={nhan ? undefined : true} dangerouslySetInnerHTML={{ __html: x.svg }} />;

/* ---------- bảng ---------- */
const GON = 18, HIEN = 12;   // bảng dài hơn 18 dòng: hiện 12 dòng đầu và dòng tổng, bấm để xem đủ
function Bang({ k, mo }) {
  const [du, setDu] = useState(false), nDong = k.dong.filter((d) => !d.nhom).length, dai = nDong > GON; let dem = 0;
  const cot = k.cot, dong = !dai || du ? k.dong : k.dong.filter((d) => (d.tong ? true : dem < HIEN && (d.nhom ? true : ++dem)));
  const coNhom = cot.some((c) => c.nhom), tenCot = Math.max(0, cot.findIndex((c) => c.a === 'l' && !(c.w <= 30))), rong = cot.reduce((s, c) => s + (typeof c.w === 'number' ? Math.max(c.w * 1.22, c.a === 'v' ? c.w * TL + 3 : 0) : 132), 0), cuon = cot.length > 5 || rong > 330, chuDai = cot.map((c, j) => Math.max(0, ...k.dong.map((d) => d.o?.[j]?.s?.length || 0))), xepDoc = cot.some((c, j) => c.dai && j > 0 && chuDai[j] > 44);
  const nhom = []; cot.forEach((c) => { const n = nhom[nhom.length - 1]; if (n && n.t === c.nhom && c.nhom) n.n += 1; else nhom.push({ t: c.nhom, n: 1 }); });
  const lop = (c, j) => [c.a, j === tenCot && cuon ? 'dinh' : '', c.dai ? 'dai' : '', c.a === 'l' && !c.dai && chuDai[j] < 31 ? 'ngan' : ''].filter(Boolean).join(' '), o = (v, j, d) => {
    if (!v) return null; if (v.svg !== undefined) return <Svg x={v} lop="ncbk-o-hinh" />;
    const chu = v.s.split('\n').map((s, i) => <Fragment key={i}>{i ? <br /> : null}<Chu t={s} /></Fragment>); return d.ma && j === tenCot ? <NutCh ma={d.ma} mo={mo}>{chu}</NutCh> : chu;
  };
  return (
    <div className={'ncbk-cuon' + (cuon ? ' rong' : '') + (xepDoc ? ' xep' : '')} tabIndex={cuon ? 0 : undefined}>
      <table className="ncbk-bang" style={cuon ? { minWidth: Math.round(rong) } : undefined}>
        <thead>
          {coNhom && <tr className="nhom">{nhom.map((n, i) => <th key={i} colSpan={n.n} className={n.t ? 'co' : undefined}>{n.t ? <span>{n.t}</span> : null}</th>)}</tr>}
          <tr>{cot.map((c, j) => <th key={j} scope="col" className={lop(c, j)} style={typeof c.w === 'number' && c.a === 'v' ? { width: c.w * TL } : undefined}>{c.t}</th>)}</tr>
        </thead>
        <tbody>{dong.map((d, i) => (d.nhom ? <tr key={i} className="tieu"><td colSpan={cot.length}><span><b style={d.m ? { color: d.m } : undefined}>{d.nhom}</b>{d.phu ? <i>{d.phu}</i> : null}</span></td></tr>
          : <tr key={i} className={d.tong ? 'tong' : d.nen ? 'nen' : undefined}>{cot.map((c, j) => { const v = d.o[j]; return <td key={j} className={lop(c, j)} data-ten={c.t || undefined} style={v && (v.m || v.k) ? { color: v.m, fontWeight: DAM[v.k] } : undefined}>{o(v, j, d)}</td>; })}</tr>))}</tbody>
      </table>
      {dai ? <button type="button" className="ncbk-toi du" aria-expanded={du} onClick={() => setDu((v) => !v)}>{du ? 'Thu gọn' : `Xem đủ ${nDong - k.dong.filter((d) => d.tong).length} dòng`}</button> : null}
    </div>);
}

/* ---------- các khối ---------- */
function Khoi({ k, tim, mo, toi, hinh }) {
  const C = (t) => <Chu t={t} tim={tim} mo={mo} />;
  switch (k.k) {
    case 'tieu': return <div className="ncbk-tieu"><h3>{k.t}</h3>{k.phu ? <p>{k.phu}</p> : null}</div>;
    case 'ket': return <p className="ncbk-ket"><b>Kết luận</b><span>{C(k.s)}</span></p>;
    case 'nhan': return <ul className="ncbk-nhan">{k.ds.map((s, i) => <li key={i}>{C(s)}</li>)}</ul>;
    case 'y': return k.ds.length ? <div className="ncbk-y"><h3>Ý chính</h3><ul className="ncbk-nhan">{k.ds.map((s, i) => <li key={i}>{C(s)}</li>)}</ul></div> : null;
    case 'ghi': return <p className="ncbk-ghi">{k.s}</p>;
    case 'van': return <p className="ncbk-van">{C(k.s)}</p>;
    case 'o': return <dl className="ncbk-o">{k.ds.map((x, i) => <div key={i}><dt>{x.t}</dt><dd style={x.m ? { color: x.m } : undefined}>{x.s}{x.dv ? <i>{x.dv}</i> : null}</dd>{x.m1 || x.p ? <dd className="moc">{x.p ? <b style={{ color: x.p.m }}>{x.p.s}</b> : null} {x.m1}</dd> : null}{[x.m2, x.m3].filter(Boolean).map((t) => <dd key={t} className="moc phu">{t}</dd>)}</div>)}</dl>;
    case 'bang': return <Bang k={k} mo={mo} />;
    case 'hinh': return <Svg x={k} lop="ncbk-hinh" nhan="Biểu đồ, số liệu chi tiết nằm trong các bảng cùng phần" />;
    case 'chugiai': return <p className="ncbk-chugiai">{k.ds.map(([t, m]) => <span key={t}><i style={{ background: m }} />{t}</span>)}</p>;
    case 'doi': return <div className={'ncbk-doi' + (k.ds.length > 2 ? ' ba' : '')}>{k.ds.map((a, i) => <div key={i}>{a.map((x, j) => <Khoi key={j} k={x} tim={tim} mo={mo} toi={toi} hinh={hinh} />)}</div>)}</div>;
    case 'thac': { const d = k.mx - k.goc || 1; return <ol className="ncbk-thac">{k.dong.map((x, i) => { const a = Math.min(x.a, x.b), w = Math.abs(x.b - x.a); return <li key={i} className={x.dam ? 'dam' : undefined}><span>{x.t}{x.phu ? <i>{x.phu}</i> : null}</span><u aria-hidden="true"><s style={{ left: `${((a - k.goc) / d) * 100}%`, width: `${Math.max(0.6, (w / d) * 100)}%`, background: x.m || (x.am ? '#EE9C96' : '#7CC39B') }} /></u><b className={x.dam ? undefined : x.am ? 'giam' : 'tang'}>{x.s}</b></li>; })}</ol>; }
    case 'o4': return <div className="ncbk-o4">{k.ds.map((x, i) => <section key={i} style={{ borderTopColor: x.m }}><h4>{x.t}</h4><p>{x.phu}</p><div>{x.ds.map((c, j) => <Fragment key={j}>{j ? ', ' : ''}{c.ma ? <NutCh ma={c.ma} mo={mo}>{c.ten}</NutCh> : c.ten}</Fragment>)}</div></section>)}</div>;
    case 'sp': return <ol className="ncbk-sp">{k.ds.map((p, i) => <li key={i}><div className="anh">{hinh[p.mm] ? <img src={hinh[p.mm]} alt="" loading="lazy" /> : <span>{p.mm}</span>}<b>{i + 1}</b></div><div className="ke"><h4>{p.ten}</h4><p><span>{p.phu}</span><b>{p.gia}</b></p><dl>{p.o.map(([t, v, dam, do_]) => <div key={t}><dt>{t}</dt><dd className={(dam ? 'dam ' : '') + (do_ ? 'giam' : '')}>{v}</dd></div>)}</dl><p className="noi">{p.noi}{p.ch ? `: ${p.ch}` : ''}</p></div></li>)}</ol>;
    case 'dx': return <ol className="ncbk-dx">{k.ds.map((v, i) => <li key={i}><b className="so">{i + 1}</b><div><h3>{C(v.viec)}</h3><dl>{v.dong.map(([t, s]) => <div key={t}><dt>{t}</dt><dd>{C(s)}</dd></div>)}{v.ch.length > 0 && <div><dt>Ở đâu</dt><dd>{v.ch.map((c, j) => <Fragment key={c.ma}>{j ? ', ' : ''}<NutCh ma={c.ma} mo={mo}>{c.ten}</NutCh></Fragment>)}</dd></div>}{v.sp.length > 0 && <div><dt>Mã hàng</dt><dd className="ma">{v.sp.map((m) => <span key={m}>{hinh[m] ? <img src={hinh[m]} alt="" loading="lazy" /> : null}{m}</span>)}</dd></div>}</dl>{v.toi ? <button type="button" className="ncbk-toi" onClick={() => toi(v.toi.so)}>Xem số ở phần {v.toi.so}. {v.toi.ten}</button> : null}</div></li>)}</ol>;
    default: return null;
  }
}
// các khối hẹp liền nhau (bảng hai cột của bản in) xếp cạnh nhau trên màn rộng
function ghepHep(ds) { const ra = []; for (const k of ds) { const c = ra[ra.length - 1]; if (k.hep && k.k === 'bang') { if (c?.k === 'doi' && c.tuGhep) { c.ds.push([k]); continue; } ra.push({ k: 'doi', tuGhep: 1, ds: [[k]] }); } else ra.push(k); } return ra.map((k) => (k.tuGhep && k.ds.length === 1 ? { ...k.ds[0][0], hep: 0 } : k)); }

const NGAN = { 1: 'Tổng quan' };
export default function BaoCaoBk({ r, mo }) {
  const khung = useRef(null), [rong, setRong] = useState(0), [san, setSan] = useState(false), [dang, setDang] = useState(1), hinh = r.hinh || {};
  useLayoutEffect(() => {   // vẽ hình theo bề rộng thật của tờ báo cáo; đổi khổ màn từ 24 px trở lên mới vẽ lại
    const el = khung.current; if (!el) return undefined; const doRong = () => { const s = getComputedStyle(el), w = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); if (w > 0) setRong((c) => (Math.abs(c - w) < 24 ? c : Math.floor(w))); };
    doRong(); if (typeof ResizeObserver === 'undefined') return undefined; const ro = new ResizeObserver(doRong); ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => { let con = true; Promise.all([400, 500, 600, 700].map((w) => document.fonts?.load?.(`${w} 16px "Be Vietnam Pro"`, 'Điệp'))).catch(() => {}).then(() => con && setSan(true)); return () => { con = false; }; }, []);   // đo chữ sau khi có phông
  const x = useMemo(() => (rong && san ? dungWeb({ goi: r.goi, bao_cao: r.bao_cao, ten_kv: r.ten_kv }, { rong, anh: hinh, baoLoi: (k, e) => console.error('Báo cáo khu vực, phần', k, e) }) : null), [r, rong, san]);
  const tim = useMemo(() => { const ds = (r.goi?.bk?.ch?.ch || []).map((c) => [String(c.ten).replace(/^HCM\s+/, ''), c.ma]).filter((c) => c[0].length > 4).sort((a, b) => b[0].length - a[0].length); return ds.length ? { ma: new Map(ds), re: new RegExp(`(${ds.map((c) => c[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\d]| \\d)`, 'u') } : null; }, [r]);
  // mục lục luôn thấy: tô phần đang đọc
  useEffect(() => { if (!x) return undefined; const ds = [...khung.current.querySelectorAll('section[data-so]')], io = new IntersectionObserver((e) => { const t = e.filter((z) => z.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (t) setDang(Number(t.target.dataset.so)); }, { rootMargin: '-12% 0px -80% 0px' }); ds.forEach((d) => io.observe(d)); return () => io.disconnect(); }, [x]);
  useEffect(() => { const n = khung.current?.querySelector('.ncbk-muc'), b = n?.querySelector('.on'); if (n && b) n.scrollTo({ left: b.offsetLeft - 20, behavior: 'smooth' }); }, [dang]);
  const toi = (so) => khung.current.querySelector(`section[data-so="${so}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), d = x?.dau;
  return (
    <article className="ncbc-to ncbk" lang="vi" ref={khung}>
      {!x ? <p className="ncbk-ghi">Đang mở báo cáo…</p> : <>
        <header>
          <div className="ncbc-dau"><div><b>Nón Sơn</b>{d.chot ? <span>Số liệu chốt lúc {d.chot}</span> : null}</div><div><b>{d.tuan ? `Báo cáo tuần ${d.tuan}` : 'Báo cáo ngày'}, khu vực {d.ten_kv}</b><span>{d.tuan ? `Thứ Hai tới Chủ nhật ${ngayVN(d.ngay)}` : `${thu(d.ngay)}, ${ngayVN(d.ngay)}`}</span></div></div>
          <h1>{d.tieu_de}</h1>{d.mot_cau ? <p className="ncbc-motcau">{d.mot_cau}</p> : null}
        </header>
        <nav className="ncbk-muc" aria-label="Nội dung báo cáo">{x.phan.map((p) => <button key={p.so} type="button" className={dang === p.so ? 'on' : undefined} aria-current={dang === p.so ? 'true' : undefined} onClick={() => toi(p.so)}><b>{p.so}</b>{NGAN[p.so] || p.ten.split(':')[0]}</button>)}</nav>
        {x.phan.map((p) => <section key={p.so} data-so={p.so}><h2><b>{p.so}</b>{p.ten}</h2>{ghepHep(p.khoi).map((k, i) => <Khoi key={i} k={k} tim={tim} mo={mo} toi={toi} hinh={hinh} />)}</section>)}
      </>}
    </article>);
}
