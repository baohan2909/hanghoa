// NEW - 3.242.0: BÁO CÁO DOANH THU & HÀNG HÓA (SQL 392+) — thay thẻ "Sale cửa hàng", nhóm menu "Doanh thu & hàng hóa"
// 3 phần: Tổng quan hệ thống (quyền Tổng) · Hệ thống cửa hàng (Tổng hoặc Khu vực; có chế độ Chiến dịch sale) · Online (Online công ty / Online cửa hàng).
// Khung chung: tiêu đề + phạm vi quyền, thanh phần, bộ lọc thời gian + khu vực dùng chung; mỗi phần là 1 tệp riêng (tải khi mở), nhận props ctx.
// Quyền do máy chủ quyết (fn_bcq_toi) — app chỉ ẩn phần không có quyền, máy chủ vẫn chặn số liệu ngoài phạm vi.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../App.jsx';
import { DateBox } from '../lib/ui.jsx';
import { IcRefresh, IcIn } from '../lib/icons.jsx';
import { useTaiPt, ngayVN, ddmm, isoNgay, congNgay, soNgay, fmt, KY, tinhKy, KV_MAU, PHAM_VI_TEN } from './bcdt/chung.js';
import { DON_VI } from './bcdt/ten.js';
import { CoBoiCanh } from './bcdt/BangXem.jsx';   // 3.266.0: tiêu đề của bản in, tệp xuất từng bảng
import './bcdt/bcdt.css';

const PHAN = [
  ['tq', 'Tổng quan hệ thống', lazy(() => import('./bcdt/tq/PhanTongQuan.jsx'))],
  ['ch', 'Hệ thống cửa hàng', lazy(() => import('./bcdt/ch/PhanCuaHang.jsx'))],
  ['sd', 'Nhân sự cửa hàng', lazy(() => import('./SangDen.jsx'))],   // NEW - 3.275.0 (SQL 488): nhân sự đang làm và doanh thu từng cửa hàng tại mỗi thời điểm, chỉ Quản trị và Điều phối
  ['onl', 'Online', lazy(() => import('./bcdt/onl/PhanOnline.jsx'))],
];
const InBaoCao = lazy(() => import('./bcdt/in/InBaoCao.jsx'));
const LS = 'ns_bcdt';
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };

// props: moPhanTich (khung XEM_BAN) = mở Phân tích khu vực · dau = { phan, cheDo } để mở thẳng một phần (vd tài khoản Sale cửa hàng → phần cửa hàng, chế độ Chiến dịch sale)
//        dangXuat (chỉ khi chạy khung riêng cho tài khoản XEM_BAN)
export default function BaoCaoDTHH({ dau, dangXuat, chuyenCu, moPhanTich }) {
  const { user, baoToast } = useApp();
  const luu = docLs();
  const [phan, setPhan] = useState(dau?.phan || window.__nsBcdtPhan || luu.phan || 'tq');
  useEffect(() => { window.__nsBcdtPhan = ''; }, []);   // mở thẳng một thẻ bằng đường dẫn ?man=sangden, chỉ dùng một lần
  const [ky, setKy] = useState(luu.ky || '7');
  const [tuTuy, setTuTuy] = useState(luu.tu || null);
  const [denTuy, setDenTuy] = useState(luu.den || null);
  const [kv, setKv] = useState(luu.kv || '');
  const [lan, setLan] = useState(0);
  const [anLoc, setAnLoc] = useState(false);
  const [moIn, setMoIn] = useState(false);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ phan, ky, tu: tuTuy, den: denTuy, kv })); } catch { /* bỏ qua */ } }, [phan, ky, tuTuy, denTuy, kv]);

  const qs = useTaiPt(true, 'fn_bcq_toi', { p_token: user.token }, 'q' + lan);
  const tt = useTaiPt(true, 'fn_bcn_tt', { p_token: user.token }, 'tt' + lan);
  const q = qs.d;
  const coPhan = useMemo(() => PHAN.filter(([k]) => (k === 'sd' ? q && ['ADMIN', 'DIEU_PHOI'].includes(user.vai_tro) && (q.kv || []).length > 0 : q?.phan?.[k])), [q, user.vai_tro]);
  // phần đang chọn không có quyền → chuyển sang phần đầu tiên được xem
  useEffect(() => { if (q && coPhan.length && !coPhan.some(([k]) => k === phan)) setPhan(coPhan[0][0]); }, [q, coPhan, phan]);
  const kvDs = q?.kv_ds || [];
  useEffect(() => { if (q && kv && !kvDs.some((k) => k.ma === kv)) setKv(''); }, [q, kv, kvDs]);
  useEffect(() => { setAnLoc(false); }, [phan]);
  // điện thoại: thẻ đang mở luôn nằm trong màn hình (thanh thẻ kéo ngang)
  const thanh = useRef(null), soPhan = coPhan.length;
  useEffect(() => { const e = thanh.current?.querySelector('button.on'), n = thanh.current; if (e && n && n.scrollWidth > n.clientWidth) n.scrollTo({ left: e.offsetLeft - n.offsetLeft - (n.clientWidth - e.offsetWidth) / 2 }); }, [phan, soPhan]);

  const homNay = isoNgay(), homQua = congNgay(homNay, -1);
  const [tu, den] = tinhKy(ky, tuTuy, denTuy, homNay);
  const n = soNgay(tu, den);
  const ctx = { user, q, tu, den, ky, n, kv, kvDs, lan, baoToast, homNay, homQua, cheDoDau: dau?.cheDo, moi: tt.d?.moi, datPhan: setPhan, datKv: setKv, datAnLoc: setAnLoc };
  const Man = PHAN.find(([k]) => k === phan)?.[2];
  const phamVi = q ? (q.tong ? 'Toàn hệ thống' : (q.pham_vi || []).map((p) => PHAM_VI_TEN[p] || p).join(' · ') || 'Chưa được gán quyền xem') : '';
  const coKv = phan === 'onl' && kvDs.length > 0;   // 3.254.0: Hệ thống cửa hàng có bộ lọc khu vực riêng, chọn được nhiều (PhanCuaHang.jsx)

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Báo cáo doanh thu &amp; hàng hóa</h1>
          <div className="sub">{phamVi}{tt.d?.moi ? ` · số liệu bán đến ${ngayVN(tt.d.moi)}` : ''}{tt.d?.cap_nhat ? `, cập nhật ${String(tt.d.cap_nhat).slice(11, 16)}` : ''}{phan !== 'sd' && <em className="bcdt-dv">{DON_VI}</em>}</div>
        </div>
        <div className="dh-cmd-nut">
          {moPhanTich && q && (q.kv || []).length > 0 && <button className="dh-nut-trang" onClick={moPhanTich}>Phân tích khu vực</button>}
          {chuyenCu && <button className="dh-nut-trang" onClick={chuyenCu}>Theo dõi hàng bán (màn cũ)</button>}
          {q && coPhan.length > 0 && phan !== 'sd' && <button className="dh-nut-trang" onClick={() => setMoIn(true)}><IcIn /> In báo cáo</button>}
          <button className="dh-nut-trang" onClick={() => setLan((x) => x + 1)}><IcRefresh /> Làm mới</button>
          {dangXuat && <button className="dh-nut-trang" onClick={dangXuat}>Đăng xuất</button>}
        </div>
      </div>

      <div className="sc5 bcdt">
        {qs.loi && <div className="odn-bao do"><span>{qs.mang ? qs.loi : `Không tải được quyền xem báo cáo: ${qs.loi}`}</span><button type="button" disabled={qs.dang} onClick={() => setLan((x) => x + 1)}>{qs.dang ? 'Đang thử lại…' : 'Thử lại'}</button></div>}
        {q && !coPhan.length && <div className="bcdt-trong">Tài khoản chưa được gán quyền xem báo cáo. Liên hệ Quản trị để được cấp quyền.</div>}

        {coPhan.length > 1 && (
          <div className="sc5-thanh">
            <nav className="sc5-the" aria-label="Phần báo cáo" ref={thanh}>
              {coPhan.map(([k, t]) => <button key={k} className={phan === k ? 'on' : ''} aria-current={phan === k ? 'page' : undefined} onClick={() => setPhan(k)}>{t}</button>)}
            </nav>
          </div>)}

        {q && coPhan.length > 0 && !anLoc && phan !== 'sd' && (
          <section className="sc5-loc" aria-label="Bộ lọc">
            <div className="sc5-loc-hang">
              <div className="sc5-ky" role="group" aria-label="Thời gian">
                {KY.map(([k, t]) => <button key={k} className={ky === k ? 'on' : ''} onClick={() => setKy(k)}>{t}</button>)}
              </div>
              <div className="sc5-ngay-chon">
                <DateBox label="Từ" value={tu} onChange={(v) => { if (!v) return; setTuTuy(v); setDenTuy(den < v ? v : den); setKy('tuy'); }} />
                <DateBox label="Đến" value={den} onChange={(v) => { if (!v) return; setDenTuy(v); setTuTuy(tu > v ? v : tu); setKy('tuy'); }} />
              </div>
              <span className="bcdt-pham">{ddmm(tu)}{tu !== den ? ` – ${ddmm(den)}` : ''} · {fmt(n)} ngày</span>
            </div>
            {coKv && (
              <div className="sc5-loc-hang bcdt-kv" role="group" aria-label="Khu vực">
                {kvDs.length > 1 && <button className={!kv ? 'on' : ''} onClick={() => setKv('')}>Tất cả khu vực<em>{fmt(kvDs.reduce((s, k) => s + Number(k.so_ch || 0), 0))}</em></button>}
                {kvDs.map((k) => (
                  <button key={k.ma} className={kv === k.ma || kvDs.length === 1 ? 'on' : ''} onClick={() => setKv(k.ma)}>
                    <i style={{ background: KV_MAU[k.ma] }} />{k.ten}<em>{fmt(k.so_ch)}</em>
                  </button>))}
              </div>)}
          </section>)}

        <Suspense fallback={<div className="bcdt-dang">Đang mở…</div>}>
          {q && Man && coPhan.some(([k]) => k === phan) && (
            <CoBoiCanh phan={PHAN.find(([k]) => k === phan)[1]} ky={tu === den ? `Ngày ${ngayVN(den)}` : `${ngayVN(tu)} đến ${ngayVN(den)} (${fmt(n)} ngày)`} kyNgan={tu === den ? den.split('-').reverse().join('-') : `${ddmm(tu).replace('/', '-')} den ${den.split('-').reverse().join('-')}`}
              donVi={DON_VI} nguoi={user.ten || user.ma_dang_nhap || ''}>
              <Man ctx={ctx} />
            </CoBoiCanh>)}
          {!q && !qs.loi && <div className="bcdt-dang">Đang kiểm tra quyền xem…</div>}
          {moIn && <InBaoCao ctx={ctx} phan={phan} dong={() => setMoIn(false)} />}
        </Suspense>
      </div>
    </>
  );
}
