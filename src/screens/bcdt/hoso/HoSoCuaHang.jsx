// ============================================================================
// NEW - 3.242.x: HỒ SƠ CỬA HÀNG DÙNG CHUNG (SQL 395b · fn_bc_hs) — gộp 3 bản cũ (salech/HoSoCh, hồ sơ trong XemBan, khung chi tiết Bản đồ)
//   Bấm tên cửa hàng ở bất kỳ đâu trong Báo cáo doanh thu & hàng hóa → mở trang trượt này (toàn màn trên iPhone, rộng ~920px trên máy tính).
//   Đóng: nút Đóng · phím Esc · bấm nền tối.
//   Nội dung: đầu hồ sơ (tên, mã, khu vực mới + màu, nhóm, ngày bắt đầu bán, đang hoạt động / đã đóng) · thẻ số kỳ (TB/ngày, % so kỳ trước)
//     + xếp hạng trong khu vực · doanh thu theo ngày (biểu đồ + bảng) · hàng bán và tồn · sự cố · điểm sức khỏe · địa chỉ + bản đồ · TikTok của cửa hàng.
//   Quyền: máy chủ quyết. Cửa hàng ngoài khu vực được xem → máy chủ từ chối; người chỉ có quyền Online cửa hàng → hồ sơ rút gọn (TikTok + địa chỉ).
// Hợp đồng: export default function HoSoCuaHang({ ma, ctx, dong, cheDo }) — ctx như BaoCaoDTHH.jsx (dùng user.token, q, tu, den, lan, homNay).
//   cheDo = 'sale' (mở từ chế độ Chiến dịch sale) → khối Chiến dịch sale lên đầu hồ sơ; khối chỉ hiện khi cửa hàng thuộc chiến dịch đang chạy.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DateBox } from '../../../lib/ui.jsx';
import { useTaiPt, fmt, ngayVN, ddmm, isoNgay, soNgay, tinhKy, KV_MAU, KV_TEN } from '../chung.js';
import { NHOM_CH } from '../../pthcm/chung.js';
import { TEN, DON_VI } from '../ten.js';
import { gopNgay, gopKy0 } from './tienIch.js';
import { Seg } from './ThanhPhan.jsx';
import TheSoHs from './TheSoHs.jsx';
import TheoNgay from './TheoNgay.jsx';
import HangTon from './HangTon.jsx';
import { SuCo, SucKhoe } from './SuCoSk.jsx';
import DiaChi from './DiaChi.jsx';
import TikTokCh from './TikTokCh.jsx';
import ChienDich from './ChienDich.jsx';
import { CoBoiCanh } from '../BangXem.jsx';
import './hoso.css';

const KY_HS = [['ctx', 'Kỳ đang xem'], ['7', '7 ngày'], ['30', '30 ngày'], ['tn', 'Tháng này'], ['tt', 'Tháng trước']];
const MUC_NAV = [['bchs-cd', 'Chiến dịch sale'], ['bchs-so', 'Số liệu kỳ'], ['bchs-ngay', 'Theo ngày'], ['bchs-hang', 'Hàng và tồn'], ['bchs-suco', 'Sự cố'], ['bchs-sk', 'Sức khỏe'], ['bchs-diachi', 'Địa chỉ'], ['bchs-tt', TEN.ONL_CH]];

export default function HoSoCuaHang({ ma, ctx, dong, cheDo }) {
  const c = ctx || {};
  const tok = c.user?.token;
  const homNay = c.homNay || isoNgay();
  const [ky, setKy] = useState('ctx');
  const [tuTuy, setTuTuy] = useState(null);
  const [denTuy, setDenTuy] = useState(null);
  const [lan, setLan] = useState(0);
  const thanRef = useRef(null);
  const [tu, den] = ky === 'ctx' && c.tu && c.den ? [c.tu, c.den] : tinhKy(ky === 'ctx' ? '7' : ky, tuTuy, denTuy, homNay);
  const s = useTaiPt(!!ma && !!tok, 'fn_bc_hs', { p_token: tok, p_ma_ch: ma, p_tu: tu, p_den: den }, [ma, tu, den, lan, c.lan].join('|'));
  const d = s.d && s.d.ch?.ma === ma ? s.d : null;

  // Esc để đóng · khoá cuộn trang nền khi hồ sơ đang mở
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') { e.stopPropagation(); dong?.(); } };
    window.addEventListener('keydown', h);
    const cu = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = cu; };
  }, [dong]);
  useEffect(() => { thanRef.current?.scrollTo({ top: 0 }); }, [ma]);

  const { ds, T } = useMemo(() => gopNgay(d), [d]);
  const P = useMemo(() => gopKy0(d), [d]);
  const ch = d?.ch || {};
  const n = d?.n || 1;
  const hc = !!d?.han_che;
  const q = c.q || {};
  const xemTt = hc || !!q.onl_ch || (q.ch || []).includes(ma) || !c.q;
  const coTt = xemTt && (T.tt.dt > 0 || (d?.tt_gan || []).length > 0 || (d?.tt || []).length > 0);
  const cdTruoc = cheDo === 'sale';
  const thuTu = cdTruoc ? MUC_NAV : [MUC_NAV[1], MUC_NAV[0], ...MUC_NAV.slice(2)];   // khối chiến dịch: đầu (chế độ sale) hoặc sau thẻ số
  const nav = thuTu.filter(([k]) => (hc ? ['bchs-diachi', 'bchs-tt'].includes(k) : (k !== 'bchs-tt' || xemTt) && (k !== 'bchs-cd' || !!d?.cd)));
  const toi = (id) => {
    const el = document.getElementById(id), than = thanRef.current;
    if (el && than) than.scrollTo({ top: el.offsetTop - 10, behavior: 'smooth' });
  };
  const datTu = (v) => { if (!v) return; setTuTuy(v); setDenTuy(den < v ? v : den); setKy('tuy'); };
  const datDen = (v) => { if (!v) return; setDenTuy(v); setTuTuy(tu > v ? v : tu); setKy('tuy'); };
  const tenKv = KV_TEN[ch.kv] || ch.kv_ten || '';

  return createPortal(
    <CoBoiCanh phan="Hồ sơ cửa hàng" pham={[ch.ten, ma, KV_TEN[ch.kv]].filter(Boolean).join(', ')} loc="" ky={tu === den ? `Ngày ${ngayVN(den)}` : `${ngayVN(tu)} đến ${ngayVN(den)} (${fmt(n)} ngày)`} kyNgan={`${ch.ten || ma} ${ddmm(tu).replace('/', '-')} den ${ddmm(den).replace('/', '-')}`} donVi={DON_VI}>
    <div className="bchs-nen" onMouseDown={(e) => { if (e.target === e.currentTarget) dong?.(); }}>
      <div className="bchs-hop" role="dialog" aria-modal="true" aria-label={'Hồ sơ cửa hàng ' + (ch.ten || ma)}>
        <header className="bchs-dau">
          <div className="bchs-dau-hang">
            <div className="bchs-dau-ten">
              <small>Hồ sơ cửa hàng</small>
              <h2>{ch.ten || ma}</h2>
            </div>
            <div className="bchs-dau-nut">
              <button className="bchs-nut-phu" onClick={() => setLan((x) => x + 1)} disabled={s.dang}>{s.dang ? 'Đang tải…' : 'Làm mới'}</button>
              <button className="bchs-nut dong" onClick={() => dong?.()} aria-label="Đóng hồ sơ">Đóng</button>
            </div>
          </div>
          <div className="bchs-the-tt">
            <span className="ma">{ma}</span>
            {ch.kv && <span className="kv" style={{ '--kv': KV_MAU[ch.kv] || '#8C9BAB' }}><i />{tenKv}</span>}
            {d && <span>{ch.nhom ? NHOM_CH[ch.nhom] || ch.nhom : 'Chưa phân nhóm'}</span>}
            {d && ch.ngay_dau && <span title="Ngày đầu tiên có số bán (số liệu tổng hợp có từ 22/04/2026)">{ch.ngay_dau <= '2026-04-22' ? 'Bán từ trước 22/04/2026' : `Bắt đầu bán ${ngayVN(ch.ngay_dau)}`}</span>}
            {d && ch.bat_dau && <span>Triển khai sale {ngayVN(ch.bat_dau)}</span>}
            {d && <span className={ch.hd ? 'xanh' : 'do'}>{ch.hd ? 'Đang hoạt động' : 'Đã đóng'}</span>}
            {d && ch.cum && <span>Cụm {ch.cum}</span>}
          </div>
          {d && nav.length > 2 && (
            <nav className="bchs-nav" aria-label="Các mục của hồ sơ">
              {nav.map(([k, t]) => <button key={k} onClick={() => toi(k)}>{t}</button>)}
            </nav>)}
        </header>

        <div className="bchs-than" ref={thanRef}>
          <section className="bchs-ky" aria-label="Thời gian">
            <Seg nho ds={KY_HS} chon={ky} dat={(k) => setKy(k)} />
            <div className="bchs-ky-ngay">
              <DateBox label="Từ" value={tu} onChange={datTu} />
              <DateBox label="Đến" value={den} onChange={datDen} />
            </div>
            <span className="bchs-ky-chu">{ddmm(tu)}{tu !== den ? ` – ${ddmm(den)}` : ''} · {fmt(d?.n || soNgay(tu, den))} ngày{d ? ` · so với ${ddmm(d.tu0)}${d.tu0 !== d.den0 ? ` – ${ddmm(d.den0)}` : ''}` : ''}<em className="bcdt-dv">{DON_VI}</em></span>
          </section>

          {s.loi && <div className="bchs-bao do">{/không được xem/i.test(s.loi) ? 'Tài khoản không được xem cửa hàng này.' : 'Không tải được hồ sơ: ' + s.loi}
            {!/không được xem/i.test(s.loi) && <button className="bchs-nut-chu" onClick={() => setLan((x) => x + 1)}>Thử lại</button>}</div>}
          {!d && !s.loi && <div className="bchs-dang">Đang tải hồ sơ cửa hàng…</div>}

          {d && hc && (<>
            <div className="bchs-bao">Tài khoản đang xem theo quyền Online cửa hàng — hồ sơ chỉ hiện phần Online cửa hàng và địa chỉ. Số bán tại cửa hàng thuộc quyền khu vực {tenKv}.</div>
            <TikTokCh d={d} n={n} />
            <DiaChi ch={ch} />
          </>)}

          {d && !hc && (<>
            {cdTruoc && d.cd && <ChienDich cd={d.cd} />}
            <section id="bchs-so" className="bchs-muc trong-suot">
              <TheSoHs d={d} T={T} P={P} n={n} />
            </section>
            {!cdTruoc && d.cd && <ChienDich cd={d.cd} />}
            <TheoNgay ds={ds} T={T} n={n} coTt={coTt} />
            <HangTon d={d} n={n} />
            <div className="bchs-hai">
              <SuCo sc={d.su_co} />
              <SucKhoe sk={d.sk} />
            </div>
            <DiaChi ch={ch} rong />
            {xemTt && <TikTokCh d={d} n={n} />}
          </>)}
        </div>
      </div>
    </div>
    </CoBoiCanh>, document.body);
}
