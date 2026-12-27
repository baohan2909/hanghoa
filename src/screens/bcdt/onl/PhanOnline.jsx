// NEW - 3.242.x: BÁO CÁO DOANH THU & HÀNG HÓA — PHẦN 3 ONLINE (SQL 396)
//   Thẻ con theo quyền: Online công ty (q.onl_cty) · Online cửa hàng (q.onl_ch) · Online tổng (có cả 2 quyền).
//   RPC: fn_bc_onl (thẻ số, theo ngày, bảng nguồn / khu vực, sản phẩm, điểm bán thiếu tài khoản — đọc bcn_ngay / bcn_sp)
//        fn_bc_onl_them (huỷ / hoàn, vận chuyển, LIVE / Video / Trưng bày, nhân viên chốt đơn — bảng gom bc_onl_ngay; con > 0 → gọi lại).
//   Bộ lọc khu vực của khung (ctx.kv) CHỈ áp vào Online cửa hàng (khu vực theo cửa hàng gắn với tài khoản); Online công ty không theo khu vực.
//   Gán tài khoản TikTok (chỉ Admin): mở GanTaiKhoan (luồng riêng). xong() có thể gọi nhiều lần (mỗi lần lưu) → chỉ tải lại số, không đóng hộp.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { fmt, n0, ddmm, goiPt, KV_MAU, KV_TEN, KV_THU_TU, KENH_TEN, KENH_MAU } from '../chung.js';
import '../../pthcm/pthcm.css';
import './onl.css';
import { TEN, ngh, moiNgay } from '../ten.js';
import { MOC_ONL, NGUON_MAU, NHOM_THU_TU, SO0, cong, conSo, gomHuy } from './chung.js';
import { Khoi, Seg } from './ui.jsx';
import TheSo from './TheSo.jsx';
import BieuDoNgay from './BieuDoNgay.jsx';
import BangCay from './BangCay.jsx';
import NoiDung from './NoiDung.jsx';
import SanPham from './SanPham.jsx';
import { HuyNguon, VanChuyen, NhanVien } from './VanHanh.jsx';
import { XepHangTk, CuaHangThieu } from './CuaHangOnl.jsx';
const HoSoCuaHang = lazy(() => import('../hoso/HoSoCuaHang.jsx'));   // NEW - 3.242.1: quyền Online cửa hàng xem đủ hồ sơ cửa hàng

const GanTaiKhoan = lazy(() => import('../gtk/GanTaiKhoan.jsx'));
const LS = 'ns_bconl';
const DON_VI = { shopee: 'shop', lazada: 'shop', tt_shop_phu: 'shop', social: 'kênh', website: 'kênh', khac: 'kênh' };
const NHOM_TEN = { 'Sàn': 'Sàn (TikTok, Shopee, Lazada)', Web: 'Website', 'Mạng xã hội': 'Mạng xã hội (Fanpage, Zalo, tổng đài)', 'Khác': 'Kênh khác' };

// gọi RPC theo khoá; giữ số cũ khi đang tải lại; khoaD = khoá của số đang giữ
function useRpc(fn, args, khoa) {
  const [s, setS] = useState({ d: null, loi: '', dang: false, khoaD: null });
  const lanRef = useRef(0);
  useEffect(() => {
    const lan = ++lanRef.current;
    setS((x) => ({ ...x, dang: true, loi: '' }));
    goiPt(fn, args).then((d) => { if (lan === lanRef.current) setS({ d, loi: '', dang: false, khoaD: khoa }); })
      .catch((e) => { if (lan === lanRef.current) setS((x) => ({ ...x, loi: e.message, dang: false })); });
  }, [fn, khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}

// ---------- dựng cây cho bảng chính ----------
const tenLa = (r) => ({ id: r.n + '|' + r.ct + '|' + r.ch, ten: r.ten, phu: String(r.n).startsWith('tt_') && r.ct && r.ten !== '@' + r.ct ? '@' + r.ct : '', so: cong(SO0(), r), tk: n0(r.don) > 0 ? 1 : 0 });
const congNut = (ds) => ds.reduce((a, x) => cong(a, x.so), SO0());
const congHuy = (ds) => {
  const o = { c: { dat: 0, huy: 0, hoan: 0 }, t: { dat: 0, huy: 0, hoan: 0 } }; let co = false;
  ds.forEach((h) => { if (!h) return; co = true; ['c', 't'].forEach((k) => ['dat', 'huy', 'hoan'].forEach((f) => { o[k][f] += h[k][f]; })); });
  return co ? o : null;
};
const demTk = (ds) => ds.reduce((s, x) => s + n0(x.tk), 0);

function cayCty(bang, nguon, huyN, idTien = '') {
  const tt = new Map((nguon || []).map((g) => [g.n, g]));
  const theoN = new Map();
  bang.forEach((r) => { if (!theoN.has(r.n)) theoN.set(r.n, []); theoN.get(r.n).push(tenLa(r)); });
  return [...theoN.entries()].map(([n, la]) => {
    const g = tt.get(n) || { ten: n, nhom: 'Khác', stt: 99 };
    return { id: idTien + 'n:' + n, n, nhom: g.nhom || 'Khác', stt: g.stt, ten: g.ten, mau: NGUON_MAU[n] || '#A9B4BF', so: congNut(la), huy: huyN[n] || null, tk: demTk(la),
      phu: la.length > 1 ? `${fmt(la.filter((x) => x.tk).length)} ${DON_VI[n] || 'tài khoản'} có đơn` : '', con: la.length > 1 ? la : [] };
  });
}

function dungCay(d, h, phan) {
  const bang = (d.bang || []).filter(conSo);
  if (phan === 'cty') {
    const huyN = gomHuy(h?.huy, (k, n) => n);
    const nutN = cayCty(bang, d.nguon, huyN);
    const nhom = NHOM_THU_TU.concat([...new Set(nutN.map((x) => x.nhom))].filter((x) => !NHOM_THU_TU.includes(x)));
    const cay = nhom.map((g) => {
      const con = nutN.filter((x) => x.nhom === g); if (!con.length) return null;
      if (con.length === 1) return { ...con[0], id: 'g:' + g, ten: NHOM_TEN[g] || g };   // nhóm chỉ 1 nguồn → bỏ cấp nguồn
      return { id: 'g:' + g, ten: NHOM_TEN[g] || g, so: congNut(con), huy: congHuy(con.map((x) => x.huy)), tk: demTk(con), con, phu: `${fmt(con.length)} nguồn` };
    }).filter(Boolean);
    return { cay, tong: { so: congNut(cay), huy: congHuy(cay.map((x) => x.huy)), tk: demTk(cay) }, tenCot: 'Nhóm / nguồn / shop, tài khoản' };
  }
  const huyKv = gomHuy(h?.huy, (k, n, kv) => (k === 'ONL_CH' ? (kv || '?') : null));
  const cayKv = (rows, idTien = '', laCuaHang = false) => {
    const theoKv = new Map();
    rows.forEach((r) => { const kv = r.kv || '?'; if (!theoKv.has(kv)) theoKv.set(kv, new Map()); const m = theoKv.get(kv); const ch = r.ch || '?'; if (!m.has(ch)) m.set(ch, []); m.get(ch).push(r); });
    return [...theoKv.entries()].sort((a, b) => KV_THU_TU.indexOf(a[0]) - KV_THU_TU.indexOf(b[0])).map(([kv, m]) => {
      const chs = [...m.entries()].map(([ch, rs]) => {
        const la = rs.map(tenLa);
        const mot = la.length === 1;
        return { id: idTien + 'c:' + ch, ten: rs[0].ten_ch || ch, phu: mot && !laCuaHang ? `${la[0].ten}${la[0].phu ? ' · ' + la[0].phu : ''}` : `${ch} · ${fmt(la.length)} tài khoản`,
          so: congNut(la), tk: demTk(la), con: mot || laCuaHang ? [] : la };
      });
      return { id: idTien + 'kv:' + kv, ten: KV_TEN[kv] || 'Chưa rõ khu vực', mau: KV_MAU[kv] || '#A9B4BF', so: congNut(chs), huy: huyKv[kv] || null, tk: demTk(chs),
        phu: `${fmt(chs.filter((x) => x.so.don > 0).length)} cửa hàng có đơn`, con: chs };
    });
  };
  if (phan === 'ch') {
    const cay = cayKv(bang);
    return { cay, tong: { so: congNut(cay), huy: congHuy(cay.map((x) => x.huy)), tk: demTk(cay) }, tenCot: 'Khu vực / cửa hàng / tài khoản' };
  }
  // tong: kênh → (công ty: nguồn → shop / tài khoản · cửa hàng: khu vực → cửa hàng)
  const huyN = gomHuy(h?.huy, (k, n) => (k === 'ONL_CTY' ? n : null));
  const cty = cayCty(bang.filter((r) => r.k === 'ONL_CTY'), d.nguon, huyN, 'cty:').sort((a, b) => a.stt - b.stt);
  const ch = cayKv(bang.filter((r) => r.k === 'ONL_CH'), 'ch:', true);
  const cay = [['ONL_CTY', cty, 'nguồn'], ['ONL_CH', ch, 'khu vực']].filter(([, c]) => c.length).map(([k, con, chu]) => ({
    id: 'k:' + k, ten: KENH_TEN[k], mau: KENH_MAU[k], so: congNut(con), huy: congHuy(con.map((x) => x.huy)), tk: demTk(con), con, phu: `${fmt(con.length)} ${chu}`,
  }));
  return { cay, tong: { so: congNut(cay), huy: congHuy(cay.map((x) => x.huy)), tk: demTk(cay) }, tenCot: 'Kênh / nguồn, khu vực / chi tiết' };
}

export default function PhanOnline({ ctx }) {
  const { q, user, tu, den, n, kv, lan } = ctx;
  const theCon = useMemo(() => {
    const a = [];
    if (q?.onl_cty && q?.onl_ch) a.push(['tong', 'Online tổng']);
    if (q?.onl_cty) a.push(['cty', 'Online công ty']);
    if (q?.onl_ch) a.push(['ch', 'Online cửa hàng']);
    return a;
  }, [q]);
  const [phan, setPhan] = useState(() => { try { return localStorage.getItem(LS) || ''; } catch { return ''; } });
  const p = theCon.some(([k]) => k === phan) ? phan : theCon[0]?.[0];
  useEffect(() => { try { if (p) localStorage.setItem(LS, p); } catch { /* bỏ qua */ } }, [p]);
  const [gtk, setGtk] = useState(false);
  const [hs, setHs] = useState(null);
  const [lanRieng, setLanRieng] = useState(0);
  const pkv = p === 'ch' ? (kv || '') : '';
  const args = { p_token: user.token, p_tu: tu, p_den: den, p_phan: p, p_kv: pkv };
  const khoaSo = [p, tu, den, pkv].join('|');          // cùng phạm vi số → giữ số cũ khi tải lại (Làm mới, sau khi gán tài khoản)
  const khoa = khoaSo + '|' + lan + '|' + lanRieng;
  const a = useRpc('fn_bc_onl', args, khoa);
  const [lanThem, setLanThem] = useState(0);
  useEffect(() => { setLanThem(0); }, [khoa]);
  const b = useRpc('fn_bc_onl_them', args, khoa + '|' + lanThem);
  // máy chủ còn ngày chưa kịp gom (huỷ / hoàn, vận chuyển…) → gọi lại sau ít giây, tối đa 15 lần
  useEffect(() => {
    if (!b.dang && b.d && n0(b.d.con) > 0 && b.khoaD === khoa + '|' + lanThem && lanThem < 15) {
      const t = setTimeout(() => setLanThem((x) => x + 1), 1500);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [b, khoa, lanThem]);

  if (!p) return <div className="bcdt-trong">Tài khoản chưa được gán quyền xem Online công ty hoặc Online cửa hàng.</div>;
  const cung = (k) => String(k || '').startsWith(khoaSo + '|');
  const d = a.d && cung(a.khoaD) ? a.d : null;
  const h = b.d && cung(b.khoaD) ? b.d : null;
  const tenTab = theCon.find(([k]) => k === p)?.[1];

  return (
    <div className="bconl">
      <div className="bconl-dau">
        <div className="bconl-dau-hang">
          {theCon.length > 1 ? <Seg ds={theCon} v={p} doi={(k) => { setPhan(k); setGtk(false); }} nhan="Nhóm online" /> : <b className="bconl-dau-ten">{tenTab}</b>}
          {p === 'ch' && ctx.q?.admin && <button type="button" className="bconl-nut" onClick={() => setGtk(true)}>Gán tài khoản</button>}
        </div>
        <DauTin d={d} ctx={ctx} p={p} h={h} dang={a.dang || b.dang} />
      </div>

      {gtk && p === 'ch' && (
        <Suspense fallback={<div className="bconl-trong">Đang mở…</div>}>
          <GanTaiKhoan ctx={ctx} dong={() => setGtk(false)} xong={() => setLanRieng((x) => x + 1)} />
        </Suspense>)}

      {a.loi && <div className="odn-bao do">Không tải được số liệu online: {a.loi} <button type="button" className="bconl-nut-phu" onClick={() => setLanRieng((x) => x + 1)}>Thử lại</button></div>}
      {!d && !a.loi && <div className="bconl-trong">Đang tải số liệu {tenTab?.toLowerCase()}…</div>}
      {d && <NoiDungPhan d={d} h={h} hLoi={b.loi} n={n} p={p} ctx={ctx} hs={hs} setHs={setHs} args={args} khoa={khoa} />}
    </div>
  );
}

function DauTin({ d, ctx, p, h, dang }) {
  const { tu, den, n, kv } = ctx;
  const tu0 = d?.tu0, den0 = d?.den0;
  return (
    <div className="bconl-dau-tin">
      <span>Kỳ <b>{ddmm(tu)}{tu !== den ? ' – ' + ddmm(den) : ''}</b> ({fmt(n)} ngày){tu0 ? <> so với kỳ trước <b>{ddmm(tu0)}{tu0 !== den0 ? ' – ' + ddmm(den0) : ''}</b></> : ''}</span>
      {p === 'ch'
        ? <span>{kv ? <>Khu vực <b>{KV_TEN[kv] || kv}</b> · </> : ''}khu vực theo cửa hàng gắn với tài khoản, không theo tỉnh của khách</span>
        : <span className="bconl-dau-luu">{p === 'tong' ? 'Online tổng' : 'Online công ty'} không chia theo khu vực{kv ? ` — đang chọn ${KV_TEN[kv] || kv} nhưng phần này vẫn hiện toàn bộ` : ''}; bộ lọc khu vực chỉ áp vào Online cửa hàng</span>}
      {tu < MOC_ONL && <span className="bconl-dau-luu">Số online chỉ đầy đủ từ 01/10/2026 — các ngày trước mốc này chưa đủ số.</span>}
      {tu >= MOC_ONL && tu0 && tu0 < MOC_ONL && <span className="bconl-dau-luu">Kỳ trước có ngày trước 01/10/2026 (số online chưa đầy đủ) nên % so kỳ trước chỉ để tham khảo.</span>}
      {h && n0(h.con) > 0 && <span className="bconl-dau-cho">Đang cập nhật huỷ / hoàn, vận chuyển cho {fmt(h.con)} ngày…</span>}
      {dang && <span className="bconl-dau-cho">Đang tải…</span>}
    </div>);
}

function NoiDungPhan({ d, h, hLoi, n, p, ctx, hs, setHs, args, khoa }) {   // FIX - 3.254.0: hs, setHs, ctx chưa được truyền xuống nên thẻ Online cửa hàng bị lỗi
  const { cay, tong, tenCot } = useMemo(() => dungCay(d, h, p), [d, h, p]);
  const tk = useMemo(() => {
    if (p !== 'ch') return null;
    const rows = (d.bang || []).filter((r) => r.k === 'ONL_CH' && n0(r.don) > 0);
    return { tk: new Set(rows.map((r) => r.ct)).size, ch: new Set(rows.map((r) => r.ch)).size, so_ch: d.thieu?.so_ch || 0 };
  }, [d, p]);
  const dtNguon = useMemo(() => (d.bang || []).filter((r) => r.n === 'website' || r.n === 'social').reduce((s, r) => s + n0(r.dt), 0), [d]);
  const coCty = p !== 'ch';
  return (
    <>
      <TheSo d={d} h={h} n={n} phan={p} tk={tk} />
      {hLoi && <div className="odn-bao do">Không tải được huỷ / hoàn, LIVE / Video, vận chuyển: {hLoi}</div>}
      <Khoi ten="Diễn biến theo ngày" phu={p === 'cty' ? 'Cột chồng theo nguồn bán' : p === 'ch' ? 'Cột chồng theo khu vực' : 'Cột chồng Online công ty / Online cửa hàng'}>
        <BieuDoNgay d={d} n={n} phan={p} />
      </Khoi>
      <Khoi ten={p === 'cty' ? 'Doanh thu theo nhóm kênh, nguồn và shop' : p === 'ch' ? 'Doanh thu theo khu vực, cửa hàng và tài khoản' : 'Doanh thu theo kênh online'}
        phu={p === 'cty' ? 'Sàn / Website / Mạng xã hội → nguồn → shop hoặc tài khoản. Huỷ · hoàn tính theo nguồn.' : p === 'ch' ? 'TikTok đã gắn mã cửa hàng. Đơn TikTok của cửa hàng không nằm trong số bán tại cửa hàng nên cộng không trùng. Huỷ · hoàn tính theo khu vực.' : 'Online công ty → nguồn → shop / tài khoản · Online cửa hàng → khu vực → cửa hàng.'}>
        {cay.length ? <BangCay key={p + '|' + (d.kv || '')} cay={cay} tong={tong} n={n} tenCot={tenCot} cotThem={['huy', 'tk']} tenTk={p === 'cty' ? 'Shop, tài khoản' : 'Tài khoản'} moDau={p === 'ch' && cay.length > 1 ? 0 : 1} />
          : <div className="bconl-trong">Không có đơn online trong kỳ.</div>}
      </Khoi>
      {p === 'ch' && (
        <Khoi ten="Xếp hạng tài khoản TikTok cửa hàng" phu="Số ngày có đơn: số ngày tài khoản phát sinh đơn trong kỳ. LIVE / Video: tỷ trọng doanh thu theo nội dung bán.">
          <XepHangTk d={d} h={h} n={n} moHoSo={setHs} />
          {hs && <Suspense fallback={null}><HoSoCuaHang ma={hs} ctx={ctx} dong={() => setHs(null)} /></Suspense>}
        </Khoi>)}
      <Khoi ten="TikTok theo nội dung bán" phu="LIVE · Video · Trưng bày · Khác — doanh thu và tỷ trọng">
        <NoiDung h={h} d={d} n={n} phan={p} />
      </Khoi>
      <Khoi ten="Sản phẩm bán chạy" phu="Theo mã mẫu, xếp theo doanh thu. Tỷ trọng sale: phần doanh thu bán giá sale.">
        <SanPham key={p} args={args} khoa={khoa} n={n} tenTk={p === 'ch' ? 'Tài khoản bán' : 'Shop, tài khoản bán'} />
      </Khoi>
      {coCty && (
        <Khoi ten="Vận chuyển và hoàn" phu="Tính trên mọi đơn đặt (gồm cả đơn huỷ). Hoàn của các ngày gần đây còn tăng vì khách trả hàng sau vài ngày.">
          <div className="bconl-hai">
            <div><h3 className="bconl-tieu">Huỷ và hoàn theo nguồn</h3><HuyNguon h={h} n={n} phan={p} /></div>
            <div><h3 className="bconl-tieu">Theo đơn vị vận chuyển</h3><VanChuyen h={h} n={n} /></div>
          </div>
        </Khoi>)}
      {coCty && (
        <Khoi ten="Nhân viên chốt đơn" phu="Đơn Website và Mạng xã hội (Fanpage, Zalo, tổng đài) trên Nhanh.vn">
          <NhanVien h={h} n={n} dtNguon={dtNguon} />
        </Khoi>)}
      {p === 'ch' && (
        <Khoi ten="Điểm bán chưa có tài khoản hoặc không phát sinh đơn" phu={`Trong ${fmt(d.thieu?.so_ch || 0)} điểm bán (CH, DB) đang hoạt động${d.kv ? ' của khu vực đang chọn' : ''}`}>
          <CuaHangThieu d={d} n={n} />
        </Khoi>)}
      <p className="bconl-ghi cuoi">
        Doanh thu = thành tiền Mũ bảo hiểm + Nón vải (phụ kiện tính riêng, túi / bao bì không tính). Số đơn = đơn có ít nhất 1 Mũ bảo hiểm / Nón vải, đã loại đơn huỷ / hoàn.
        {' '}Đơn TikTok mà Nhanh.vn chép lại từ shop chính không tính lần thứ hai. Số liệu bán đến {d.moi ? ddmm(d.moi) : '—'}{h?.luc ? `; huỷ / hoàn cập nhật lúc ${String(h.luc).slice(11, 16)}` : ''}.
        {' '}{moiNgay(TEN.dt, n === 1)}: {ngh(n0(tong.so.dt) / n)}.
      </p>
    </>);
}
