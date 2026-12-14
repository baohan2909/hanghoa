// ============================================================================
// NEW - 3.185.0 · làm lại 3.186.0: SALE CỬA HÀNG (SQL 327 + 328)
//   Chiến dịch bán mã sale đặc biệt tại nhóm cửa hàng doanh số thấp. Theo dõi riêng + quản lý trên app.
//   Lọc: kỳ (mặc định từ ngày triển khai), khu vực, NHÓM cửa hàng tự chọn (nhớ trên máy).
//   NEW - 3.195.0: + Nhóm sale (Nhóm 1 / Nhóm 2 / chưa phân nhóm) + Đợt triển khai (theo ngày triển khai từng CH / chưa triển khai) — SQL 334
//   Thẻ: Tổng quan (điểm chính, biểu đồ, khu vực) · Trước / Sau (TB / ngày, đối chứng) · Sản phẩm (ABCD, mẫu / mã)
//        · Cửa hàng · Theo ngày · Quản lý (thêm / gỡ CH, mã, trạng thái). Xuất: Báo cáo PDF A4 + Dữ liệu Excel.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { IcRefresh, IcAlert } from '../lib/icons.jsx';
import { Lech } from '../lib/bao-cao/thanhPhan.jsx';
import NutXuat from '../lib/bao-cao/NutXuat.jsx';
import { fmt, tien, tbN, tbTien, ngayVN, n0, pt, ngayHet, TT_CD, tinhTruocSau, NHOM_SALE, tenNhomSale, tenDot } from './salech/chung.jsx';
import { TongQuan, TruocSau, SanPham, CuaHang, TheoNgay } from './salech/Tab.jsx';
import QuanLy from './salech/QuanLy.jsx';
import HoSoCh from './salech/HoSoCh.jsx';   // NEW - 3.196.0: hồ sơ 1 cửa hàng (SQL 335)

const LS = 'ns_salech_v1';
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };
const ghiLs = (o) => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch { /* bỏ qua */ } };
const truNgay = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() - n); return isoVN(d); };
const THE = [['tq', 'Tổng quan'], ['ts', 'Trước / Sau'], ['sp', 'Sản phẩm'], ['ch', 'Cửa hàng'], ['ng', 'Theo ngày'], ['ql', 'Quản lý']];

export default function SaleCuaHang() {
  const { user, baoToast } = useApp();
  const ls0 = useMemo(docLs, []);
  const [tu, setTu] = useState(ls0.tu || '');           // '' = từ ngày triển khai
  const [den, setDen] = useState(ls0.den || '');        // '' = ngày có số bán mới nhất
  const [kv, setKv] = useState(ls0.kv || '');
  const [chon, setChon] = useState(ls0.chon || []);
  const [nhomS, setNhomS] = useState(ls0.nhomS || '');   // NEW - 3.195.0: '' | '1' | '2' | 'x' (chưa phân nhóm)
  const [dot, setDot] = useState(ls0.dot || '');         // NEW - 3.195.0: '' | 'da' (đã triển khai) | 'chua' | 'YYYY-MM-DD'
  const [dsAll, setDsAll] = useState([]);                // danh sách CH đầy đủ của chiến dịch (lần tải gần nhất) để lọc nhóm / đợt
  const [the, setThe] = useState(ls0.the || 'tq');
  const [d, setD] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const [lan, setLan] = useState(0);
  const [moChon, setMoChon] = useState(false);
  const [hoSo, setHoSo] = useState(null);   // NEW - 3.196.0: mã CH đang mở hồ sơ
  const goi = useRef(0);

  useEffect(() => { ghiLs({ tu, den, kv, chon, the, nhomS, dot }); }, [tu, den, kv, chon, the, nhomS, dot]);
  // NEW - 3.195.0: lọc nhóm sale / đợt triển khai → tính danh sách CH gửi máy chủ (chưa có danh sách thì tải đủ trước)
  const khopNhom = (c) => !nhomS || (nhomS === 'x' ? !c.nhom : c.nhom === nhomS);
  const khopDot = (c) => !dot || (dot === 'chua' ? !c.bat_dau : dot === 'da' ? !!c.bat_dau : c.bat_dau === dot);
  const dsLoc = useMemo(() => {
    if (chon.length || (!nhomS && !dot) || !dsAll.length) return null;
    const a = dsAll.filter((c) => (!kv || c.kv === kv) && khopNhom(c) && khopDot(c)).map((c) => c.ma_ch);
    return a.length ? a : ['—'];
  }, [chon, nhomS, dot, kv, dsAll]);   // eslint-disable-line react-hooks/exhaustive-deps
  const khoaLoc = dsLoc ? dsLoc.join(',') : '';
  useEffect(() => {
    const l = ++goi.current;
    setDang(true); setLoi('');
    sb.rpc('fn_sale_ch_bao_cao', { p_token: user.token, p_tu: tu || null, p_den: den || null, p_ds_ch: chon.length ? chon : dsLoc, p_khu_vuc: chon.length || dsLoc ? null : kv || null })
      .then(({ data, error }) => {
        if (l !== goi.current) return;
        setDang(false);
        if (error) {
          setLoi(/could not find|does not exist|PGRST202/i.test(error.message || '') ? 'Máy chủ chưa cập nhật phần Sale cửa hàng' : error.message || 'Không tải được');
          return;
        }
        setD(data);
        if (data?.ds_ch?.length) setDsAll(data.ds_ch);
      });
  }, [tu, den, kv, chon, lan, user.token, khoaLoc]);   // eslint-disable-line react-hooks/exhaustive-deps

  const cd = d?.chien_dich || {};
  const dsCh = d?.ds_ch || [];
  // NEW - 3.195.0: số CH theo nhóm / đợt (đếm trong khu vực đang chọn) cho 2 ô lọc
  const goc = useMemo(() => dsCh.filter((c) => !kv || c.kv === kv), [dsCh, kv]);
  const dsDot = useMemo(() => [...new Set(dsCh.map((c) => c.bat_dau).filter(Boolean))].sort(), [dsCh]);
  const demN = (f) => goc.filter((c) => khopDot(c) && f(c)).length, demD = (f) => goc.filter((c) => khopNhom(c) && f(c)).length;
  const dsKv = useMemo(() => [...new Set(dsCh.map((c) => c.kv).filter(Boolean))].sort(), [dsCh]);
  const n = d?.so_ngay || 1;
  const tq = d?.tq || {}, tq0 = d?.tq0 || {};
  const tonSale = (d?.theo_ch || []).reduce((s, c) => s + n0(c.ton_sale), 0);
  const chBan = (d?.theo_ch || []).filter((c) => n0(c.sl_sale)).length;
  const ts = useMemo(() => (d ? tinhTruocSau(d) : null), [d]);
  const homQua = truNgay(isoVN(), 1);
  const NHANH = [
    ['Từ ngày triển khai', '', ''],
    ['Hôm qua', homQua, homQua],
    ['7 ngày qua', truNgay(homQua, 6), homQua],
    ['30 ngày qua', truNgay(homQua, 29), homQua],
    ['Tháng này', isoVN().slice(0, 8) + '01', isoVN()],
  ];
  const locThem = [nhomS && tenNhomSale(nhomS === 'x' ? '' : nhomS), dot && (dot === 'da' ? 'Đã triển khai' : tenDot(dot === 'chua' ? '' : dot))].filter(Boolean).join(' · ');
  const phamVi = chon.length ? `${chon.length} cửa hàng tự chọn`
    : (kv || locThem) ? [kv && `Khu vực ${kv}`, locThem].filter(Boolean).join(' · ') + ` · ${d?.so_ch_chon ?? '…'} cửa hàng` : `Toàn bộ ${cd.so_ch ?? '…'} cửa hàng`;
  const chonCh = (ma) => { setChon([ma]); setKv(''); setNhomS(''); setDot(''); setThe('tq'); };
  const moCh = (ma) => setHoSo(ma);   // NEW - 3.196.0: bấm 1 cửa hàng → mở hồ sơ (lọc cả màn: nút trong hồ sơ)
  const coLoc = tu || den || kv || chon.length || nhomS || dot;

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Sale cửa hàng</h1>
          <div className="sub">
            {cd.ten ? <>{cd.ten} · bắt đầu {ngayVN(cd.bat_dau)} · {fmt(cd.so_ch)} cửa hàng · {fmt(cd.so_ma)} mã sale · số bán đến {ngayVN(d?.moi)}</>
              : 'Theo dõi chiến dịch bán mã sale đặc biệt tại nhóm cửa hàng'}
            {cd.trang_thai && <span className={'odn-chip sch-tt ' + (TT_CD[cd.trang_thai]?.[1] || 'xam')}>{TT_CD[cd.trang_thai]?.[0]}</span>}
          </div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang" onClick={() => setLan((x) => x + 1)} disabled={dang}><IcRefresh /> {dang ? 'Đang tải…' : 'Tải lại'}</button>
        </div>
      </div>

      <div className="odn tts bo sch">
        <div className="odn-loc">
          <DateBox label="Từ" value={tu || d?.tu || ''} onChange={(v) => { setTu(v); if (den && v > den) setDen(v); }} />
          <DateBox label="Đến" value={den || d?.den || ''} onChange={(v) => { setDen(v); if (tu && v < tu) setTu(v); }} />
          <Sel value={kv} onChange={(v) => { setKv(v); setChon([]); }} placeholder="Khu vực"
            options={[{ value: '', label: 'Mọi khu vực' }, ...dsKv.map((k) => ({ value: k, label: k, sub: `${dsCh.filter((c) => c.kv === k).length} cửa hàng` }))]} />
          <Sel value={nhomS} onChange={(v) => { setNhomS(v); setChon([]); }} placeholder="Nhóm sale"
            options={[{ value: '', label: 'Mọi nhóm sale', sub: `${demN(() => true)} cửa hàng` },
              ...Object.entries(NHOM_SALE).map(([k, [t, m]]) => ({ value: k, label: t, sub: `${m} · ${demN((c) => c.nhom === k)} cửa hàng` })),
              ...(demN((c) => !c.nhom) ? [{ value: 'x', label: 'Chưa phân nhóm', sub: `${demN((c) => !c.nhom)} cửa hàng` }] : [])]} />
          <Sel value={dot} onChange={(v) => { setDot(v); setChon([]); }} placeholder="Đợt triển khai"
            options={[{ value: '', label: 'Mọi đợt triển khai', sub: `${demD(() => true)} cửa hàng` },
              { value: 'da', label: 'Đã triển khai', sub: `${demD((c) => !!c.bat_dau)} cửa hàng · ${dsDot.filter((x) => demD((c) => c.bat_dau === x)).length} đợt` },
              ...dsDot.filter((x) => x === dot || demD((c) => c.bat_dau === x)).map((x) => ({ value: x, label: tenDot(x), sub: `${demD((c) => c.bat_dau === x)} cửa hàng` })),
              { value: 'chua', label: 'Chưa triển khai', sub: `${demD((c) => !c.bat_dau)} cửa hàng` }]} />
          <button className={'odn-nut-phu sch-nut-nhom' + (chon.length ? ' on' : '')} onClick={() => setMoChon(true)}>
            {chon.length ? `Nhóm: ${chon.length} cửa hàng` : 'Chọn nhóm cửa hàng'}</button>
          {coLoc ? <button className="odn-nut-phu" onClick={() => { setTu(''); setDen(''); setKv(''); setChon([]); setNhomS(''); setDot(''); }}>Bỏ lọc</button> : null}
          <span className="sch-day" />
          <NutXuat sanSang={!!d && !dang}
            taoBaoCao={async (bao) => (await import('./salech/xuat.js')).taoPdf(d, { pham: phamVi, nguoi: user.ten || user.ma_dang_nhap }, bao)}
            taoDuLieu={async (bao) => (await import('./salech/xuat.js')).taoExcel(d, { pham: phamVi }, bao)}
            ghiChu="Xuất đúng kỳ và phạm vi cửa hàng đang xem" />
        </div>
        <div className="tts-nhanh">
          {NHANH.map(([ten, a, b]) => <button key={ten} className={tu === a && den === b ? 'on' : ''} onClick={() => { setTu(a); setDen(b); }}>{ten}</button>)}
          {d && <span className="odn-phu">{phamVi} · {n} ngày · so với kỳ trước {ngayVN(d.tu0).slice(0, 5)} – {ngayVN(d.den0).slice(0, 5)}</span>}
        </div>

        {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

        <div className="odn-kpi sch-kpi">
          <div className="odn-k"><span>Doanh số</span><b>{d ? tien(tq.dt) : '…'}</b>
            <em>TB {tbTien(tq.dt, n)} / ngày {d && <Lech moi={tq.dt} cu={tq0.dt} />}</em></div>
          <div className="odn-k"><span>Số lượng bán</span><b>{d ? fmt(tq.sl) : '…'}</b>
            <em>TB {tbN(tq.sl, n)} cái / ngày {d && <Lech moi={tq.sl} cu={tq0.sl} />}</em></div>
          <div className="odn-k sale"><span>Doanh số hàng sale</span><b>{d ? tien(tq.dt_sale) : '…'}</b>
            <em>{pt(tq.dt_sale, tq.dt)} doanh số · TB {tbTien(tq.dt_sale, n)} / ngày</em></div>
          <div className="odn-k sale"><span>Số lượng hàng sale</span><b>{d ? fmt(tq.sl_sale) : '…'}</b>
            <em>TB {tbN(tq.sl_sale, n)} cái / ngày {d && <Lech moi={tq.sl_sale} cu={tq0.sl_sale} />}</em></div>
          <div className="odn-k"><span>Cửa hàng có bán sale</span><b>{d ? `${chBan}/${d.so_ch_chon}` : '…'}</b>
            <em>{fmt(tq.so_ma_ban)} mã sale có bán</em></div>
          <div className="odn-k"><span>Tồn hàng sale tại CH</span><b>{d ? fmt(tonSale) : '…'}</b>
            <em>{ngayHet(tonSale, tq.sl_sale, n) ? `đủ bán ~${fmt(ngayHet(tonSale, tq.sl_sale, n))} ngày theo nhịp hiện tại` : 'cái'}</em></div>
          <div className={'odn-k' + (ts?.chenh != null && ts.chenh < 0 ? ' do' : '')}><span>Hiệu quả riêng chiến dịch</span>
            <b>{ts?.chenh == null ? '—' : `${ts.chenh >= 0 ? '+' : '−'}${Math.abs(ts.chenh).toLocaleString('vi', { maximumFractionDigits: 1 })}%`}</b>
            <em>tăng trưởng TB / CH / ngày so với {fmt(ts?.doiChung.so_ch)} CH đối chứng</em></div>
        </div>

        <div className="tss-seg sch-the">
          {THE.map(([k, t]) => <button key={k} className={the === k ? 'on' : ''} onClick={() => setThe(k)}>{t}</button>)}
        </div>

        {the === 'ql' ? <QuanLy user={user} baoToast={baoToast} doi={() => setLan((x) => x + 1)} />
          : !d ? <div className="odn-trong">{dang ? 'Đang tải số liệu…' : 'Chưa có số liệu'}</div>
            : the === 'tq' ? <TongQuan d={d} chonKv={(k) => { setKv(k); setChon([]); }} />
              : the === 'ts' ? <TruocSau d={d} chonCh={moCh} />
                : the === 'sp' ? <SanPham d={d} />
                  : the === 'ch' ? <CuaHang d={d} chonCh={moCh} />
                    : <TheoNgay d={d} />}
      </div>

      {hoSo && <HoSoCh key={hoSo} ma={hoSo} user={user} tuMac={d?.tu || ''} denMac={d?.den || ''} dong={() => setHoSo(null)}
        locCaMan={() => { chonCh(hoSo); setHoSo(null); }} />}
      {moChon && <ChonNhom ds={dsCh} chon={chon} dong={() => setMoChon(false)} luu={(x) => { setChon(x); setKv(''); setNhomS(''); setDot(''); setMoChon(false); }} />}
    </>
  );
}

// Hộp chọn NHÓM cửa hàng: tick từng cửa hàng hoặc cả khu vực
function ChonNhom({ ds, chon, dong, luu }) {
  const [x, setX] = useState(new Set(chon));
  const [q, setQ] = useState('');
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  const nhom = useMemo(() => {
    const m = new Map(); const k = q.trim().toLowerCase();
    for (const c of ds) { if (k && !(`${c.ten} ${c.ma_ch}`).toLowerCase().includes(k)) continue; const a = m.get(c.kv || 'Khác') || []; a.push(c); m.set(c.kv || 'Khác', a); }
    return [...m.entries()];
  }, [ds, q]);
  const doi = (ma) => setX((s) => { const t = new Set(s); if (t.has(ma)) t.delete(ma); else t.add(ma); return t; });
  const doiKv = (cs) => setX((s) => { const t = new Set(s); const het = cs.every((c) => t.has(c.ma_ch)); cs.forEach((c) => (het ? t.delete(c.ma_ch) : t.add(c.ma_ch))); return t; });
  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop sch-chon" role="dialog" aria-label="Chọn nhóm cửa hàng" onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>Chọn nhóm cửa hàng</b><button className="modal-x" onClick={dong} aria-label="Đóng">✕</button></div>
        <div className="modal-than">
          <div className="odn-loc">
            <label className="odn-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm cửa hàng…" /></label>
            <button className="odn-nut-phu" onClick={() => setX(new Set())}>Bỏ chọn hết</button>
          </div>
          <div className="sch-chon-ds">
            {nhom.map(([k, cs]) => (
              <div key={k} className="sch-chon-kv">
                <button className={'sch-chon-dau' + (cs.every((c) => x.has(c.ma_ch)) ? ' on' : '')} onClick={() => doiKv(cs)}>
                  <i className="sch-o-tick" />{k} <small>{cs.filter((c) => x.has(c.ma_ch)).length}/{cs.length}</small></button>
                {cs.map((c) => (
                  <button key={c.ma_ch} className={'sch-chon-ch' + (x.has(c.ma_ch) ? ' on' : '')} onClick={() => doi(c.ma_ch)}>
                    <i className="sch-o-tick" />{c.ten} <small>{c.ma_ch} · {tenNhomSale(c.nhom)} · {tenDot(c.bat_dau)}</small></button>))}
              </div>))}
          </div>
          <div className="xuat-nut-ds">
            <button className="btn btn-ai" onClick={() => luu([...x])}>{x.size ? `Xem ${x.size} cửa hàng đã chọn` : 'Xem tất cả cửa hàng'}</button>
            <button className="odn-nut-phu" onClick={dong}>Đóng</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
