// NEW - 3.242.x: BÁO CÁO DOANH THU & HÀNG HÓA — PHẦN 1 "TỔNG QUAN HỆ THỐNG" (chỉ quyền Tổng · SQL 394: fn_bc_tq, fn_bc_tq_hh)
//   Trả lời 3 câu: toàn hệ thống tăng hay giảm · tăng giảm ở kênh nào, khu vực nào · hàng hóa nào đang kéo số.
//   Thứ tự (đề xuất anh duyệt 24/12): ô So sánh với → 6 thẻ số → Cơ cấu theo kênh → So sánh 5 khu vực → Diễn biến theo ngày
//   → Hàng hóa toàn hệ thống → Việc cần xử lý. (Báo cáo in A4 do phần In đảm nhận — nút "In báo cáo" ở khung.)
//   3.276.0: chia hai thẻ Doanh thu / Hàng hóa cùng tên, cùng kiểu với Hệ thống cửa hàng; bộ lọc hàng hóa (có nhóm cấp 3) nằm ngay đầu thẻ Hàng hóa. Thứ tự các khối trong từng thẻ giữ nguyên.
//   Props: ctx (xem BaoCaoDTHH.jsx). Mọi số tính từ bcn_ngay / bcn_sp — dòng ng='*' cho doanh thu / đơn / SL.
import { useEffect, useRef, useState } from 'react';
import { useTaiPt, fmt, ddmm, n0 } from '../chung.js';
import { SS, tenSs } from './chung.js';
import { Seg } from './ui.jsx';
import TheSo from './TheSo.jsx';
import BangKenh from './BangKenh.jsx';
import BangKv from './BangKv.jsx';
import BieuDoNgay from './BieuDoNgay.jsx';
import HangHoa from './HangHoa.jsx';
import ViecXuLy, { demViec, lechSo, dcChu } from './ViecXuLy.jsx';
import './tq.css';

const LS = 'ns_bctq';
const ONL_DU = '2026-10-01';   // số online (Online công ty, Online cửa hàng) chỉ đủ từ ngày này (luồng Dữ liệu)
const THE = [['dt', 'Doanh thu'], ['hh', 'Hàng hóa']];
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };

export default function PhanTongQuan({ ctx }) {
  const luu = docLs();
  const [ss, setSs] = useState(SS.some(([k]) => k === luu.ss) ? luu.ss : 't11');
  const [the, setThe] = useState(THE.some(([k]) => k === luu.the) ? luu.the : 'dt'), [daMo, setDaMo] = useState(the === 'hh');   // thẻ Hàng hóa chỉ tải khi mở lần đầu, chuyển qua lại không tải lại
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ ss, the })); } catch { /* bỏ qua */ } if (the === 'hh') setDaMo(true); }, [ss, the]);
  const k = [ctx.tu, ctx.den, ss, ctx.lan].join('|');
  const s = useTaiPt(true, 'fn_bc_tq', { p_token: ctx.user.token, p_tu: ctx.tu, p_den: ctx.den, p_ss: ss }, k);
  const d = s.d;
  const ky = d?.ky;
  const lech = d ? lechSo(d.kiem) : [];
  const dem = d ? demViec(d) : null;
  const onlThieu = !!ky && (ky.tu < ONL_DU || (n0(ky.ss_nd) > 0 && ky.ss_tu < ONL_DU));
  const canToi = useRef('');
  const toi = (id) => { canToi.current = id; if (the !== 'dt') setThe('dt'); else cuon(); };
  const cuon = () => { const id = canToi.current; canToi.current = ''; if (id) try { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { /* bỏ qua */ } };
  useEffect(() => { cuon(); }, [the]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="bctq">
      <section className="bctq-dau" aria-label="So sánh">
        <div className="bctq-dau-chon">
          <span className="bctq-dau-nhan">So sánh với</span>
          <Seg ds={SS} v={ss} doi={setSs} nhan="So sánh với" />
        </div>
        {ky && (
          <div className="bctq-dau-tin">
            <span>Kỳ đang xem <b>{ddmm(ky.tu)}{ky.tu !== ky.den ? ` – ${ddmm(ky.den)}` : ''}</b> ({fmt(ky.n)} ngày{n0(ky.nd) < n0(ky.n) ? `, có số ${fmt(ky.nd)} ngày` : ''})</span>
            <span>So với <b>{tenSs(ky, true)}</b>{ky.ss !== 't11' || n0(ky.ss_nd) !== 30 ? ` · ${fmt(ky.ss_nd)}/${fmt(ky.ss_n)} ngày có số` : ''}</span>
            {ss === 'thang' && ky.ss === 'truoc' && <span className="bctq-dau-luu">Kỳ dài hơn 31 ngày nên so với kỳ trước cùng độ dài.</span>}
            <span className="bctq-kiem-o">
              <span className={'bctq-kiem ' + (lech.length ? 'lech' : 'khop')} title={lech.length ? lech.join('\n') : 'Tổng 4 kênh = tổng hệ thống · tổng 5 khu vực + không theo khu vực = tổng hệ thống · Mũ bảo hiểm + Nón vải = tổng'}>
                {lech.length ? `Số liệu lệch: ${lech.length} mục` : 'Số liệu đã kiểm khớp'}</span>
              <small>{dcChu(d.kiem)}</small>
            </span>
            {dem && dem.tong > 0 && <button type="button" className="bctq-dem-nut" onClick={() => toi('bctq-viec')}>{fmt(dem.tong)} việc cần xử lý{dem.cao ? ` · ${fmt(dem.cao)} mức cao` : ''}</button>}
          </div>)}
      </section>

      <div className="sc5-thanh">
        <nav className="sc5-the" aria-label="Thẻ của phần Tổng quan hệ thống">
          {THE.map(([k, t]) => <button key={k} type="button" className={the === k ? 'on' : ''} aria-current={the === k ? 'page' : undefined} onClick={() => setThe(k)}>{t}</button>)}
        </nav>
      </div>

      {s.loi && <div className="bctq-bao do">Không tải được Tổng quan hệ thống: {s.loi}</div>}
      {!d && !s.loi && the === 'dt' && <div className="bcdt-dang">Đang tải Tổng quan hệ thống…</div>}
      {d && n0(ky?.ss_nd) === 0 && <div className="bctq-bao">Kỳ so sánh ({ddmm(ky.ss_tu)} – {ddmm(ky.ss_den)}) chưa có số liệu — các ô so sánh để trống. Chọn cách so sánh khác.</div>}
      {d && onlThieu && <div className="bctq-bao"><b>Số online chỉ đủ từ 01/10/2026.</b> {ky.tu < ONL_DU ? 'Kỳ đang xem' : 'Kỳ so sánh'}{ky.tu < ONL_DU && ky.ss_tu < ONL_DU ? ' và kỳ so sánh' : ''} có ngày trước mốc này nên doanh thu Online công ty, Online cửa hàng (và tổng hệ thống) của những ngày đó thấp hơn thực tế.</div>}
      {d && lech.length > 0 && (
        <div className="bctq-bao do"><b>Số liệu chưa khớp</b>
          <ul className="bctq-lech-ds">{lech.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>)}
      {d && the === 'dt' && (
        <div className={'bctq-noi' + (s.dang ? ' sc5-mo-dan' : '')}>
          <TheSo d={d} />
          <BangKenh d={d} />
          <BangKv d={d} ctx={ctx} />
          <BieuDoNgay d={d} />
          <ViecXuLy d={d} ctx={ctx} />
        </div>)}
      {(the === 'hh' || daMo) && <div className="bctq-noi" hidden={the !== 'hh'}><HangHoa ctx={ctx} ss={ss} /></div>}
    </div>
  );
}
