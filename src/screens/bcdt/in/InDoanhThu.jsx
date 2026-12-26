// NEW - 3.247.0, 3.248.0: IN DOANH THU TỪNG CỬA HÀNG — bảng giống "Doanh thu từng cửa hàng theo ngày" + cột Số ngày sale, tiền ghi nghìn đồng, khổ A4 dọc.
// Mở từ bảng nào thì giữ đúng ngày, kênh, bộ lọc, cách sắp xếp của bảng đó (props dau); chỉnh thêm trong hộp rồi in.
// Dùng ở: Báo cáo doanh thu & hàng hóa (thẻ Doanh thu của Hệ thống cửa hàng) và Phân tích khu vực. Quyền xem do fn_bc_ch kiểm ở máy chủ.
// Props: user, kv (mã khu vực đang xem, nhiều khu vực thì "HCM,MB", '' = tất cả), kvDs [{ma, ten, so_ch}], tu, den, homNay, baoToast(chu), dong(),
//   dau { kenh, sx [{k,tang},{k,tang}|null], tuan, nhom (CD / KCD / ''), chon, tenLoc, cot, chia, loc, moc }.
import { useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../../../lib/supabase.js';
import { Sel, DateBox } from '../../../lib/ui.jsx';
import { IcIn } from '../../../lib/icons.jsx';
import { tenGon } from '../../pthcm/chung.js';
import { fmt, congNgay, soNgay, isoNgay, thongBao, KV_TEN, KV_MAU } from '../chung.js';
import { TEN, DON_VI } from '../ten.js';
import { dsMoc, dsCot, gomIn, xepIn, kyChu, ghiChu, dauTen, COT_DAU, COT_NS, COT_T11, NHOM_COT, NHOM_IN, LOC_IN } from './dtIn.js';
import { docDoanhThu, khoIn } from './pdfDoanhThu.js';
import { tenKenh } from '../ch/tienIch.js';
import { useNs, useT11 } from '../ch/dungNs.js';
import { LOAI_CH, SX_THEM, chuChieu, chieuDau } from '../ch/sapHai.js';
import LocNhieu from '../ch/LocCh.jsx';
import { laIos, laChromeMay, taiVe, inThang } from './moTep.js';
import './in.css';
import './inDoanhThu.css';

const LS = 'ns_in_dt4';
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch { return {}; } };

// tải 1 RPC theo khoá; số cũ không dùng cho khoá mới
function useSo(args, khoa) {
  const [st, setSt] = useState({ khoa: '', d: null, loi: '' });
  useEffect(() => {
    if (!khoa) return undefined;
    let con = true;
    sb.rpc('fn_bc_ch', args).then(({ data, error }) => { if (con) setSt({ khoa, d: error ? null : data, loi: error ? thongBao(error) : '' }); },
      (e) => { if (con) setSt({ khoa, d: null, loi: thongBao(e) }); });
    return () => { con = false; };
  }, [khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  return st.khoa === khoa ? st : { d: null, loi: '' };
}
const SX0 = [{ k: 'dtn', tang: false }, null];
export default function InDoanhThu({ user, kv: kvDau = '', kvDs = [], tu: tuDau, den: denDau, homNay = isoNgay(), dau = {}, baoToast = () => {}, dong }) {
  const luu = useMemo(docLs, []);
  const homQua = congNgay(homNay, -1);
  const [ky, setKy] = useState(() => ({ tu: tuDau || homQua, den: denDau || homQua }));
  const [kvs, setKvs] = useState(() => String(kvDau || (kvDs.length === 1 ? kvDs[0].ma : '')).split(',').filter(Boolean)), kv = kvs.join(',');   // nhiều khu vực cùng lúc; rỗng = tất cả
  const [loai, setLoai] = useState(LOAI_CH.some(([k]) => k === dau.nhom) ? [dau.nhom] : []), nhomCh = loai.length === 1 ? loai[0] : '';
  const kenh = dau.kenh || 'CH';   // theo đúng bảng đang xem; mặc định bán tại cửa hàng
  const [tuan, setTuan] = useState(!!dau.tuan);   // các cột theo tuần thay vì theo ngày
  const [mocK, setMocK] = useState(dau.moc || luu.moc || 'ky0');
  const [chia, setChia] = useState(dau.chia ?? (NHOM_IN.some(([k]) => k === luu.chia) ? luu.chia : ''));
  const [loc, setLoc] = useState(dau.loc || '');
  const [boTrong, setBoTrong] = useState(false);
  const [cotK, setCotK] = useState(dau.cot?.length ? dau.cot : Array.isArray(luu.cot) && luu.cot.length ? luu.cot : COT_DAU);   // mở từ một bảng thì in đúng các cột bảng đó đang hiện
  const [sx, setSx] = useState(Array.isArray(dau.sx) && dau.sx[0]?.k ? dau.sx : Array.isArray(luu.sx) && luu.sx[0]?.k ? luu.sx : SX0);   // ưu tiên 1, ưu tiên 2
  const [dang, setDang] = useState('');
  const tep = useRef({ khoa: '', f: null });
  const { tu, den } = ky;
  useEffect(() => { if (dau.cot?.length) return; try { localStorage.setItem(LS, JSON.stringify({ moc: mocK, chia, cot: cotK, sx })); } catch { /* bỏ qua */ } }, [mocK, chia, cotK, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { import('../../../lib/bao-cao/pdf.js').then((m) => m.napPdfMake()).catch(() => {}); }, []);   // nạp sẵn để bấm In là có ngay
  useEffect(() => { const f = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [dong]);

  const kyNhanh = useMemo(() => {
    const dauT = homQua.slice(0, 8) + '01', cuoi = congNgay(dauT, -1);
    return [['Hôm qua', homQua, homQua], ['7 ngày', congNgay(homQua, -6), homQua], [`Tháng ${Number(dauT.slice(5, 7))}`, dauT, homQua], [`Tháng ${Number(cuoi.slice(5, 7))}`, cuoi.slice(0, 8) + '01', cuoi]];
  }, [homQua]);
  const quaDai = soNgay(tu, den) > 366;
  const mocDs = useMemo(() => dsMoc(tu, den), [tu, den]);
  const moc = mocDs.find((m) => m.k === mocK) || mocDs[0];
  const goi = (a, b) => ({ p_token: user.token, p_tu: a, p_den: b, p_kv: kv, p_nhom: nhomCh, p_ch: dau.chon || '' });
  const s1 = useSo(goi(tu, den), quaDai ? '' : [tu, den, kv, nhomCh].join('|'));
  const s0 = useSo(goi(moc.tu, moc.den), quaDai ? '' : [moc.tu, moc.den, kv, nhomCh].join('|'));
  const nhieuKv = kvs.length !== 1 && kvDs.length > 1, t11Het = cotK.includes('t11het');
  const cotTat = useMemo(() => dsCot({ tu, den, moc, tuan, tat: kenh === 'TAT', nhieuKv, t11Het }), [tu, den, moc, tuan, kenh, nhieuKv, t11Het]);
  const cot = useMemo(() => { const a = cotTat.filter((c) => cotK.includes(c.nhom || c.k)); a.t11Het = t11Het; return a; }, [cotTat, cotK, t11Het]);
  const chip = useMemo(() => { const o = []; cotTat.forEach((c) => { if (c.nhom) { if (!o.some((x) => x.k === c.nhom)) o.push({ k: c.nhom, o: c.o, ten: tuan ? 'Từng tuần' : 'Từng ngày' }); } else { o.push({ k: c.k, o: c.o, ten: c.ten }); if (c.k === 't11') o.push({ k: 't11het', o: 'bang', ten: `${TEN.t11}: cả nơi chưa triển khai sale`, tuy: true }); } }); return o; }, [cotTat, tuan]);
  const ns = useNs(!quaDai && (chia === 'hq' || loc.startsWith('hq') || COT_NS.some((k) => cotK.includes(k))), user.token, { tu, den, tu0: moc.tu, den0: moc.den, kv, nhom: nhomCh, chon: dau.chon });
  const t11 = useT11(!quaDai && COT_T11.some((k) => cotK.includes(k)), user.token, { kv, nhom: nhomCh, chon: dau.chon });
  const gom = useMemo(() => (s1.d && s0.d ? gomIn(s1.d, s0.d, { kenh, tu, den, moc, ns: ns.m, t11: t11.m }) : null), [s1.d, s0.d, kenh, tu, den, moc, ns.m, t11.m]);
  const chiaDung = chia === 'kv' && !nhieuKv ? '' : chia;
  const coSx = (k) => k === 'ten' || cotTat.some((c) => c.k === k), sxLoc = sx.filter((x) => x && coSx(x.k)), sxDung = sxLoc.length ? [sxLoc[0], sxLoc[1] || null] : SX0;
  const kq = useMemo(() => (gom ? xepIn(gom, { loc, boTrong, sx: sxDung, cot: cotTat, chia: chiaDung }) : null), [gom, loc, boTrong, JSON.stringify(sxDung), cotTat, chiaDung]);   // eslint-disable-line react-hooks/exhaustive-deps
  const loi = quaDai ? 'Chỉ in được tối đa 1 năm một lần.' : s1.loi || s0.loi;
  const tieuDe = kvs.length ? `Doanh thu cửa hàng ${kvs.map((x) => kvDs.find((k) => k.ma === x)?.ten || KV_TEN[x] || x).join(', ')}` : 'Doanh thu hệ thống cửa hàng';
  const tenLoaiCh = nhomCh ? LOAI_CH.find(([k]) => k === nhomCh)[1].toLowerCase() : '', kenhTen = [tenKenh(kenh), tenLoaiCh && `cửa hàng ${tenLoaiCh}`, dau.tenLoc].filter(Boolean).join(' · ');
  const tenCh = (r) => (nhieuKv && r.kv === 'HCM' ? 'HCM ' : '') + tenGon(r.ten);   // xem nhiều khu vực thì giữ mã tỉnh đứng trước
  const { phan, ngang } = useMemo(() => (kq?.so ? khoIn(cot, kq, tenCh) : { phan: 1 }), [kq, cot, nhieuKv]);   // eslint-disable-line react-hooks/exhaustive-deps
  const tenSx = (k) => { if (k === 'ten') return 'tên cửa hàng'; const c = cotTat.find((x) => x.k === k); return c?.nhom ? `${tuan ? 'tuần' : 'ngày'} ${c.dv}` : (c?.ten || '').toLowerCase(); };
  const sxChu = `Xếp theo ${sxDung.filter(Boolean).map((x) => `${tenSx(x.k)}, ${chuChieu(x.k, x.tang)}`).join('; rồi theo ')}.`;
  const ghiThem = den >= homNay ? ['Kỳ này có hôm nay, số còn tăng đến hết ngày.'] : [];

  const batCot = (k) => {
    if (cotK.includes(k)) { if (cot.length > 1 || k === 'ngay' || k === 't11het') setCotK(cotK.filter((x) => x !== k)); return; }
    setCotK([...cotK, k]);
  };
  const doiSx = (k) => setSx(() => { const [a, b] = sxDung; return [{ k, tang: a.k === k ? !a.tang : chieuDau(k) }, a.k === k ? b : null]; });
  const datSx = (i, v) => { const a = [sxDung[0], sxDung[1]]; a[i] = v; if (a[0] && a[1]?.k === a[0].k) a[i ? 0 : 1] = null; setSx(a[0] ? a : [a[1], null]); };
  const datNgay = (a, b) => setKy({ tu: a > homNay ? homNay : a, den: b > homNay ? homNay : b });

  const dangLay = ns.dang || t11.dang;
  const dungTep = async () => {
    const khoa = JSON.stringify([tu, den, kv, nhomCh, kenh, moc.k, chiaDung, loc, boTrong, sxDung, cot.map((c) => c.k), t11Het, tuan]);
    if (tep.current.khoa === khoa && tep.current.goc === gom) return tep.current.f;
    const { taoPdfBlob } = await import('../../../lib/bao-cao/pdf.js');
    const blob = await taoPdfBlob(docDoanhThu({ tieuDe, kenhTen, tu, den, moc, cot, kq, kenh, tenCh, sxChu, ghiThem, nguoi: user.ten || '', luc: new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) }));
    const d = (s) => s.split('-').reverse().join('-');
    const f = { blob, ten: `${tieuDe} ${tu === den ? d(tu) : d(tu) + ' den ' + d(den)}.pdf`.replace(/[^\p{L}\p{N} ._-]/gu, '') };
    tep.current = { khoa, goc: gom, f }; return f;
  };
  const chay = async (viec) => {
    if (!kq?.so || dang || dangLay) return;
    const w = viec === 'in' && !laIos() && !laChromeMay() && !/Android/.test(navigator.userAgent) ? window.open('', '_blank') : null;
    setDang(viec);
    try {
      const f = await dungTep();
      if (viec === 'tai') { taiVe(f); return; }
      if (w) { w.location.href = URL.createObjectURL(f.blob); return; }
      if (laIos()) {
        const file = new File([f.blob], f.ten, { type: 'application/pdf' });
        if (navigator.canShare?.({ files: [file] })) {
          try { await navigator.share({ files: [file], title: f.ten }); return; } catch (e) {
            if (e?.name === 'AbortError') return;
            if (e?.name === 'NotAllowedError') { baoToast('Bản in đã xong, bấm In lần nữa để mở.'); return; }
          }
        }
        taiVe(f); return;
      }
      if (laChromeMay()) { try { await inThang(f.blob); return; } catch { /* tải tệp thay thế */ } }
      taiVe(f);
    } catch (e) { w?.close(); baoToast('Không tạo được bản in: ' + (e?.message || e)); } finally { setDang(''); }
  };

  const T = kq?.tong;
  const lopSo = (c, v) => (c.giua ? 'so giua' : 'so') + (c.dam ? ' dam' : '') + (v === 0 ? ' khong' : '') + (c.mau && v != null ? (v > 0 ? ' tang' : v < 0 ? ' giam' : '') : c.k === 'hq' && v ? ` hq${5 - v}` : '');
  const hang = (r) => cot.map((c) => { const v = c.lay(r); return <td key={c.k} className={lopSo(c, v)}>{c.in(v)}</td>; });
  const chieu = (k) => sxDung.find((x) => x?.k === k);
  const nutSx = (k, ten, dv) => (
    <button type="button" onClick={() => doiSx(k)}>{ten}{chieu(k) && <i>{chieu(k).tang ? '▲' : '▼'}</i>}{dv ? <small>{dv}</small> : null}</button>);
  const chonSx = [['ten', SX_THEM.ten], ...cot.filter((c) => !c.trong && !c.nhom).map((c) => [c.k, c.ten])];
  const oSx = (i, nhan) => { const c = sxDung[i]; return (
    <div className="bcin-truong idt-sx"><span>{nhan}</span><div><Sel value={c?.k || ''} timKiem={false} onChange={(k) => datSx(i, k ? { k, tang: chieuDau(k) } : null)} options={[...(i ? [{ value: '', label: 'Không dùng' }] : []), ...(c && !chonSx.some(([k]) => k === c.k) ? [{ value: c.k, label: tenSx(c.k) }] : []), ...chonSx.map(([k, t]) => ({ value: k, label: t }))]} />
      {c && <button type="button" aria-label={`Đổi chiều, đang ${chuChieu(c.k, c.tang)}`} title={chuChieu(c.k, c.tang)} onClick={() => datSx(i, { ...c, tang: !c.tang })}>{c.tang ? '▲' : '▼'}</button>}</div></div>); };
  let stt = 0;
  return (
    <div className="bcin-nen" role="dialog" aria-modal="true" aria-label="In doanh thu cửa hàng" onMouseDown={(e) => { if (e.target === e.currentTarget) dong(); }}>
      <div className="bcin-hop idt">
        <header className="bcin-dau"><div className="bcin-dau-chu"><h2>In doanh thu từng cửa hàng</h2><span>Chọn ngày, chọn cột, bấm tên cột để sắp xếp rồi in</span></div><button className="bcin-dong" onClick={dong}>Đóng</button></header>
        <div className="bcin-than">
          <div className="bcin-trai">
            <section className="bcin-the">
              <div className="idt-doi">
                <DateBox label="Từ" value={tu} max={homNay} onChange={(v) => { if (v) datNgay(v, den < v ? v : den); }} />
                <DateBox label="Đến" value={den} max={homNay} onChange={(v) => { if (v) datNgay(tu > v ? v : tu, v); }} />
              </div>
              <div className="bcin-chon idt-nhanh">{kyNhanh.map(([t, a, b]) => <button key={t} type="button" className={a === tu && b === den ? 'on' : ''} onClick={() => datNgay(a, b)}>{t}</button>)}</div>
              {tu !== den && <div className="bcin-chon idt-nhanh"><button type="button" className={!tuan ? 'on' : ''} onClick={() => setTuan(false)}>Cột theo ngày</button><button type="button" className={tuan ? 'on' : ''} onClick={() => setTuan(true)}>Cột theo tuần</button></div>}
              <div className="idt-doi">
                <div className="bcin-truong"><span>So với</span><Sel value={moc.k} onChange={setMocK} options={mocDs.map((m) => ({ value: m.k, label: m.ten, sub: kyChu(m.tu, m.den) }))} /></div>
                <div className="bcin-truong"><span>Chia nhóm</span><Sel value={chiaDung} onChange={setChia} options={NHOM_IN.filter(([k]) => k !== 'kv' || nhieuKv).map(([k, t]) => ({ value: k, label: t }))} /></div>
                {oSx(0, 'Xếp theo')}{oSx(1, 'Rồi theo')}
              </div>
              {kvDs.length > 1 && <LocNhieu nhan="Khu vực" chon={kvs} dat={setKvs} ds={kvDs.map((k) => ({ k: k.ma, ten: k.ten, mau: KV_MAU[k.ma] }))} />}
              {!dau.chon && <LocNhieu nhan="Loại cửa hàng" chon={loai} dat={setLoai} ds={LOAI_CH.map(([k, ten]) => ({ k, ten }))} />}
              <div className="idt-doi"><div className="bcin-truong"><span>{TEN.hq}</span><Sel value={loc} onChange={setLoc} options={LOC_IN.map(([k, t]) => ({ value: k, label: t }))} /></div></div>
              <label className="idt-tich"><input type="checkbox" checked={boTrong} onChange={(e) => setBoTrong(e.target.checked)} /> Bỏ cửa hàng không có doanh thu trong kỳ</label>
            </section>
            <section className="bcin-the">
              <div className="bcin-the-dau"><h3>Cột in ra</h3><button type="button" className="idt-lai" onClick={() => { setCotK(dau.cot?.length ? dau.cot : COT_DAU); setSx(Array.isArray(dau.sx) && dau.sx[0]?.k ? dau.sx : SX0); }}>Về mặc định</button></div>
              <p className="idt-nhac">Bấm để thêm hoặc bỏ cột</p>
              {NHOM_COT.map(([g, t]) => (
                <div key={g} className="idt-nhom"><span>{t}</span>
                  <div className="idt-chip">{chip.filter((c) => c.o === g).map((c) => { const on = cotK.includes(c.k); return <button key={c.k} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => batCot(c.k)}>{c.ten}</button>; })}</div>
                </div>))}
              {(ns.loi || t11.loi) && <p className="bcin-canh">{ns.loi || t11.loi}</p>}
            </section>
          </div>
          <div className="bcin-phai">
            {loi ? <div className="bcin-trong"><b>Chưa lấy được số liệu</b><span>{loi}</span></div>
              : !kq ? <div className="bcin-trong"><span>Đang tải số liệu…</span></div>
                : !kq.so ? <div className="bcin-trong"><b>Không có cửa hàng nào</b><span>Đổi lựa chọn Cửa hàng hoặc khoảng ngày.</span></div>
                  : (
                    <article className="idt-giay">
                      <h3>{tieuDe}</h3>
                      <p className="idt-ky">{kyChu(tu, den)} · {kenhTen} · so với {kyChu(moc.tu, moc.den)} · <b>{DON_VI.toLowerCase()}</b></p>
                      <p className="idt-cau"><b className="tang">{fmt(kq.tang)}</b> cửa hàng tăng, <b className="giam">{fmt(kq.giam)}</b> cửa hàng giảm.{cot.some((c) => c.k === 'hq') && kq.hq ? ` ${kq.hq}` : ''} {sxChu}</p>
                      <div className="idt-cuon">
                        <table className={'idt-bang' + (cot.length > 9 ? ' nhieu' : '')}>
                          <thead><tr><th className="stt">#</th><th className="ten">{nutSx('ten', TEN.ch)}</th>{cot.map((c) => <th key={c.k} className={(c.giua ? 'so giua' : 'so') + (c.cuoi ? ' cuoi' : '')} aria-sort={chieu(c.k) ? (chieu(c.k).tang ? 'ascending' : 'descending') : 'none'}>{c.trong ? c.ten : nutSx(c.k, c.ten, c.dv)}</th>)}</tr></thead>
                          <tbody><tr className="tong"><td className="stt" /><td className="ten">Tổng {fmt(kq.so)} cửa hàng</td>{hang(T)}</tr></tbody>
                          {kq.nhom.map((g) => (
                            <tbody key={g.ten || 'tat'}>
                              {g.ten && <tr className="nhom"><td className="stt" /><td className="ten">{g.ten} ({fmt(g.ds.length)})</td>{hang(g.tong)}</tr>}
                              {g.ds.map((r) => { stt += 1; return <tr key={r.ma}><td className="stt">{stt}</td><td className="ten">{tenCh(r)}<sup>{dauTen(r)}</sup></td>{hang(r)}</tr>; })}
                            </tbody>))}
                        </table>
                      </div>
                      <ul className="idt-ghi">{[...ghiChu(kq.nhom.flatMap((g) => g.ds), moc, { cot, den, kenhTen, kenh }), ...ghiThem].map((x) => <li key={x}>{x}</li>)}</ul>
                    </article>)}
          </div>
        </div>
        <footer className="idt-chan">
          <span>{kq?.so ? `${fmt(kq.so)} cửa hàng · A4 ${ngang ? 'ngang' : 'dọc'}${phan > 1 ? ` · nhiều cột, in thành ${phan} phần` : ''}` : ''}{dangLay ? ' · đang lấy số…' : ''}</span>
          <button type="button" className="bcin-nut" disabled={!kq?.so || !!dang || dangLay} onClick={() => chay('tai')}>{dang === 'tai' ? 'Đang tạo…' : 'Tải PDF'}</button>
          <button type="button" className="btn btn-ai odn-nut-chinh idt-in-nut" disabled={!kq?.so || !!dang || dangLay} onClick={() => chay('in')}><IcIn /> {dang === 'in' ? 'Đang tạo…' : 'In'}</button>
        </footer>
      </div>
    </div>);
}
