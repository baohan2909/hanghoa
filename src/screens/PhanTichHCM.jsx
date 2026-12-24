// NEW - 3.240.0: PHÂN TÍCH KHU VỰC (mặc định TP.HCM) — SQL 383+
// Khung chung: tiêu đề, chọn khu vực, 8 thẻ, bộ lọc thời gian / nhóm / cửa hàng dùng chung cho các thẻ.
// Mỗi thẻ là 1 tệp riêng trong src/screens/pthcm/ (tải khi mở), nhận props ctx bên dưới.
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import { Sel, DateBox } from '../lib/ui.jsx';
import { IcRefresh } from '../lib/icons.jsx';
import { useTaiPt, ngayVN, ddmm, congNgay, isoNgay, soNgay, NHOM_CH, fmt } from './pthcm/chung.js';
import './pthcm/pthcm.css';

const THE = [
  ['tq', 'Tổng quan', () => import('./pthcm/TongQuan.jsx')],
  ['dt', 'Doanh thu', () => import('./pthcm/DoanhThu.jsx')],
  ['hh', 'Hàng hóa và thị hiếu', () => import('./pthcm/HangHoa.jsx')],
  ['bd', 'Bản đồ', () => import('./pthcm/BanDo.jsx')],
  ['tt', 'Thời tiết và sự kiện', () => import('./pthcm/ThoiTiet.jsx')],
  ['vh', 'Vận hành', () => import('./pthcm/VanHanh.jsx')],
  ['ch', 'Câu hỏi cửa hàng', () => import('./pthcm/CauHoi.jsx')],
  ['bc', 'Báo cáo', () => import('./pthcm/BaoCao.jsx')],
];
const MAN = Object.fromEntries(THE.map(([k, , f]) => [k, lazy(f)]));
const CO_LOC = new Set(['tq', 'dt', 'hh', 'bd', 'tt', 'vh']);
const KY = [['hq', 'Hôm qua'], ['7', '7 ngày'], ['tk', 'Từ khi triển khai'], ['t11', 'Tháng 11'], ['tn', 'Tháng này'], ['hn', 'Hôm nay']];
const LS = 'ns_pthcm';

export default function PhanTichHCM() {
  const { user, baoToast } = useApp();
  const luu = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } })();
  const [the, setThe] = useState(luu.the || 'tq');
  const [kv, setKv] = useState(luu.kv || 'Hồ Chí Minh');
  const [ky, setKy] = useState(luu.ky || '7');
  const [tuTuy, setTuTuy] = useState(luu.tu || null);
  const [denTuy, setDenTuy] = useState(luu.den || null);
  const [nhom, setNhom] = useState(luu.nhom || '');
  const [chon, setChon] = useState('');
  const [lan, setLan] = useState(0);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ the, kv, ky, tu: tuTuy, den: denTuy, nhom })); } catch { /* */ } }, [the, kv, ky, tuTuy, denTuy, nhom]);

  const kvDs = useTaiPt(true, 'fn_pt_kv_ds', { p_token: user.token }, 'kv');
  const chDs = useTaiPt(!!kv, 'fn_pt_ch_ds', { p_token: user.token, p_kv: kv }, kv + '|' + lan);
  const tat = chDs.d?.ds || [];
  const homNay = isoNgay(), homQua = congNgay(homNay, -1);
  const tkTu = useMemo(() => tat.map((c) => c.bat_dau).filter(Boolean).sort()[0] || '2026-12-08', [tat]);
  const [tu, den] = (() => {
    if (ky === 'hn') return [homNay, homNay];
    if (ky === 'hq') return [homQua, homQua];
    if (ky === '7') return [congNgay(homQua, -6), homQua];
    if (ky === 'tk') return [tkTu, homQua];
    if (ky === 't11') return ['2026-11-01', '2026-11-30'];
    if (ky === 'tn') return [homNay.slice(0, 8) + '01', homQua < homNay.slice(0, 8) + '01' ? homNay : homQua];
    return [tuTuy || congNgay(homQua, -6), denTuy || homQua];
  })();
  const dsCh = tat.filter((c) => (!nhom || c.nhom === nhom) && (!chon || c.ma === chon));
  const dsMa = dsCh.map((c) => c.ma);
  const nhomCo = [...new Set(tat.map((c) => c.nhom).filter(Boolean))];
  const ctx = { user, kv, tu, den, ky, nhom, chon, dsCh, dsMa, dsChTat: tat, moi: chDs.d?.moi, lan, baoToast, setThe, setChon, homNay, homQua, tkTu };
  const Man = MAN[the];

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Phân tích khu vực {kv === 'Hồ Chí Minh' ? 'TP.HCM' : kv}</h1>
          <div className="sub">{fmt(tat.length)} cửa hàng đang hoạt động{chDs.d?.moi ? ` · số liệu bán đến ${ngayVN(chDs.d.moi)}` : ''} · doanh thu tính theo thành tiền</div>
        </div>
        <div className="dh-cmd-nut">
          <div className="pt-kv"><Sel value={kv} onChange={(v) => { setKv(v); setChon(''); }} timKiem
            options={(kvDs.d || [{ kv: 'Hồ Chí Minh', so_ch: tat.length }]).map((k) => ({ value: k.kv, label: k.kv, sub: `${k.so_ch} cửa hàng` }))} /></div>
          <button className="dh-nut-trang" onClick={() => setLan((x) => x + 1)}><IcRefresh /> Làm mới</button>
        </div>
      </div>

      <div className="sc5 pt">
        <div className="sc5-thanh">
          <nav className="sc5-the pt-the-nav" aria-label="Mục phân tích">
            {THE.map(([k, t]) => <button key={k} className={the === k ? 'on' : ''} aria-current={the === k ? 'page' : undefined} onClick={() => setThe(k)}>{t}</button>)}
          </nav>
        </div>

        {CO_LOC.has(the) && (
          <section className="sc5-loc" aria-label="Bộ lọc">
            <div className="sc5-loc-hang">
              <div className="sc5-ky" role="group" aria-label="Thời gian">
                {KY.map(([k, t]) => <button key={k} className={ky === k ? 'on' : ''} onClick={() => setKy(k)}>{t}</button>)}
              </div>
              <div className="sc5-ngay-chon">
                <DateBox label="Từ" value={tu} onChange={(v) => { if (!v) return; setTuTuy(v); setDenTuy(den < v ? v : den); setKy('tuy'); }} />
                <DateBox label="Đến" value={den} onChange={(v) => { if (!v) return; setDenTuy(v); setTuTuy(tu > v ? v : tu); setKy('tuy'); }} />
              </div>
            </div>
            <div className="sc5-loc-hang">
              <Sel value={nhom} onChange={(v) => { setNhom(v); setChon(''); }}
                options={[{ value: '', label: 'Tất cả nhóm cửa hàng', sub: `${tat.length} cửa hàng` },
                  ...nhomCo.map((k) => ({ value: k, label: NHOM_CH[k] || k, sub: `${tat.filter((c) => c.nhom === k).length} cửa hàng` }))]} />
              <Sel value={chon} onChange={setChon} timKiem
                options={[{ value: '', label: 'Tất cả cửa hàng', sub: `${tat.filter((c) => !nhom || c.nhom === nhom).length} cửa hàng` },
                  ...tat.filter((c) => !nhom || c.nhom === nhom).map((c) => ({ value: c.ma, label: c.ten, sub: c.ma }))]} />
              <span className="pt-pham">{ddmm(tu)}{tu !== den ? ` – ${ddmm(den)}` : ''} · {soNgay(tu, den)} ngày · {fmt(dsMa.length)} cửa hàng</span>
            </div>
          </section>)}

        {chDs.loi && <div className="odn-bao do">Không tải được danh sách cửa hàng: {chDs.loi}</div>}
        <Suspense fallback={<div className="pt-dang">Đang mở…</div>}>
          {(tat.length > 0 || !CO_LOC.has(the)) && <Man ctx={ctx} />}
          {!tat.length && CO_LOC.has(the) && !chDs.loi && <div className="pt-dang">Đang tải danh sách cửa hàng…</div>}
        </Suspense>
      </div>
    </>
  );
}
