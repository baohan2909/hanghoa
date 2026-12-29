// ============================================================================
// NEW - 3.185.0 · làm lại 3.186.0: SALE CỬA HÀNG (SQL 327 + 328)
//   Chiến dịch bán mã sale đặc biệt tại nhóm cửa hàng doanh số thấp. Theo dõi riêng + quản lý trên app.
// NEW - 3.212.0: LÀM LẠI TOÀN BỘ GIAO DIỆN (SQL 349)
//   Thanh bộ lọc chung: thời gian (Từ ngày triển khai · Hôm nay · Hôm qua · 7 ngày gần nhất · 30 ngày gần nhất · Tháng này · tự chọn)
//     + Khu vực · Nhóm sale · Đợt triển khai · Chọn cửa hàng. Mặc định: 7 ngày gần nhất, các cửa hàng ĐÃ triển khai.
//     Các kỳ có sẵn tính đến hết ngày hôm qua (đủ ngày) — "Hôm nay" xem số đang bán trong ngày.
//   Thẻ: Doanh thu (salech/DoanhThu) · Hiệu quả chiến dịch (salech/HieuQua) · Sản phẩm (salech/SanPhamBc) · Quản lý (salech/QuanLy).
//   Doanh thu mỗi cửa hàng chỉ tính từ ngày triển khai của cửa hàng đó. Bấm một cửa hàng → chi tiết cửa hàng (salech/HoSoCh).
// NEW - 3.242.x: NHÚNG vào Báo cáo doanh thu & hàng hóa › Hệ thống cửa hàng › Chiến dịch sale (prop nhung):
//   nhung = { the ('dt'|'hh'|'ch'|'hq'|'ai'|'ql'), nav (thanh thẻ của phần), dauLoc (công tắc Toàn bộ / Chiến dịch), lan (Làm mới của khung),
//             laAdmin (thẻ Quản lý chiến dịch), moHoSo(ma) (hồ sơ cửa hàng dùng chung), veCuaHang({ dsLoc, tu, den }) (thẻ Cửa hàng) }
//   → ẩn tiêu đề riêng + thanh thẻ riêng; giữ bộ lọc thời gian / khu vực / nhóm sale / đợt / chọn cửa hàng; AI giám sát chỉ cửa hàng đang lọc (fn_bc_sgs).
//   Máy chủ (SQL 395): tài khoản quyền khu vực chỉ thấy cửa hàng thuộc khu vực của mình (fn_sale_ch_khung / bc_* / ch).
// ============================================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { IcRefresh, IcAlert } from '../lib/icons.jsx';
import NutXuat from '../lib/bao-cao/NutXuat.jsx';
import { ngayVN, TT_CD, NHOM_SALE, tenNhomSale, napNhomSale } from './salech/chung.jsx';
import DoanhThu from './salech/DoanhThu.jsx';
import HieuQua from './salech/HieuQua.jsx';
import SanPhamBc from './salech/SanPhamBc.jsx';
import QuanLy from './salech/QuanLy.jsx';
import HoSoCh from './salech/HoSoCh.jsx';
import AiGiamSat from './salech/AiGiamSat.jsx';   // NEW - 3.239.0
import { CoBoiCanh } from './bcdt/BangXem.jsx';

const LS = 'ns_salech_v2';   // NEW - 3.212.0: khoá mới → mặc định 7 ngày gần nhất + cửa hàng đã triển khai
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };
const ghiLs = (o) => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch { /* bỏ qua */ } };
const congNgay = (iso, k) => { const x = new Date(iso + 'T00:00:00'); x.setDate(x.getDate() + k); return isoVN(x); };
const ddmm = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '');
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const THE = [['dt', 'Doanh thu'], ['hq', 'Hiệu quả chiến dịch'], ['sp', 'Sản phẩm'], ['ai', 'AI giám sát'], ['ql', 'Quản lý']];
const KY = [['tk', 'Từ ngày triển khai'], ['hn', 'Hôm nay'], ['hq', 'Hôm qua'], ['7', '7 ngày gần nhất'], ['30', '30 ngày gần nhất'], ['thang', 'Tháng này']];
// [từ, đến] của từng kỳ có sẵn — từ = null nghĩa là từ ngày triển khai của từng cửa hàng
function tinhKy(k, hn) {
  const hq = congNgay(hn, -1);
  if (k === 'tk') return [null, hq];
  if (k === 'hn') return [hn, hn];
  if (k === 'hq') return [hq, hq];
  if (k === '30') return [congNgay(hq, -29), hq];
  if (k === 'thang') { const dau = hn.slice(0, 8) + '01'; return [dau, hq < dau ? hn : hq]; }
  return [congNgay(hq, -6), hq];
}
const thongBao = (e) => (/could not find|does not exist|PGRST202/i.test(e?.message || '') ? 'Máy chủ chưa cập nhật phần Sale cửa hàng' : e?.message || 'Không tải được');

// tải 1 hàm báo cáo theo khoá; giữ số cũ trong lúc tải số mới
function useTai(bat, fn, args, khoa) {
  const [st, setSt] = useState({ khoa: null, d: null, loi: '' });
  const [dang, setDang] = useState(false);
  useEffect(() => {
    if (!bat || !khoa) return undefined;
    let song = true;
    setDang(true);
    sb.rpc(fn, args).then(({ data, error }) => {
      if (!song) return;
      setDang(false);
      setSt(error ? { khoa, d: null, loi: thongBao(error) } : { khoa, d: data, loi: '' });
    });
    return () => { song = false; };
  }, [bat, khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  return { d: st.d, dung: st.khoa === khoa, loi: st.khoa === khoa ? st.loi : '', dang };
}

export default function SaleCuaHang({ chiXem = false, dangXuat = null, nhung = null }) {   // NEW - 3.212.3: chiXem = tài khoản chỉ xem (ẩn thẻ Quản lý) · NEW - 3.242.x: nhung
  const { user, baoToast } = useApp();
  const ls0 = useMemo(docLs, []);
  const [ky, setKy] = useState(ls0.ky || '7');
  const [tuTuy, setTuTuy] = useState(ls0.tu || '');
  const [denTuy, setDenTuy] = useState(ls0.den || '');
  const [kv, setKv] = useState(ls0.kv || '');
  const [nhom, setNhom] = useState(ls0.nhom || '');
  // NEW - 3.237.0: chỉ xem cửa hàng ĐÃ triển khai — bỏ lựa chọn "Tất cả đợt (gồm cả chưa triển khai)" và "Chưa triển khai"
  const [dot, setDot] = useState(ls0.dot && ls0.dot !== 'chua' ? ls0.dot : 'da');
  const [chon, setChon] = useState(ls0.chon || []);
  const dsThe = chiXem ? THE.filter(([k]) => k !== 'ql') : THE;
  const [theRieng, setThe] = useState(dsThe.some(([k]) => k === ls0.the) ? ls0.the : 'dt');
  const the = nhung ? ({ hh: 'sp' }[nhung.the] || nhung.the) : theRieng;   // NEW - 3.242.x: khi nhúng, thẻ do phần Hệ thống cửa hàng điều khiển
  const [khung, setKhung] = useState(null);
  const [loiKhung, setLoiKhung] = useState('');
  const [lanRieng, setLan] = useState(0);
  const lan = lanRieng + (nhung?.lan || 0);   // NEW - 3.242.x: Làm mới của khung báo cáo
  const [moChon, setMoChon] = useState(false);
  const [hoSo, setHoSo] = useState(null);
  useEffect(() => { ghiLs({ ky, tu: tuTuy, den: denTuy, kv, nhom, dot, chon, the: theRieng }); }, [ky, tuTuy, denTuy, kv, nhom, dot, chon, theRieng]);
  useEffect(() => {
    let song = true;
    sb.rpc('fn_sale_ch_khung', { p_token: user.token }).then(({ data, error }) => {
      if (!song) return;
      if (error) setLoiKhung(thongBao(error)); else { napNhomSale(data?.chien_dich?.nhom_ds); setKhung(data); setLoiKhung(''); }   // NEW - 3.220.0
    });
    return () => { song = false; };
  }, [user.token, lan]);

  const hn = isoVN();
  const [tu, den] = ky === 'tuy' ? [tuTuy || congNgay(hn, -1), denTuy || congNgay(hn, -1)] : tinhKy(ky, hn);
  const dsCh = khung?.ds_ch || [];
  const khopNhom = (c) => !nhom || (nhom === 'x' ? !c.nhom : c.nhom === nhom);
  const khopDot = (c) => (dot === 'da' || !dot ? !!c.bat_dau : c.bat_dau === dot);
  const dsLoc = useMemo(() => (chon.length ? dsCh.filter((c) => chon.includes(c.ma) && c.bat_dau)
    : dsCh.filter((c) => (!kv || c.kv === kv) && khopNhom(c) && khopDot(c))).map((c) => c.ma), [dsCh, chon, kv, nhom, dot]);   // eslint-disable-line react-hooks/exhaustive-deps
  const khoaCh = dsLoc.join(',');
  const coCh = dsLoc.length > 0 && !!khung;
  const argKy = { p_token: user.token, p_tu: tu, p_den: den, p_ds_ch: dsLoc };
  const dt = useTai(coCh && the === 'dt', 'fn_sale_ch_bc_dt', argKy, `${tu}|${den}|${khoaCh}|${lan}`);
  const hq = useTai(coCh && the === 'hq', 'fn_sale_ch_bc_hq', { p_token: user.token, p_den: den, p_ds_ch: dsLoc }, `${den}|${khoaCh}|${lan}`);
  const sp = useTai(coCh && the === 'sp', 'fn_sale_ch_bc_sp', argKy, `${tu}|${den}|${khoaCh}|${lan}`);
  const goiCt = useCallback((mm) => sb.rpc('fn_sale_ch_bc_sp_ct', { p_token: user.token, p_mm: mm, p_tu: tu, p_den: den, p_ds_ch: dsLoc })
    .then(({ data, error }) => { if (error) throw new Error(thongBao(error)); return data; }), [user.token, tu, den, khoaCh]);   // eslint-disable-line react-hooks/exhaustive-deps

  // đếm cho các ô lọc (trong khu vực đang chọn)
  const goc = dsCh.filter((c) => !kv || c.kv === kv);
  const demN = (f) => goc.filter((c) => khopDot(c) && f(c)).length, demD = (f) => goc.filter((c) => khopNhom(c) && f(c)).length;
  const dsKv = [...new Set(dsCh.map((c) => c.kv).filter(Boolean))].sort();
  const dsDot = [...new Set(dsCh.map((c) => c.bat_dau).filter(Boolean))].sort();
  const cd = khung?.chien_dich || {};
  const soDa = dsCh.filter((c) => c.bat_dau).length;
  const coLoc = kv || nhom || dot !== 'da' || chon.length;
  // NEW - 3.237.0: thẻ "Cửa hàng triển khai" — theo khu vực / nhóm sale đang lọc
  const gocTk = dsCh.filter((c) => (!kv || c.kv === kv) && khopNhom(c));
  const tk = { so: dsLoc.length, dot: new Set(dsCh.filter((c) => dsLoc.includes(c.ma)).map((c) => c.bat_dau)).size,
    chua: chon.length ? 0 : gocTk.filter((c) => !c.bat_dau).length };
  const xoaLoc = () => { setKv(''); setNhom(''); setDot('da'); setChon([]); };
  const nKy = tu ? Math.round((new Date(den) - new Date(tu)) / 864e5) + 1 : null;
  const phamVi = (chon.length ? `${chon.length} cửa hàng tự chọn`
    : [kv || 'Tất cả khu vực', nhom ? (nhom === 'x' ? 'Chưa phân nhóm' : tenNhomSale(nhom)) : null,
      dot === 'da' || !dot ? 'Tất cả đợt triển khai' : 'Đợt ' + ddmm(dot)].filter(Boolean).join(' · '))
    + ` · ${fmt(dsLoc.length)} cửa hàng`;
  const kyChu = ky === 'tk' ? `từ ngày triển khai đến ${ddmm(den)}` : nKy === 1 ? `ngày ${ddmm(den)}` : `${ddmm(tu)} – ${ddmm(den)} · ${nKy} ngày`;
  const hienTai = the === 'dt' ? dt : the === 'hq' ? hq : the === 'sp' ? sp : null;
  const moHoSo = (ma) => (nhung?.moHoSo ? nhung.moHoSo(ma) : setHoSo(ma));
  const coLocTg = the !== 'ql' && the !== 'ai';
  const tuCh = tu || dsCh.filter((c) => dsLoc.includes(c.ma)).map((c) => c.bat_dau).filter(Boolean).sort()[0] || cd.bat_dau || den;   // thẻ Cửa hàng: "từ ngày triển khai" = đợt sớm nhất đang lọc
  const nutXuat = the !== 'ql' && the !== 'ai' && the !== 'ch' && (
    <NutXuat sanSang={coCh}
      taoBaoCao={async (bao) => (await import('./salech/xuat.js')).taoPdf({ sb, token: user.token, tu, den, ds: dsLoc, the: { dt: dt.dung ? dt.d : null, hq: hq.dung ? hq.d : null, sp: sp.dung ? sp.d : null } },
        { pham: phamVi, ky: kyChu, nguoi: user.ten || user.ma_dang_nhap }, bao)}
      taoDuLieu={async (bao) => (await import('./salech/xuat.js')).taoExcel({ sb, token: user.token, tu, den, ds: dsLoc, the: { dt: dt.dung ? dt.d : null, hq: hq.dung ? hq.d : null, sp: sp.dung ? sp.d : null } },
        { pham: phamVi, ky: kyChu }, bao)}
      ghiChu="Xuất đúng thời gian và các cửa hàng đang xem" />);
  const thongTinCd = cd.ten ? <>{cd.ten} · bắt đầu {ngayVN(cd.bat_dau)} · {fmt(soDa)}/{fmt(cd.so_ch)} cửa hàng đã triển khai · {fmt(cd.so_ma)} mã sale · số liệu đến {ngayVN(khung?.moi)}</>
    : 'Theo dõi chiến dịch bán mã sale tại nhóm cửa hàng';
  const chHoSo = dsCh.find((c) => c.ma === hoSo);

  return (
    <>
      {!nhung && <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Sale cửa hàng</h1>
          <div className="sub">
              {thongTinCd}
            {cd.trang_thai && <span className={'odn-chip sch-tt ' + (TT_CD[cd.trang_thai]?.[1] || 'xam')}>{TT_CD[cd.trang_thai]?.[0]}</span>}
          </div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang" onClick={() => setLan((x) => x + 1)} disabled={hienTai?.dang}><IcRefresh /> {hienTai?.dang ? 'Đang tải…' : 'Làm mới'}</button>
          {dangXuat && <button className="dh-nut-trang" onClick={dangXuat}>Đăng xuất</button>}
        </div>
      </div>}

      <div className={nhung ? 'sc5-trang sch-nhung' : 'sc5'}>
        {!nhung && <div className="sc5-thanh">
          <nav className="sc5-the" aria-label="Mục báo cáo">
            {dsThe.map(([k, t]) => <button key={k} className={the === k ? 'on' : ''} aria-current={the === k ? 'page' : undefined} onClick={() => setThe(k)}>{t}</button>)}
          </nav>
          {nutXuat}
        </div>}

        {(nhung || coLocTg) && (
          <section className="sc5-loc" aria-label="Bộ lọc">
            {nhung && (
              <div className="sc5-loc-hang sch-nhung-dau">
                {nhung.dauLoc}
                <span className="sch-nhung-cd">{thongTinCd}
                  {cd.trang_thai && <span className={'odn-chip sch-tt ' + (TT_CD[cd.trang_thai]?.[1] || 'xam')}>{TT_CD[cd.trang_thai]?.[0]}</span>}
                  {khung?.gioi_han && <em> · chỉ cửa hàng thuộc khu vực được xem</em>}</span>
              </div>)}
            {(coLocTg || (nhung && the === 'ai')) && <>
            {coLocTg && <div className="sc5-loc-hang">
              <div className="sc5-ky" role="group" aria-label="Thời gian">
                {KY.map(([k, t]) => <button key={k} className={ky === k ? 'on' : ''} onClick={() => setKy(k)}>{t}</button>)}
              </div>
              <div className="sc5-ngay-chon">
                <DateBox label="Từ" value={ky === 'tk' ? '' : tu} onChange={(v) => { if (!v) return; setTuTuy(v); setDenTuy(den < v ? v : den); setKy('tuy'); }} />
                <DateBox label="Đến" value={den} onChange={(v) => { if (!v) return; setDenTuy(v); setTuTuy(ky === 'tk' ? (dsDot[0] || cd.bat_dau || congNgay(v, -6)) : tu > v ? v : tu); setKy('tuy'); }} />
              </div>
            </div>}
            <div className="sc5-loc-hang">
              <Sel value={kv} onChange={(v) => { setKv(v); setChon([]); }} placeholder="Tất cả khu vực"
                options={[{ value: '', label: 'Tất cả khu vực', sub: `${dsCh.length} cửa hàng` }, ...dsKv.map((k) => ({ value: k, label: k, sub: `${dsCh.filter((c) => c.kv === k).length} cửa hàng` }))]} />
              <Sel value={nhom} onChange={(v) => { setNhom(v); setChon([]); }} placeholder="Tất cả nhóm sale"
                options={[{ value: '', label: 'Tất cả nhóm sale', sub: `${demN(() => true)} cửa hàng` },
                  ...Object.entries(NHOM_SALE).map(([k, [t, m]]) => ({ value: k, label: t, sub: `${m} · ${demN((c) => c.nhom === k)} cửa hàng` })),
                  ...(demN((c) => !c.nhom) ? [{ value: 'x', label: 'Chưa phân nhóm', sub: `${demN((c) => !c.nhom)} cửa hàng` }] : [])]} />
              <Sel value={dot || 'da'} onChange={(v) => { setDot(v || 'da'); setChon([]); }} placeholder="Tất cả đợt triển khai"
                options={[{ value: 'da', label: 'Tất cả đợt triển khai', sub: `${demD((c) => !!c.bat_dau)} cửa hàng · ${dsDot.length} đợt` },
                  ...dsDot.map((x) => ({ value: x, label: 'Đợt ' + ngayVN(x), sub: `${demD((c) => c.bat_dau === x)} cửa hàng` }))]} />
              <button className={'sc5-nut' + (chon.length ? ' on' : '')} onClick={() => setMoChon(true)}>
                {chon.length ? `Đã chọn ${chon.length} cửa hàng` : 'Chọn cửa hàng'}</button>
              {coLoc ? <button className="sc5-nut phu" onClick={xoaLoc}>Xóa bộ lọc</button> : null}
              <span className="sc5-pham"><b>{fmt(dsLoc.length)}</b> cửa hàng{the === 'ai' ? ' · tín hiệu hôm nay và hôm qua' : ` · ${the === 'hq' ? `tính đến ${ddmm(den)}` : kyChu}${the === 'ch' ? ' · tiền: triệu đồng' : ' · tiền: nghìn đồng'}`}</span>
            </div>
            </>}
          </section>)}

        {nhung && <div className="sc5-thanh">{nhung.nav}{nutXuat}</div>}

        {loiKhung && <div className="odn-bao do"><IcAlert /> Không tải được: {loiKhung} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}
        {hienTai?.loi && <div className="odn-bao do"><IcAlert /> Không tải được: {hienTai.loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

        <CoBoiCanh phan="Chiến dịch sale" ky={kyChu[0].toUpperCase() + kyChu.slice(1)} kyNgan={`${tu ? ddmm(tu).replace('/', '-') + ' den ' : ''}${ddmm(den).replace('/', '-')}`} pham={phamVi} donVi="Đơn vị tiền: nghìn đồng" nguoi={user.ten || user.ma_dang_nhap || ''}>
        {the === 'ai' ? <AiGiamSat user={user} baoToast={baoToast} lan={lan} pCh={nhung ? (khung ? dsLoc : []) : undefined} />
          : the === 'ql' ? ((nhung ? nhung.laAdmin : !chiXem) ? <QuanLy user={user} baoToast={baoToast} doi={() => setLan((x) => x + 1)} /> : <div className="sc5-cho">Chỉ Quản trị quản lý chiến dịch.</div>)
          : !khung ? <div className="sc5-cho">{loiKhung ? '' : 'Đang tải…'}</div>
            : !dsLoc.length ? <div className="sc5-cho">Không có cửa hàng nào khớp bộ lọc. <button className="sc5-nut phu" onClick={xoaLoc}>Xóa bộ lọc</button></div>
              : the === 'ch' ? (nhung?.veCuaHang ? nhung.veCuaHang({ dsLoc, tu: tuCh, den }) : null)
              : !hienTai.d ? <div className="sc5-cho">Đang tải số liệu…</div>
                : <div className={hienTai.dang || !hienTai.dung ? 'sc5-mo-dan' : ''}>
                  {the === 'dt' ? <DoanhThu d={hienTai.d} onChon={moHoSo} tk={tk} onKv={chon.length || kv ? null : (k) => { setKv(k); setChon([]); }} />
                    : the === 'hq' ? <HieuQua d={hienTai.d} onChon={moHoSo} />
                      : <SanPhamBc d={hienTai.d} goiCt={goiCt} />}
                </div>}
        </CoBoiCanh>
      </div>

      {hoSo && !nhung && <HoSoCh key={hoSo} ma={hoSo} user={user} tuMac={chHoSo?.bat_dau && (!tu || tu < chHoSo.bat_dau) && chHoSo.bat_dau <= den ? chHoSo.bat_dau : tu || ''} denMac={den} dong={() => setHoSo(null)}
        locCaMan={() => { setChon([hoSo]); setKv(''); setNhom(''); setDot('da'); setHoSo(null); }} />}
      {moChon && <ChonCh ds={dsCh.filter((c) => c.bat_dau)} chon={chon} dong={() => setMoChon(false)} luu={(x) => { setChon(x); if (x.length) { setKv(''); setNhom(''); } setDot('da'); setMoChon(false); }} />}
    </>
  );
}

// Hộp CHỌN CỬA HÀNG: tick từng cửa hàng hoặc cả khu vực
function ChonCh({ ds, chon, dong, luu }) {
  const [x, setX] = useState(new Set(chon));
  const [q, setQ] = useState('');
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  const nhom = useMemo(() => {
    const m = new Map(); const k = q.trim().toLowerCase();
    for (const c of ds) { if (k && !(`${c.ten} ${c.ma}`).toLowerCase().includes(k)) continue; const a = m.get(c.kv || 'Khác') || []; a.push(c); m.set(c.kv || 'Khác', a); }
    return [...m.entries()];
  }, [ds, q]);
  const doi = (ma) => setX((s) => { const t = new Set(s); if (t.has(ma)) t.delete(ma); else t.add(ma); return t; });
  const doiKv = (cs) => setX((s) => { const t = new Set(s); const het = cs.every((c) => t.has(c.ma)); cs.forEach((c) => (het ? t.delete(c.ma) : t.add(c.ma))); return t; });
  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop sc5-chon" role="dialog" aria-label="Chọn cửa hàng" onClick={(e) => e.stopPropagation()}>
        <div className="sc5-chon-dau"><b>Chọn cửa hàng</b><span>{x.size ? `Đã chọn ${x.size} cửa hàng` : 'Chưa chọn cửa hàng nào'}</span>
          <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button></div>
        <div className="sc5-chon-loc">
          <label className="sc5-tim rong"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên hoặc mã cửa hàng" aria-label="Tìm cửa hàng" autoFocus /></label>
          <button className="sc5-nut phu" onClick={() => setX(new Set())}>Bỏ chọn tất cả</button>
        </div>
        <div className="sc5-chon-ds">
          {nhom.map(([k, cs]) => (
            <div key={k} className="sc5-chon-kv">
              <button className={'sc5-chon-o dau' + (cs.every((c) => x.has(c.ma)) ? ' on' : '')} onClick={() => doiKv(cs)}>
                <i className="sc5-tick" /><b>{k}</b><small>{cs.filter((c) => x.has(c.ma)).length} / {cs.length}</small></button>
              {cs.map((c) => (
                <button key={c.ma} className={'sc5-chon-o' + (x.has(c.ma) ? ' on' : '')} onClick={() => doi(c.ma)}>
                  <i className="sc5-tick" /><span>{c.ten}</span>
                  <small>{c.nhom ? tenNhomSale(c.nhom) : 'Chưa phân nhóm'} · {c.bat_dau ? 'triển khai ' + ddmm(c.bat_dau) : 'chưa triển khai'}</small></button>))}
            </div>))}
          {!nhom.length && <div className="sc5-trong">Không tìm thấy cửa hàng.</div>}
        </div>
        <div className="sc5-chon-chan">
          <button className="sc5-nut phu" onClick={dong}>Hủy</button>
          <button className="btn btn-ai" onClick={() => luu([...x])}>{x.size ? `Xem ${x.size} cửa hàng đã chọn` : 'Xem tất cả cửa hàng đã triển khai'}</button>
        </div>
      </div>
    </div>, document.body);
}
