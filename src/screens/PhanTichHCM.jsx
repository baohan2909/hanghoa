// NEW - 3.240.0: PHÂN TÍCH KHU VỰC (mặc định TP.HCM) — SQL 383+
// NEW - SQL 399: chạy cho cả 5 khu vực mới (MB = Hà Nội + Bắc Trung Bộ, TTN, HCM, DNB, TNB), mở theo quyền khu vực (_fn_bcq_u):
//   chỉ hiện khu vực được xem (khoá khi chỉ 1), tài khoản XEM_BAN trợ lý dùng được; lựa chọn cũ 'Hồ Chí Minh' tự chuyển 'HCM'.
// Khung chung: tiêu đề, chọn khu vực, 8 thẻ, bộ lọc thời gian / nhóm / cửa hàng dùng chung cho các thẻ.
// Mỗi thẻ là 1 tệp riêng trong src/screens/pthcm/ (tải khi mở), nhận props ctx bên dưới.
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import { Sel, DateBox } from '../lib/ui.jsx';
import { IcRefresh } from '../lib/icons.jsx';
import { useTaiPt, ngayVN, ddmm, congNgay, isoNgay, soNgay, NHOM_CH, fmt, kvMa, kvTen } from './pthcm/chung.js';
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
  const [kv, setKv] = useState(kvMa(luu.kv) || 'HCM');   // NEW - SQL 399: mã khu vực mới; 'Hồ Chí Minh' cũ -> 'HCM'
  const [ky, setKy] = useState(luu.ky || '7');
  const [tuTuy, setTuTuy] = useState(luu.tu || null);
  const [denTuy, setDenTuy] = useState(luu.den || null);
  const [nhom, setNhom] = useState(luu.nhom || '');
  const [chon, setChon] = useState('');
  const [lan, setLan] = useState(0);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ the, kv, ky, tu: tuTuy, den: denTuy, nhom })); } catch { /* */ } }, [the, kv, ky, tuTuy, denTuy, nhom]);

  const kvDs = useTaiPt(true, 'fn_pt_kv_ds', { p_token: user.token }, 'kv');
  // NEW - SQL 399: chỉ khu vực được xem; khu vực đã lưu không còn quyền -> TP.HCM nếu được xem, không thì khu vực đầu tiên
  const dsKv = Array.isArray(kvDs.d) ? kvDs.d : [];
  const kvOk = dsKv.some((k) => k.ma === kv);
  useEffect(() => {
    if (!dsKv.length || kvOk) return;
    setKv(dsKv.some((k) => k.ma === 'HCM') ? 'HCM' : dsKv[0].ma); setChon('');
  }, [kvDs.d]);   // eslint-disable-line react-hooks/exhaustive-deps
  const kvChon = dsKv.find((k) => k.ma === kv);
  const tenKv = kvChon?.ten || kvTen(kv);
  const ql = ['ADMIN', 'DIEU_PHOI'].includes(user.vai_tro);   // ghi (duyệt / gửi báo cáo, sự kiện, từ điển màu): Điều phối / Quản trị
  const chDs = useTaiPt(kvOk, 'fn_pt_ch_ds', { p_token: user.token, p_kv: kv }, kv + '|' + lan);
  const tat = chDs.d?.kv === kv ? chDs.d.ds || [] : [];   // NEW - SQL 399: bỏ danh sách của khu vực trước khi đang tải khu vực mới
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
  const ctx = { user, kv, tenKv, ql, tu, den, ky, nhom, chon, dsCh, dsMa, dsChTat: tat, moi: chDs.d?.moi, lan, baoToast, setThe, setChon, homNay, homQua, tkTu };
  const Man = MAN[the];

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Phân tích khu vực {tenKv}</h1>
          <div className="sub">{kv === 'MB' ? 'Khu vực Hà Nội + Khu vực Bắc Trung Bộ · ' : ''}{fmt(tat.length)} cửa hàng đang hoạt động{chDs.d?.moi ? ` · số liệu bán đến ${ngayVN(chDs.d.moi)}` : ''} · doanh thu tính theo thành tiền</div>
        </div>
        <div className="dh-cmd-nut">
          {dsKv.length > 1
            ? <div className="pt-kv"><Sel value={kv} onChange={(v) => { setKv(v); setChon(''); }}
                options={dsKv.map((k) => ({ value: k.ma, label: k.ten, sub: `${fmt(k.so_ch)} cửa hàng` }))} /></div>
            : <div className="pt-kv pt-kv-khoa" title="Tài khoản chỉ được xem khu vực này"><span>{tenKv}</span><small>{kvChon ? `${fmt(kvChon.so_ch)} cửa hàng` : ''}</small></div>}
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

        {kvDs.loi && <div className="pt-trong">Không mở được Phân tích khu vực: {kvDs.loi}</div>}
        {!kvDs.loi && kvDs.d && !dsKv.length && <div className="pt-trong">Tài khoản chưa được gán quyền xem khu vực nào — liên hệ Quản trị (Quản lý tài khoản › Quyền báo cáo).</div>}
        {chDs.loi && <div className="odn-bao do">Không tải được danh sách cửa hàng: {chDs.loi}</div>}
        {kvOk && (
          <Suspense fallback={<div className="pt-dang">Đang mở…</div>}>
            {(tat.length > 0 || !CO_LOC.has(the)) && <Man key={kv} ctx={ctx} />}
            {!tat.length && CO_LOC.has(the) && !chDs.loi && <div className="pt-dang">Đang tải danh sách cửa hàng…</div>}
          </Suspense>)}
        {!kvOk && !kvDs.loi && (!kvDs.d || dsKv.length > 0) && <div className="pt-dang">Đang tải khu vực…</div>}
      </div>
    </>
  );
}
