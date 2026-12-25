// NEW - 3.247.0, 3.248.0: IN DOANH THU TỪNG CỬA HÀNG — bảng giống "Doanh thu từng cửa hàng theo ngày" + cột Số ngày sale, tiền ghi nghìn đồng, khổ A4 dọc.
// Mở từ bảng nào thì giữ đúng ngày, kênh, bộ lọc, cách sắp xếp của bảng đó (props dau); chỉnh thêm trong hộp rồi in.
// Dùng ở: Báo cáo doanh thu & hàng hóa (thẻ Doanh thu của Hệ thống cửa hàng) và Phân tích khu vực. Quyền xem do fn_bc_ch kiểm ở máy chủ.
// Props: user, kv (mã khu vực đang xem, '' = tất cả), kvDs [{ma, ten, so_ch}], tu, den, homNay, dau { kenh, sx, tuan, nhom, chon, tenLoc }, baoToast(chu), dong().
import { useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../../../lib/supabase.js';
import { Sel, DateBox } from '../../../lib/ui.jsx';
import { IcIn } from '../../../lib/icons.jsx';
import { tenGon } from '../../pthcm/chung.js';
import { fmt, congNgay, soNgay, isoNgay, thongBao, KV_TEN } from '../chung.js';
import { dsMoc, dsCot, gomIn, xepIn, kyChu, ghiChu, dauTen, COT_DAU, COT_NS, NHOM_COT, NHOM_IN, LOC_IN } from './dtIn.js';
import { docDoanhThu, soPhan } from './pdfDoanhThu.js';
import { tenKenh } from '../ch/tienIch.js';
import './in.css';
import './inDoanhThu.css';

const LS = 'ns_in_dt3';
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch { return {}; } };
const laIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const laChromeMay = () => /Chrome\//.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent);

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
// nhân sự, giờ công theo chấm công: fn_nc_ns từng khu vực (mỗi lần tối đa 93 ngày), chỉ tải khi có bật cột nhân sự
function useNs(bat, token, dsKv, tu, den) {
  const [st, setSt] = useState({ khoa: '', m: null, loi: '' });
  const qua = soNgay(tu, den) > 93, khoa = bat && !qua && dsKv.length ? [tu, den, ...dsKv].join('|') : '';
  useEffect(() => {
    if (!khoa || st.khoa === khoa) return undefined;
    let con = true;
    Promise.all(dsKv.map((k) => sb.rpc('fn_nc_ns', { p_token: token, p_kv: k, p_tu: tu, p_den: den }))).then((kq) => {
      if (!con) return;
      const l = kq.find((x) => x.error);
      setSt({ khoa, m: new Map(kq.flatMap((x) => x.data?.ch || []).map((c) => [c.ma, c])), loi: l ? thongBao(l.error) : '' });
    }, (e) => { if (con) setSt({ khoa, m: null, loi: thongBao(e) }); });
    return () => { con = false; };
  }, [khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!bat) return { m: null, loi: '', dang: false };
  if (qua) return { m: null, loi: 'Cột nhân sự, giờ công chỉ lấy được tối đa 93 ngày một lần.', dang: false };
  return st.khoa === khoa ? { m: st.m, loi: st.loi, dang: false } : { m: null, loi: '', dang: true };
}
function taiVe({ blob, ten }) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = ten; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 120000);
}
// máy tính (Chrome, Edge, Cốc Cốc): mở thẳng hộp in của trình duyệt
function inThang(blob) {
  return new Promise((ok, loi) => {
    document.getElementById('idt-in')?.remove();
    const u = URL.createObjectURL(blob), f = document.createElement('iframe');
    f.id = 'idt-in'; f.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;border:0;visibility:hidden';
    f.onload = () => setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); ok(); } catch (e) { loi(e); } }, 200);
    f.src = u; document.body.appendChild(f); setTimeout(() => URL.revokeObjectURL(u), 600000);
  });
}

export default function InDoanhThu({ user, kv: kvDau = '', kvDs = [], tu: tuDau, den: denDau, homNay = isoNgay(), dau = {}, baoToast = () => {}, dong }) {
  const luu = useMemo(docLs, []);
  const homQua = congNgay(homNay, -1);
  const [ky, setKy] = useState(() => ({ tu: tuDau || homQua, den: denDau || homQua }));
  const [kv, setKv] = useState(kvDau || (kvDs.length === 1 ? kvDs[0].ma : ''));
  const kenh = dau.kenh || 'CH';   // theo đúng bảng đang xem; mặc định bán tại cửa hàng
  const [tuan, setTuan] = useState(!!dau.tuan);   // các cột theo tuần thay vì theo ngày
  const [mocK, setMocK] = useState(luu.moc || 'ky0');
  const [chia, setChia] = useState(NHOM_IN.some(([k]) => k === luu.chia) ? luu.chia : '');
  const [loc, setLoc] = useState('');
  const [boTrong, setBoTrong] = useState(false);
  const [cotK, setCotK] = useState(Array.isArray(luu.cot) && luu.cot.length ? luu.cot : COT_DAU);
  const [sx, setSx] = useState(dau.sx?.k ? dau.sx : luu.sx?.k ? luu.sx : { k: 'dtn', tang: false });
  const [dang, setDang] = useState('');
  const tep = useRef({ khoa: '', f: null });
  const { tu, den } = ky;
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ moc: mocK, chia, cot: cotK, sx })); } catch { /* bỏ qua */ } }, [mocK, chia, cotK, sx]);
  useEffect(() => { import('../../../lib/bao-cao/pdf.js').then((m) => m.napPdfMake()).catch(() => {}); }, []);   // nạp sẵn để bấm In là có ngay
  useEffect(() => { const f = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [dong]);

  const kyNhanh = useMemo(() => {
    const dauT = homQua.slice(0, 8) + '01', cuoi = congNgay(dauT, -1);
    return [['Hôm qua', homQua, homQua], ['7 ngày', congNgay(homQua, -6), homQua], [`Tháng ${Number(dauT.slice(5, 7))}`, dauT, homQua], [`Tháng ${Number(cuoi.slice(5, 7))}`, cuoi.slice(0, 8) + '01', cuoi]];
  }, [homQua]);
  const quaDai = soNgay(tu, den) > 366;
  const mocDs = useMemo(() => dsMoc(tu, den), [tu, den]);
  const moc = mocDs.find((m) => m.k === mocK) || mocDs[0];
  const goi = (a, b) => ({ p_token: user.token, p_tu: a, p_den: b, p_kv: kv, p_nhom: dau.nhom || '', p_ch: dau.chon || '' });
  const s1 = useSo(goi(tu, den), quaDai ? '' : [tu, den, kv].join('|'));
  const s0 = useSo(goi(moc.tu, moc.den), quaDai ? '' : [moc.tu, moc.den, kv].join('|'));
  const cotTat = useMemo(() => dsCot({ tu, den, moc, tuan }), [tu, den, moc, tuan]);
  const cot = useMemo(() => cotTat.filter((c) => cotK.includes(c.nhom || c.k)), [cotTat, cotK]);
  const chip = useMemo(() => { const o = []; cotTat.forEach((c) => { if (c.nhom) { if (!o.some((x) => x.k === c.nhom)) o.push({ k: c.nhom, o: c.o, ten: tuan ? 'Từng tuần' : 'Từng ngày' }); } else o.push({ k: c.k, o: c.o, ten: c.ten }); }); return o; }, [cotTat, tuan]);
  const ns = useNs(COT_NS.some((k) => cotK.includes(k)), user.token, kv ? [kv] : kvDs.map((k) => k.ma), tu, den);
  const gom = useMemo(() => (s1.d && s0.d ? gomIn(s1.d, s0.d, { kenh, tu, den, moc, ns: ns.m }) : null), [s1.d, s0.d, kenh, tu, den, moc, ns.m]);
  const nhieuKv = !kv && kvDs.length > 1;
  const chiaDung = chia === 'kv' && !nhieuKv ? '' : chia;
  const sxDung = cotTat.some((c) => c.k === sx.k) || sx.k === 'ten' ? sx : { k: 'dtn', tang: false };
  const kq = useMemo(() => (gom ? xepIn(gom, { loc, boTrong, sx: sxDung, cot: cotTat, chia: chiaDung }) : null), [gom, loc, boTrong, sxDung.k, sxDung.tang, cotTat, chiaDung]);   // eslint-disable-line react-hooks/exhaustive-deps
  const loi = quaDai ? 'Chỉ in được tối đa 1 năm một lần.' : s1.loi || s0.loi;
  const tieuDe = kv ? `Doanh thu cửa hàng ${kvDs.find((k) => k.ma === kv)?.ten || KV_TEN[kv] || kv}` : 'Doanh thu hệ thống cửa hàng';
  const kenhTen = tenKenh(kenh) + (dau.tenLoc ? ` · ${dau.tenLoc}` : '');
  const tenCh = (r) => (nhieuKv && r.kv === 'HCM' ? 'HCM ' : '') + tenGon(r.ten);   // xem nhiều khu vực thì giữ mã tỉnh đứng trước
  const phan = useMemo(() => (kq?.so ? soPhan(cot, kq, tenCh) : 1), [kq, cot, nhieuKv]);   // eslint-disable-line react-hooks/exhaustive-deps
  const tenSx = sxDung.k === 'ten' ? 'tên cửa hàng' : ((c) => (c?.nhom ? `${tuan ? 'tuần' : 'ngày'} ${c.dv}` : c?.k === 'dtn' ? (tu === den ? 'doanh thu' : 'trung bình / ngày') : (c?.ten || '').toLowerCase()))(cotTat.find((c) => c.k === sxDung.k));
  const sxChu = `Xếp theo ${tenSx}, ${sxDung.k === 'ten' ? (sxDung.tang ? 'A đến Z' : 'Z đến A') : sxDung.tang ? 'thấp đến cao' : 'cao đến thấp'}.`;
  const ghiThem = den >= homNay ? ['Kỳ này có hôm nay, số còn tăng đến hết ngày.'] : [];

  const batCot = (k) => {
    if (cotK.includes(k)) { if (cot.length > 1 || k === 'ngay') setCotK(cotK.filter((x) => x !== k)); return; }
    setCotK([...cotK, k]);
  };
  const doiSx = (k) => setSx((s) => ({ k, tang: s.k === k ? !s.tang : k === 'ten' }));
  const datNgay = (a, b) => setKy({ tu: a > homNay ? homNay : a, den: b > homNay ? homNay : b });

  const dungTep = async () => {
    const khoa = JSON.stringify([tu, den, kv, kenh, moc.k, chiaDung, loc, boTrong, sxDung, cot.map((c) => c.k), tuan]);
    if (tep.current.khoa === khoa && tep.current.goc === gom) return tep.current.f;
    const { taoPdfBlob } = await import('../../../lib/bao-cao/pdf.js');
    const blob = await taoPdfBlob(docDoanhThu({ tieuDe, kenhTen, tu, den, moc, cot, kq, kenh, tenCh, sxChu, ghiThem, nguoi: user.ten || '', luc: new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) }));
    const d = (s) => s.split('-').reverse().join('-');
    const f = { blob, ten: `${tieuDe} ${tu === den ? d(tu) : d(tu) + ' den ' + d(den)}.pdf`.replace(/[^\p{L}\p{N} ._-]/gu, '') };
    tep.current = { khoa, goc: gom, f }; return f;
  };
  const chay = async (viec) => {
    if (!kq?.so || dang || ns.dang) return;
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
  const lopSo = (c, v) => (c.giua ? 'so giua' : 'so') + (c.dam ? ' dam' : '') + (v === 0 ? ' khong' : '') + (c.mau && v != null ? (v > 0 ? ' tang' : v < 0 ? ' giam' : '') : '');
  const hang = (r) => cot.map((c) => { const v = c.lay(r); return <td key={c.k} className={lopSo(c, v)}>{c.in(v)}</td>; });
  const nutSx = (k, ten, dv) => (
    <button type="button" onClick={() => doiSx(k)}>{ten}{sxDung.k === k && <i>{sxDung.tang ? '▲' : '▼'}</i>}{dv ? <small>{dv}</small> : null}</button>);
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
                {kvDs.length > 1 && <div className="bcin-truong"><span>Khu vực</span><Sel value={kv} onChange={setKv} options={[{ value: '', label: 'Tất cả khu vực', sub: `${kvDs.length} khu vực` }, ...kvDs.map((k) => ({ value: k.ma, label: k.ten, sub: `${fmt(k.so_ch)} cửa hàng` }))]} /></div>}
                <div className="bcin-truong"><span>Cửa hàng</span><Sel value={loc} onChange={setLoc} options={LOC_IN.map(([k, t]) => ({ value: k, label: t }))} /></div>
              </div>
              <label className="idt-tich"><input type="checkbox" checked={boTrong} onChange={(e) => setBoTrong(e.target.checked)} /> Bỏ cửa hàng không có doanh thu trong kỳ</label>
            </section>
            <section className="bcin-the">
              <div className="bcin-the-dau"><h3>Cột in ra</h3><button type="button" className="idt-lai" onClick={() => { setCotK(COT_DAU); setSx({ k: 'dtn', tang: false }); }}>Về mặc định</button></div>
              <p className="idt-nhac">Bấm để thêm hoặc bỏ cột</p>
              {NHOM_COT.map(([g, t]) => (
                <div key={g} className="idt-nhom"><span>{t}</span>
                  <div className="idt-chip">{chip.filter((c) => c.o === g).map((c) => { const on = cotK.includes(c.k); return <button key={c.k} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => batCot(c.k)}>{c.ten}</button>; })}</div>
                </div>))}
              {ns.loi && <p className="bcin-canh">{ns.loi}</p>}
            </section>
          </div>
          <div className="bcin-phai">
            {loi ? <div className="bcin-trong"><b>Chưa lấy được số liệu</b><span>{loi}</span></div>
              : !kq ? <div className="bcin-trong"><span>Đang tải số liệu…</span></div>
                : !kq.so ? <div className="bcin-trong"><b>Không có cửa hàng nào</b><span>Đổi lựa chọn Cửa hàng hoặc khoảng ngày.</span></div>
                  : (
                    <article className="idt-giay">
                      <h3>{tieuDe}</h3>
                      <p className="idt-ky">{kyChu(tu, den)} · {kenhTen} · so với {kyChu(moc.tu, moc.den)} · <b>đơn vị: nghìn đồng</b></p>
                      <p className="idt-cau"><b className="tang">{fmt(kq.tang)}</b> cửa hàng tăng, <b className="giam">{fmt(kq.giam)}</b> cửa hàng giảm. {sxChu}</p>
                      <div className="idt-cuon">
                        <table className="idt-bang">
                          <thead><tr><th className="stt">#</th><th className="ten">{nutSx('ten', 'Cửa hàng')}</th>{cot.map((c) => <th key={c.k} className={(c.giua ? 'so giua' : 'so') + (c.cuoi ? ' cuoi' : '')} aria-sort={sxDung.k === c.k ? (sxDung.tang ? 'ascending' : 'descending') : 'none'}>{c.trong ? c.ten : nutSx(c.k, c.ten, c.dv)}</th>)}</tr></thead>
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
          <span>{kq?.so ? `${fmt(kq.so)} cửa hàng · A4 dọc${phan > 1 ? ` · nhiều cột, in thành ${phan} phần` : ''}` : ''}{ns.dang ? ' · đang lấy giờ công…' : ''}</span>
          <button type="button" className="bcin-nut" disabled={!kq?.so || !!dang || ns.dang} onClick={() => chay('tai')}>{dang === 'tai' ? 'Đang tạo…' : 'Tải PDF'}</button>
          <button type="button" className="btn btn-ai odn-nut-chinh idt-in-nut" disabled={!kq?.so || !!dang || ns.dang} onClick={() => chay('in')}><IcIn /> {dang === 'in' ? 'Đang tạo…' : 'In'}</button>
        </footer>
      </div>
    </div>);
}
