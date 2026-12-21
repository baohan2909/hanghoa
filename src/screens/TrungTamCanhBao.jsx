import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel, DateBox } from '../lib/ui.jsx';
import { IcRefresh, IcSearch, IcBox, IcFlash, IcChat2, IcTeam, IcClock, IcAlert, IcCheck, IcShield, IcGear, IcPulse } from '../lib/icons.jsx';

// NEW - 3.219.0 TRUNG TÂM CẢNH BÁO (SQL 363) — thay n8n: Hết hàng khẩn cấp gửi Telegram,
//   máy chủ tự chạy (pg_cron 10 giây/nhịp), màn này để IT giám sát: đường truyền, chỉ số giao tin, kênh, nhật ký, cấu hình.

const fmt = (n, so = 0) => (n == null || Number.isNaN(Number(n))) ? '—'
  : Number(n).toLocaleString('vi-VN', { minimumFractionDigits: so, maximumFractionDigits: so });
const TZ = 'Asia/Ho_Chi_Minh';
const phan = (s, o) => new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, hourCycle: 'h23', ...o }).formatToParts(new Date(s))
  .reduce((a, x) => { a[x.type] = x.value; return a; }, {});
const dd = (s) => { if (!s) return '—'; const p = phan(s, { day: '2-digit', month: '2-digit', year: 'numeric' }); return `${p.day}/${p.month}/${p.year}`; };
const gio = (s) => { if (!s) return '—'; const p = phan(s, { hour: '2-digit', minute: '2-digit' }); return `${p.hour}:${p.minute}`; };
const ddGio = (s) => { if (!s) return '—'; const p = phan(s, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }); return `${p.hour}:${p.minute}:${p.second} · ${p.day}/${p.month}`; };
const giay = (s) => s == null ? '—' : s < 60 ? fmt(s, s < 10 ? 1 : 0) + ' giây' : s < 3600 ? fmt(s / 60, 1) + ' phút' : fmt(s / 3600, 1) + ' giờ';
const phutTruoc = (p) => p == null ? '—' : p < 1 ? 'vừa xong' : p < 60 ? fmt(p) + ' phút trước' : p < 1440 ? fmt(p / 60, 1) + ' giờ trước' : fmt(p / 1440, 1) + ' ngày trước';
const THU = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const TEN_KB = { HET_HANG: 'Hết hàng khẩn cấp', HE_THONG: 'Báo cáo hệ thống' };
const CHE_DO = { THAT: 'Gửi thật', THU: 'Gửi thử', XEM: 'Xem trước' };
const TT_TIN = {
  CHO: ['Đang chờ', 'cb-tt-cho'], DANG_GUI: ['Đang gửi', 'cb-tt-dang'], DA_GUI: ['Đã giao', 'cb-tt-ok'],
  LOI: ['Lỗi', 'cb-tt-loi'], HUY: ['Đã hủy', 'cb-tt-huy'], XEM: ['Xem trước', 'cb-tt-huy'],
};
const TT_LAN = {
  DANG_CHAY: ['Đang chạy', 'cb-tt-dang'], XONG: ['Hoàn tất', 'cb-tt-ok'], LOI: ['Lỗi', 'cb-tt-loi'], BO_LO: ['Bỏ lỡ', 'cb-tt-canh'],
};
const TT_KENH = {
  OK: ['Hoạt động', 'cb-tt-ok'], LOI: ['Lỗi', 'cb-tt-loi'], CHUA_KIEM: ['Chưa kiểm tra', 'cb-tt-cho'],
  CHUA_CO: ['Chưa có nhóm', 'cb-tt-canh'], TAT: ['Đã tắt', 'cb-tt-huy'],
};
// Giải nghĩa lỗi Telegram → việc cần làm
const GIAI_LOI = [
  [/chat not found/i, 'Bot chưa có trong nhóm hoặc chat id sai', 'Thêm bot vào nhóm cửa hàng rồi bấm Kiểm tra'],
  [/kicked|was blocked|not a member/i, 'Bot đã bị xóa khỏi nhóm', 'Thêm lại bot vào nhóm'],
  [/not enough rights|have no rights|CHAT_WRITE_FORBIDDEN/i, 'Bot không có quyền gửi tin trong nhóm', 'Cho bot quyền gửi tin (hoặc làm quản trị nhóm)'],
  [/too many requests|giới hạn tốc độ/i, 'Telegram giới hạn tốc độ', 'Hệ thống tự thử lại — không cần xử lý'],
  [/upgraded to a supergroup|nâng cấp/i, 'Nhóm đã nâng cấp lên siêu nhóm', 'Hệ thống tự đổi chat id và gửi lại'],
  [/unauthorized|not found: 404/i, 'Bot token sai hoặc đã bị thu hồi', 'Nạp lại bot token ở mục Cấu hình'],
  [/too long/i, 'Tin vượt độ dài cho phép', 'Hệ thống tự tách tin — báo IT nếu còn gặp'],
  [/Chặn gửi/i, 'Dữ liệu nguồn chưa cập nhật kịp', 'Kiểm tra đồng bộ tồn kho / điều chuyển ở màn Đối soát'],
  [/phản hồi/i, 'Không nhận được phản hồi từ Telegram', 'Hệ thống tự thử lại tối đa 4 lần'],
];
const giaiLoi = (s) => { const g = GIAI_LOI.find(([re]) => re.test(s || '')); return g ? { y: g[1], lam: g[2] } : { y: s || 'Không rõ', lam: 'Xem chi tiết lỗi' }; };

// Lớp phủ hộp thoại (cùng chuẩn Dashboard: style gắn thẳng vào thẻ)
function LopPhu({ onClose, rong = 760, tieuDe, phu, children }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(20,18,14,.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 16, width: `min(${rong}px, 96vw)`,
        maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 60px rgba(20,33,58,.3)' }}>
        <div className="lp-dau">
          <div><b>{tieuDe}</b>{phu && <div className="lp-phu">{phu}</div>}</div>
          <button className="lp-dong" onClick={onClose} aria-label="Đóng">✕</button>
        </div>
        <div className="lp-cuon">{children}</div>
      </div>
    </div>
  );
}

// Bóng tin nhắn kiểu Telegram để xem trước nội dung
function BongTin({ ten, noi_dung, luc }) {
  return (
    <div className="cb-tg">
      <div className="cb-tg-ten">{ten}</div>
      <div className="cb-tg-bong">
        <pre>{noi_dung}</pre>
        <span className="cb-tg-gio">{luc ? gio(luc) : ''}</span>
      </div>
    </div>
  );
}

// Biểu đồ đường mini trong thẻ chỉ số
function DuongMini({ ds, mau = '#3FB6A8' }) {
  const v = (ds || []).map((x) => (x == null ? null : Number(x)));
  const co = v.filter((x) => x != null);
  if (co.length < 2) return <div className="cb-spark cb-spark-trong">Chưa đủ dữ liệu</div>;
  const max = Math.max(...co), min = Math.min(...co), W = 200, H = 40;
  const pts = v.map((x, i) => x == null ? null : [i * (W / (v.length - 1)), H - 4 - ((x - min) / ((max - min) || 1)) * (H - 10)]).filter(Boolean);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const id = 'g' + mau.replace('#', '');
  return (
    <svg className="cb-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={mau} stopOpacity=".28" /><stop offset="1" stopColor={mau} stopOpacity="0" /></linearGradient></defs>
      <path d={d + ` L${pts[pts.length - 1][0]} ${H} L${pts[0][0]} ${H} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={mau} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill={mau} className="cb-spark-cham" />
    </svg>
  );
}

// Biểu đồ cột chồng / đường theo ngày — kèm đường trung bình / ngày
function BieuDo({ ds, cot, duong, tieuDe, donVi }) {
  const [tro, setTro] = useState(null);
  const W = 640, H = 190, PL = 34, PB = 22, PT = 10;
  const n = (ds || []).length;
  if (!n) return null;
  const tong = (x) => cot ? cot.reduce((s, c) => s + (Number(x[c.k]) || 0), 0) : 0;
  const giaTri = ds.flatMap((x) => [cot ? tong(x) : 0, ...(duong || []).map((d) => Number(x[d.k]) || 0)]);
  const max = Math.max(1, ...giaTri) * 1.12;
  const bw = (W - PL) / n;
  const y = (v) => PT + (H - PT - PB) * (1 - v / max);
  const coDL = (d) => ds.filter((x) => x[d.k] != null);
  const tbCot = cot ? ds.reduce((s, x) => s + tong(x), 0) / Math.max(1, ds.filter((x) => tong(x) > 0).length) : null;
  const luoi = [0, .25, .5, .75, 1].map((t) => max * t);
  return (
    <div className="cb-bd">
      <div className="cb-bd-dau">
        <b>{tieuDe}</b>
        <div className="cb-bd-chu">
          {(cot || []).map((c) => <span key={c.k}><i style={{ background: c.mau }} />{c.ten}</span>)}
          {(duong || []).map((d) => <span key={d.k}><i className="cb-bd-gach" style={{ background: d.mau }} />{d.ten}
            <em>TB/ngày {fmt(coDL(d).reduce((s, x) => s + Number(x[d.k]), 0) / Math.max(1, coDL(d).length), 1)}</em></span>)}
          {cot && <span><i className="cb-bd-tb" />TB/ngày <em>{fmt(tbCot, 1)} {donVi}</em></span>}
        </div>
      </div>
      <div className="cb-bd-khung" onMouseLeave={() => setTro(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          {luoi.map((v, i) => <g key={i}>
            <line x1={PL} x2={W} y1={y(v)} y2={y(v)} className="cb-bd-ke" />
            <text x={PL - 6} y={y(v) + 3} className="cb-bd-nhan" textAnchor="end">{fmt(v)}</text></g>)}
          {cot && ds.map((x, i) => {
            let acc = 0;
            return <g key={i}>{cot.map((c) => {
              const v = Number(x[c.k]) || 0; const y0 = y(acc + v), h = y(acc) - y(acc + v); acc += v;
              return v > 0 ? <rect key={c.k} x={PL + i * bw + bw * .18} width={bw * .64} y={y0} height={Math.max(h, 0)} rx="3"
                fill={c.mau} className="cb-bd-cot" style={{ animationDelay: (i * 18) + 'ms' }} /> : null;
            })}</g>;
          })}
          {cot && tbCot > 0 && <line x1={PL} x2={W} y1={y(tbCot)} y2={y(tbCot)} className="cb-bd-duongtb" />}
          {(duong || []).map((d) => {
            const pts = ds.map((x, i) => x[d.k] == null ? null : [PL + i * bw + bw / 2, y(Number(x[d.k]))]).filter(Boolean);
            if (!pts.length) return null;
            return <g key={d.k}>
              <path d={pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ')} fill="none" stroke={d.mau} strokeWidth="2.2"
                vectorEffect="non-scaling-stroke" className="cb-bd-ve" />
              {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.6" fill="#fff" stroke={d.mau} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />)}
            </g>;
          })}
          {ds.map((x, i) => (i % Math.ceil(n / 10) === 0 || i === n - 1) &&
            <text key={'t' + i} x={PL + i * bw + bw / 2} y={H - 6} className="cb-bd-nhan" textAnchor="middle">
              {x.ngay.slice(8, 10) + '/' + x.ngay.slice(5, 7)}</text>)}
          {ds.map((x, i) => <rect key={'h' + i} x={PL + i * bw} y={0} width={bw} height={H} fill="transparent" onMouseEnter={() => setTro(i)} />)}
          {tro != null && <line x1={PL + tro * bw + bw / 2} x2={PL + tro * bw + bw / 2} y1={PT} y2={H - PB} className="cb-bd-tro" />}
        </svg>
        {tro != null && (
          <div className="cb-bd-tip" style={{ left: `${Math.min(78, Math.max(8, ((tro + .5) / n) * 100))}%` }}>
            <b>{ds[tro].ngay.split('-').reverse().join('/')}</b>
            {(cot || []).map((c) => <div key={c.k}><i style={{ background: c.mau }} />{c.ten}: <b>{fmt(ds[tro][c.k])}</b></div>)}
            {(duong || []).map((d) => <div key={d.k}><i style={{ background: d.mau }} />{d.ten}: <b>{fmt(ds[tro][d.k])}</b></div>)}
          </div>
        )}
      </div>
    </div>
  );
}

// Nút gạt bật / tắt
function Gat({ bat, onChange, nho }) {
  return (
    <button type="button" className={'cb-gat' + (bat ? ' on' : '') + (nho ? ' nho' : '')} onClick={() => onChange(!bat)}
      role="switch" aria-checked={bat}><i /></button>
  );
}

// Lượt chạy kế tiếp theo giờ VN (UTC+7, không đổi giờ mùa)
const VN = 7 * 3600e3;
function luotToi(kb) {
  if (!kb.bat) return null;
  const now = Date.now();
  const vn = new Date(now + VN);
  const homNay = vn.toISOString().slice(0, 10);
  const [h, m] = (kb.gio_chay || '09:00').split(':').map(Number);
  for (let i = 0; i < 15; i++) {
    const luc = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate() + i, h, m) - VN;
    const ngay = new Date(luc + VN);
    const iso = ngay.toISOString().slice(0, 10);
    const thu = ngay.getUTCDay() === 0 ? 7 : ngay.getUTCDay();
    if (!(kb.ngay_chay || []).includes(thu)) continue;
    if (kb.hieu_luc_tu && iso < kb.hieu_luc_tu) continue;
    if (i === 0 && (kb.lan_cuoi === homNay || luc <= now)) continue;
    return { luc: new Date(luc), thu: THU[thu - 1] };
  }
  return null;
}
const conLai = (t) => {
  if (!t) return '';
  const s = Math.max(0, (t - Date.now()) / 1000);
  const g = Math.floor(s / 3600), p = Math.floor((s % 3600) / 60);
  return g >= 24 ? `còn ${Math.floor(g / 24)} ngày ${g % 24} giờ` : g > 0 ? `còn ${g} giờ ${p} phút` : `còn ${p} phút ${Math.floor(s % 60)} giây`;
};

export default function TrungTamCanhBao() {
  const { user, baoToast } = useApp();
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState(null);
  const [soNgay, setSoNgay] = useState(30);
  const [tab, setTab] = useState('kenh');
  const [kenh, setKenh] = useState(null);
  const [tin, setTin] = useState(null);
  const [locTin, setLocTin] = useState({ lan: null, tt: null });
  const [xem, setXem] = useState(null);         // hộp thoại xem tin / xem trước
  const [xacNhan, setXacNhan] = useState(null); // hộp thoại xác nhận chạy thật
  const [dang, setDang] = useState({});         // nút đang chạy
  const [, setTick] = useState(0);
  const lamMoiLuc = useRef(0);

  const goi = useCallback(async (fn, args = {}) => {
    const { data, error } = await sb.rpc(fn, { p_token: user.token, ...args });
    if (error) throw new Error(error.message);
    return data;
  }, [user.token]);

  const tai = useCallback(async () => {
    try {
      const x = await goi('fn_cb_tong_quan', { p_so_ngay: soNgay });
      setD(x); setLoi(null); lamMoiLuc.current = Date.now();
    } catch (e) { setLoi(e.message); }
  }, [goi, soNgay]);
  const taiKenh = useCallback(async () => { try { setKenh(await goi('fn_cb_kenh_ds')); } catch (e) { baoToast('Lỗi: ' + e.message); } }, [goi, baoToast]);
  const taiTin = useCallback(async () => {
    try { setTin(await goi('fn_cb_tin_ds', { p_lan: locTin.lan, p_trang_thai: locTin.tt, p_gioi_han: 400 })); }
    catch (e) { baoToast('Lỗi: ' + e.message); }
  }, [goi, locTin, baoToast]);

  useEffect(() => { tai(); }, [tai]);
  useEffect(() => { if (tab === 'kenh') taiKenh(); if (tab === 'tin') taiTin(); }, [tab, taiKenh, taiTin]);

  // Tự làm mới: đang có tin chờ / đang gửi → 4 giây; rảnh → 15 giây. Đồng hồ nhịp đếm từng giây.
  const hd = d?.he_thong?.hang_doi || {};
  const dangGui = (hd.cho || 0) + (hd.dang || 0) > 0 || (d?.he_thong?.kiem_cho || 0) > 0;
  useEffect(() => {
    const t = setInterval(() => { tai(); if (tab === 'kenh') taiKenh(); if (tab === 'tin') taiTin(); }, dangGui ? 4000 : 15000);
    return () => clearInterval(t);
  }, [dangGui, tai, tab, taiKenh, taiTin]);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 1000); return () => clearInterval(t); }, []);

  const chay = async (key, fn, args, thongBao) => {
    setDang((s) => ({ ...s, [key]: true }));
    try { const r = await goi(fn, args); if (thongBao) baoToast(typeof thongBao === 'function' ? thongBao(r) : thongBao); await tai(); return r; }
    catch (e) { baoToast('Lỗi: ' + e.message); return null; }
    finally { setDang((s) => ({ ...s, [key]: false })); }
  };

  if (loi && !d) return (
    <>
      <div className="cmdbar"><div className="cmd-title"><h2>Trung tâm cảnh báo</h2><p>Không tải được dữ liệu</p></div></div>
      <div className="card cb-loi-to"><IcAlert /> {loi}
        <div style={{ marginTop: 12 }}><button className="btn btn-ai" onClick={tai}><IcRefresh /> Thử lại</button></div></div>
    </>
  );
  if (!d) return (
    <>
      <div className="cmdbar"><div className="cmd-title"><h2>Trung tâm cảnh báo</h2><p>Đang kết nối máy chủ…</p></div></div>
      <div className="cb-xuong">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="cb-xuong-o" style={{ animationDelay: i * 120 + 'ms' }} />)}</div>
    </>
  );

  const ht = d.he_thong || {};
  const k = d.kpi || {}, kt = d.kpi_truoc || {};
  const kn = d.kenh || {};
  const dl = d.du_lieu || {};
  const chuoi = d.chuoi || [];
  const gate = ht.chan_du_lieu_cu || { ton_gio: 6, dc_gio: 3 };
  const nhipGiay = ht.nhip?.luc ? Math.max(0, Math.round((Date.now() - Date.parse(ht.nhip.luc)) / 1000)) : null;
  const nhipSong = nhipGiay != null && nhipGiay < 75;
  const tinTB = k.so_ngay ? k.tin / k.so_ngay : null;
  const homNay = new Date().toLocaleDateString('sv-SE', { timeZone: TZ });
  const chayHomNay = (d.kich_ban || []).map((x) => x.chay).filter((c) => c && c.bat_dau && new Date(c.bat_dau).toLocaleDateString('sv-SE', { timeZone: TZ }) === homNay);

  // Trạng thái 5 trạm của đường truyền
  const tram = [
    { k: 'nguon', ten: 'Nguồn dữ liệu', Ic: IcBox,
      tt: dl.ton_phut > gate.ton_gio * 60 || dl.dc_phut > gate.dc_gio * 60 ? 'loi' : dl.ton_phut > 90 ? 'canh' : 'ok',
      so: phutTruoc(dl.ton_phut), phu: `Tồn kho · Điều chuyển ${phutTruoc(dl.dc_phut)}` },
    { k: 'sinh', ten: 'Bộ sinh tin', Ic: IcFlash,
      tt: chayHomNay.some((c) => c.trang_thai === 'LOI' || c.trang_thai === 'BO_LO') ? 'loi' : (d.kich_ban || []).some((x) => x.bat) ? 'ok' : 'nghi',
      so: `${(d.kich_ban || []).filter((x) => x.bat).length}/${(d.kich_ban || []).length} kịch bản`, phu: `${fmt(k.lan)} lần chạy · ${fmt(k.chay_tb_ms)} ms/lần` },
    { k: 'doi', ten: 'Hàng đợi', Ic: IcClock,
      tt: ht.tam_dung ? 'canh' : (hd.cho || 0) + (hd.dang || 0) > 0 ? 'chay' : 'ok',
      so: ht.tam_dung ? 'Tạm dừng' : `${fmt((hd.cho || 0) + (hd.dang || 0))} tin`, phu: `${fmt(hd.dang)} đang gửi · ${fmt(hd.thu_lai)} chờ thử lại` },
    { k: 'api', ten: 'Telegram', Ic: IcChat2,
      tt: !ht.co_token || ht.bot?.ok === false ? 'loi' : k.ty_le != null && k.ty_le < 95 ? 'canh' : 'ok',
      so: ht.bot?.username ? '@' + ht.bot.username : ht.co_token ? 'Đang kiểm tra' : 'Chưa có bot',
      phu: k.ty_le != null ? `Giao thành công ${fmt(k.ty_le, 1)}%` : 'Chưa có lượt gửi' },
    { k: 'kenh', ten: 'Nhóm cửa hàng', Ic: IcTeam,
      tt: kn.loi > 0 ? 'canh' : kn.ok > 0 ? 'ok' : 'nghi',
      so: `${fmt(kn.ok)}/${fmt(kn.co_kenh)}`, phu: `${fmt(kn.loi)} lỗi · ${fmt(kn.chua_kiem)} chưa kiểm · ${fmt(kn.chua_co)} chưa có` },
  ];

  const delta = (nay, truoc, nguoc) => {
    if (nay == null || truoc == null || !truoc) return null;
    const p = ((nay - truoc) / truoc) * 100;
    if (Math.abs(p) < .05) return null;
    const tot = nguoc ? p < 0 : p > 0;
    return <span className={'tq-delta ' + (tot ? 'tang' : 'giam')}>{p > 0 ? '▲' : '▼'} {fmt(Math.abs(p), 1)}% <i>so kỳ trước</i></span>;
  };

  const tyLeNgay = chuoi.map((x) => (x.ok + x.loi) ? (x.ok * 100) / (x.ok + x.loi) : null);

  return (
    <div className="cb">
      <div className="cmdbar">
        <div className="cmd-title">
          <h2>Trung tâm cảnh báo</h2>
          <p>Tự động gửi cảnh báo Telegram cho cửa hàng — máy chủ tự chạy theo lịch, xác nhận từng tin đã giao, tự thử lại khi lỗi.</p>
        </div>
        <div className="cmd-row">
          <span className={'hd-gio cb-nhip' + (nhipSong ? ' song' : ' tat')}><i />{nhipSong ? `Hệ thống hoạt động · nhịp ${nhipGiay} giây trước` : 'Mất nhịp hệ thống'}</span>
          <span className="hd-gio">Phiên bản {String(d.phien_ban || '').replace(/"/g, '')}</span>
        </div>
      </div>

      {/* ===== ĐƯỜNG TRUYỀN — 5 trạm, dòng chảy sáng khi đang gửi ===== */}
      <div className={'card cb-ong' + (dangGui ? ' chay' : '')}>
        <div className="cb-ong-dau">
          <div><b>Đường truyền cảnh báo</b><span>Dữ liệu app → sinh tin → hàng đợi → Telegram → nhóm cửa hàng · cập nhật {dangGui ? '4' : '15'} giây/lần</span></div>
          <button className={'btn ' + (ht.tam_dung ? 'btn-ai' : 'btn-mini cb-dung')} disabled={dang.tamdung}
            onClick={() => chay('tamdung', 'fn_cb_cau_hinh_luu', { p: { tam_dung: !ht.tam_dung } }, ht.tam_dung ? 'Đã tiếp tục gửi' : 'Đã tạm dừng toàn bộ việc gửi')}>
            {ht.tam_dung ? 'Tiếp tục gửi' : 'Tạm dừng gửi'}</button>
        </div>
        <div className="cb-ong-hang">
          {tram.map((t, i) => (
            <div key={t.k} className="cb-ong-cum">
              <div className={'cb-tram ' + t.tt}>
                <div className="cb-tram-vong"><t.Ic /><span className="cb-tram-song" /></div>
                <div className="cb-tram-ten">{t.ten}</div>
                <div className="cb-tram-so">{t.so}</div>
                <div className="cb-tram-phu">{t.phu}</div>
              </div>
              {i < tram.length - 1 && <div className="cb-noi"><span /></div>}
            </div>
          ))}
        </div>
      </div>

      {/* ===== CHỈ SỐ ĐO LƯỜNG ===== */}
      <div className="toolbar cb-thanh">
        <span className="cb-thanh-nhan">Kỳ đo lường</span>
        {[7, 30, 90].map((n) => <button key={n} className={'pv-seg' + (soNgay === n ? ' on' : '')} onClick={() => setSoNgay(n)}>{n} ngày</button>)}
        <span className="cb-thanh-ghi">Số liệu chỉ tính lượt gửi thật · cập nhật {gio(lamMoiLuc.current)}</span>
        <button className="btn btn-ai" onClick={() => { tai(); if (tab === 'kenh') taiKenh(); if (tab === 'tin') taiTin(); }}><IcRefresh /> Làm mới</button>
      </div>
      <div className="cb-kpi-hang">
        <div className="tq-lon cb-kpi">
          <div className="tq-lon-nhan">Giao tin thành công</div>
          <div className="tq-lon-so">{k.ty_le != null ? fmt(k.ty_le, 1) : '—'}<i>%</i></div>
          {delta(k.ty_le, kt.ty_le)}
          <DuongMini ds={tyLeNgay} />
          <div className="tq-tach"><span><b>{fmt(k.da_gui)}</b>đã giao</span><span><b>{fmt(k.loi)}</b>lỗi</span></div>
        </div>
        <div className="tq-lon cb-kpi">
          <div className="tq-lon-nhan">Tin đã gửi</div>
          <div className="tq-lon-so">{fmt(k.tin)}<i>tin</i></div>
          {delta(k.tin, kt.tin)}
          <DuongMini ds={chuoi.map((x) => x.tin)} mau="#1E5F63" />
          <div className="tq-tach"><span><b>{fmt(tinTB, 1)}</b>TB/ngày</span><span><b>{fmt(k.thu_lai)}</b>lần thử lại</span></div>
        </div>
        <div className="tq-lon cb-kpi">
          <div className="tq-lon-nhan">Độ trễ giao tin</div>
          <div className="tq-lon-so">{k.tre_tb != null ? fmt(k.tre_tb, 1) : '—'}<i>giây TB</i></div>
          {delta(k.tre_tb, kt.tre_tb, true)}
          <DuongMini ds={chuoi.map((x) => x.tre)} mau="#CBA45A" />
          <div className="tq-tach"><span><b>{k.tre_p95 != null ? fmt(k.tre_p95, 1) : '—'}</b>giây P95</span><span><b>{fmt(k.chay_tb_ms)}</b>ms sinh tin</span></div>
        </div>
        <div className="tq-lon cb-kpi">
          <div className="tq-lon-nhan">Chạy đúng giờ</div>
          <div className="tq-lon-so">{k.dung_gio != null ? fmt(k.dung_gio, 1) : '—'}<i>%</i></div>
          {delta(k.dung_gio, kt.dung_gio)}
          <DuongMini ds={chuoi.map((x) => x.loi)} mau="#D6006C" />
          <div className="tq-tach"><span><b>{fmt(k.lan)}</b>lần chạy</span><span><b>{fmt(k.lan_loi)}</b>lỗi / bỏ lỡ</span></div>
        </div>
        <div className={'tq-lon cb-kpi' + (kn.loi > 0 ? ' canh-bao' : '')}>
          <div className="tq-lon-nhan">Nhóm cửa hàng hoạt động</div>
          <div className="tq-lon-so">{fmt(kn.ok)}<i>/ {fmt(kn.noi_ban)} nơi bán</i></div>
          <div className="cb-phu-mini">{kn.noi_ban ? fmt((kn.ok * 100) / kn.noi_ban, 1) : 0}% nơi bán nhận được cảnh báo</div>
          <div className="cb-vach">
            {[['ok', kn.ok], ['loi', kn.loi], ['cho', kn.chua_kiem], ['co', kn.chua_co], ['tat', kn.tat]].map(([c, v]) =>
              v > 0 ? <i key={c} className={c} style={{ flex: v }} title={v} /> : null)}
          </div>
          <div className="tq-tach"><span><b>{fmt(kn.loi)}</b>lỗi</span><span><b>{fmt(kn.chua_co)}</b>chưa có nhóm</span></div>
        </div>
      </div>

      {/* ===== KỊCH BẢN ===== */}
      <div className="cb-kb-luoi">
        {(d.kich_ban || []).map((kb) => <TheKichBan key={kb.ma} kb={kb} dang={dang} chay={chay} setXem={setXem} setXacNhan={setXacNhan}
          moNhatKy={(lan) => { setLocTin({ lan, tt: null }); setTab('tin'); }} />)}
      </div>

      {/* ===== BIỂU ĐỒ ===== */}
      <div className="cb-bd-luoi">
        <div className="card"><BieuDo ds={chuoi} tieuDe="Lưu lượng giao tin" donVi="tin"
          cot={[{ k: 'ok', ten: 'Đã giao', mau: '#3FB6A8' }, { k: 'loi', ten: 'Lỗi', mau: '#D6006C' }]} /></div>
        <div className="card"><BieuDo ds={chuoi} tieuDe="Xu hướng hết hàng cửa hàng"
          duong={[{ k: 'het_ch', ten: 'Cửa hàng có hàng hết', mau: '#D6006C' }, { k: 'het_tb', ten: 'Mã hết TB / cửa hàng', mau: '#1E5F63' }]} /></div>
      </div>

      {/* ===== CHI TIẾT ===== */}
      <div className="nhom-tabs">
        {[['kenh', 'Nhóm cửa hàng', kn.loi], ['tin', 'Nhật ký giao tin', (hd.cho || 0) + (hd.dang || 0)], ['lan', 'Lần chạy', null],
          ['loi', 'Lỗi', (d.loi_top || []).reduce((s, x) => s + x.n, 0)], ['cauhinh', 'Cấu hình', null]].map(([id, ten, b]) => (
          <button key={id} className={'nhom-tab' + (tab === id ? ' on' : '')} onClick={() => { setTab(id); if (id === 'tin') setLocTin({ lan: null, tt: null }); }}>
            {ten}{b > 0 && <span className="nhom-badge">{fmt(b)}</span>}</button>
        ))}
      </div>

      {tab === 'kenh' && <BangKenh ds={kenh} goi={goi} baoToast={baoToast} taiLai={() => { taiKenh(); tai(); }} dang={dang} chay={chay} />}
      {tab === 'tin' && <BangTin ds={tin} loc={locTin} setLoc={setLocTin} goi={goi} setXem={setXem} chay={chay} dang={dang}
        taiLai={taiTin} lanDs={d.lan_chay || []} />}
      {tab === 'lan' && <BangLan ds={d.lan_chay || []} chay={chay} dang={dang}
        moNhatKy={(lan) => { setLocTin({ lan, tt: null }); setTab('tin'); }} />}
      {tab === 'loi' && <BangLoi ds={d.loi_top || []} />}
      {tab === 'cauhinh' && <CauHinh ht={ht} chay={chay} dang={dang} />}

      {xem && (
        <LopPhu onClose={() => setXem(null)} tieuDe={xem.tieuDe} phu={xem.phu} rong={620}>
          <div className="cb-xem">
            {xem.ghi && <div className="cb-xem-ghi">{xem.ghi}</div>}
            {(xem.tin || []).map((t, i) => <BongTin key={i} ten={t.ten} noi_dung={t.noi_dung} luc={t.luc || new Date()} />)}
            {!(xem.tin || []).length && <div className="cb-trong">Không có tin nào — không có cửa hàng nào thỏa điều kiện.</div>}
          </div>
        </LopPhu>
      )}
      {xacNhan && (
        <LopPhu onClose={() => setXacNhan(null)} tieuDe="Gửi thật ngay bây giờ?" phu={xacNhan.ten} rong={480}>
          <div className="cb-xn">
            <p>Hệ thống sẽ sinh tin và gửi <b>thật</b> tới nhóm Telegram của các cửa hàng ngay lúc này — ngoài lượt chạy theo lịch.
              Lượt tự động hôm nay vẫn chạy bình thường nếu chưa tới giờ.</p>
            <div className="cb-xn-nut">
              <button className="btn btn-ghost" onClick={() => setXacNhan(null)}>Hủy</button>
              <button className="btn btn-ai" onClick={async () => { const kb = xacNhan; setXacNhan(null);
                await chay('that_' + kb.ma, 'fn_cb_chay_tay', { p_ma: kb.ma, p_che_do: 'THAT' }, (r) => r?.trang_thai === 'LOI' ? 'Lỗi: ' + r.loi : `Đã xếp ${fmt(r?.so_tin)} tin vào hàng đợi`); }}>
                Gửi thật</button>
            </div>
          </div>
        </LopPhu>
      )}
    </div>
  );
}

// ===== THẺ KỊCH BẢN: lịch, tham số, lượt gần nhất, nút xem trước / gửi thử / gửi ngay =====
function TheKichBan({ kb, dang, chay, setXem, setXacNhan, moNhatKy }) {
  const [sua, setSua] = useState(null);
  const ts = kb.tham_so || {};
  const v = sua || { gio_chay: kb.gio_chay, ngay_chay: kb.ngay_chay || [], hieu_luc_tu: kb.hieu_luc_tu || '', chat_dich: kb.chat_dich || '', tham_so: { ...ts } };
  const doi = (p) => setSua({ ...v, ...p });
  const doiTs = (p) => setSua({ ...v, tham_so: { ...v.tham_so, ...p } });
  const c = kb.chay;
  const kq = c?.ket_qua || kb.xem?.ket_qua || {};
  const toi = luotToi(kb);
  const pct = c && c.so_tin ? Math.round((c.ok * 100) / c.so_tin) : 0;
  const luu = async () => {
    const r = await chay('luu_' + kb.ma, 'fn_cb_kich_ban_luu', { p_ma: kb.ma, p: { ...v, chat_dich: undefined } }, 'Đã lưu cấu hình ' + kb.ten);
    if (r) setSua(null);
  };
  const xemTruoc = async (cheDo) => {
    const r = await chay(cheDo + '_' + kb.ma, 'fn_cb_chay_tay', { p_ma: kb.ma, p_che_do: cheDo },
      (x) => x?.trang_thai === 'LOI' ? 'Lỗi: ' + x.loi : cheDo === 'THU' ? `Đã gửi tối đa 3 tin mẫu về nhóm thử (tổng ${fmt(x?.so_tin)} tin)` : `Xem trước ${fmt(x?.so_tin)} tin`);
    if (r && cheDo === 'XEM' && r.trang_thai !== 'LOI') setXem({ tieuDe: 'Xem trước — ' + kb.ten, phu: `${fmt(r.so_tin)} tin · ${fmt(r.so_dich)} nơi nhận · không gửi đi`, tin: (r.mau || []).map((t) => ({ ten: t.ten, noi_dung: t.noi_dung })), ghi: r.so_tin > 3 ? `Hiển thị 3 tin đầu trên tổng ${fmt(r.so_tin)} tin.` : null });
  };
  return (
    <div className={'card cb-kb' + (kb.bat ? '' : ' tat')}>
      <div className="cb-kb-dau">
        <div className="cb-kb-ic"><IcAlert /></div>
        <div className="cb-kb-ten"><b>{kb.ten}</b><span>{kb.mo_ta}</span></div>
        <Gat bat={kb.bat} onChange={(b) => chay('bat_' + kb.ma, 'fn_cb_kich_ban_luu', { p_ma: kb.ma, p: { bat: b } }, b ? 'Đã bật ' + kb.ten : 'Đã tắt ' + kb.ten)} />
      </div>

      <div className="cb-kb-lich">
        <div className="cb-o"><label className="lbl">Giờ chạy</label>
          <input type="time" className="inp cb-inp" value={v.gio_chay} onChange={(e) => doi({ gio_chay: e.target.value })} /></div>
        <div className="cb-o cb-o-rong"><label className="lbl">Ngày trong tuần</label>
          <div className="cb-thu">{THU.map((t, i) => {
            const on = v.ngay_chay.includes(i + 1);
            return <button key={t} className={'pv-seg' + (on ? ' on' : '')} onClick={() => doi({ ngay_chay: on ? v.ngay_chay.filter((x) => x !== i + 1) : [...v.ngay_chay, i + 1].sort() })}>{t}</button>;
          })}</div></div>
        <div className="cb-o"><DateBox label="Hiệu lực từ" value={v.hieu_luc_tu || ''} onChange={(x) => doi({ hieu_luc_tu: x })} /></div>
      </div>

      <div className="cb-kb-ts">
        {kb.ma === 'HET_HANG' && <>
          <div className="cb-o"><label className="lbl">Kỳ tính số bán</label>
            <Sel value={v.tham_so.ky || 'CO_DINH'} onChange={(x) => doiTs({ ky: x })}
              options={[{ value: 'CO_DINH', label: 'Khoảng ngày cố định' }, { value: 'THANG_NAY', label: 'Từ đầu tháng tới hôm nay' }, { value: 'N_NGAY', label: 'Số ngày gần nhất' }]} /></div>
          {(v.tham_so.ky || 'CO_DINH') === 'CO_DINH' && <>
            <div className="cb-o"><DateBox label="Từ ngày" value={v.tham_so.tu || ''} onChange={(x) => doiTs({ tu: x })} /></div>
            <div className="cb-o"><DateBox label="Đến ngày" value={v.tham_so.den || ''} onChange={(x) => doiTs({ den: x })} /></div></>}
          {v.tham_so.ky === 'N_NGAY' && <div className="cb-o"><label className="lbl">Số ngày</label>
            <input type="number" className="inp cb-inp" min="1" max="365" value={v.tham_so.so_ngay || 30} onChange={(e) => doiTs({ so_ngay: Number(e.target.value) })} /></div>}
        </>}
      </div>
      {sua && <div className="cb-kb-luu">
        <span>Có thay đổi chưa lưu</span>
        <button className="btn btn-ghost" onClick={() => setSua(null)}>Bỏ</button>
        <button className="btn btn-ai" disabled={dang['luu_' + kb.ma]} onClick={luu}><IcCheck /> Lưu</button>
      </div>}

      <div className="cb-kb-lan">
        {c ? <>
          <div className="kt-info">
            <span className="kt-nhan">Lượt gần nhất · {ddGio(c.bat_dau)} · {CHE_DO[c.che_do]}{c.nguon === 'TAY' ? ' · ' + (c.nguoi || 'tay') : ''}</span>
            <span className={'cb-tt ' + (TT_LAN[c.trang_thai]?.[1] || '')}>{TT_LAN[c.trang_thai]?.[0] || c.trang_thai}</span>
          </div>
          {c.trang_thai === 'XONG' && <>
            <div className="kt-bar"><div className="kt-fill" style={{ width: Math.max(pct, 2) + '%' }}>{c.dang > 0 && <span className="kt-song" />}<span className="kt-pct">{pct}%</span></div></div>
            <div className="cb-kb-so">
              <span><b>{fmt(c.ok)}</b>/{fmt(c.so_tin)} đã giao</span>
              {c.hong > 0 && <span className="do"><b>{fmt(c.hong)}</b> lỗi</span>}
              {c.dang > 0 && <span className="vang"><b>{fmt(c.dang)}</b> đang gửi</span>}
              <button className="cb-link" onClick={() => moNhatKy(c.id)}>Xem nhật ký →</button>
            </div>
          </>}
          {(c.trang_thai === 'LOI' || c.trang_thai === 'BO_LO') && <div className="cb-kb-loi">{c.loi}</div>}
        </> : <div className="cb-kb-chua">Chưa có lượt gửi nào</div>}
        <div className="cb-kb-kq">
          {kb.ma === 'HET_HANG' && <>
            <span><b>{fmt(kq.so_ch)}</b>cửa hàng có hàng hết</span><span><b>{fmt(kq.so_ma)}</b>mã</span><span><b>{fmt(kq.tb_ma_ch, 1)}</b>mã TB/cửa hàng</span>
            {kq.ky && <span className="nhat">Kỳ {dd(kq.ky.tu)} – {dd(kq.ky.den)}</span>}</>}
          {(kq.ch_khong_kenh || []).length > 0 && <span className="do" title={kq.ch_khong_kenh.join(', ')}>{kq.ch_khong_kenh.length} cửa hàng chưa có nhóm</span>}
        </div>
      </div>

      <div className="cb-kb-chan">
        <div className="cb-kb-toi">{kb.bat ? (toi ? <>Lượt tới <b>{gio(toi.luc)} {toi.thu} {dd(toi.luc)}</b> · {conLai(toi.luc)}</> : 'Chưa có lịch trong 2 tuần tới') : 'Đang tắt — không tự chạy'}</div>
        <div className="cb-kb-nut">
          <button className="btn btn-mini" disabled={dang['XEM_' + kb.ma]} onClick={() => xemTruoc('XEM')}>{dang['XEM_' + kb.ma] ? 'Đang sinh…' : 'Xem trước'}</button>
          <button className="btn btn-mini" disabled={dang['THU_' + kb.ma]} onClick={() => xemTruoc('THU')}>Gửi thử</button>
          <button className="btn btn-ai" disabled={dang['that_' + kb.ma]} onClick={() => setXacNhan(kb)}><IcFlash /> Gửi ngay</button>
        </div>
      </div>
    </div>
  );
}

function useSapXep(macDinh, chieu = 'desc') {
  const [s, setS] = useState({ k: macDinh, c: chieu });
  const bam = (k) => setS((x) => ({ k, c: x.k === k && x.c === 'desc' ? 'asc' : 'desc' }));
  const th = (k, ten, cls = '') => (
    <th className={'sortable ' + cls} onClick={() => bam(k)}>{ten} <span className={'sort-ar' + (s.k === k ? '' : ' dim')}>{s.k === k ? (s.c === 'desc' ? '▼' : '▲') : '▲'}</span></th>
  );
  const xep = (ds) => [...(ds || [])].sort((a, b) => {
    const x = a[s.k], y = b[s.k];
    if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
    const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'vi');
    return s.c === 'desc' ? -r : r;
  });
  return { th, xep };
}

// ===== NHÓM CỬA HÀNG =====
function BangKenh({ ds, goi, baoToast, taiLai, dang, chay }) {
  const [loc, setLoc] = useState('TAT');
  const [q, setQ] = useState('');
  const [sua, setSua] = useState(null);
  const { th, xep } = useSapXep('ma_ch', 'asc');
  const dem = useMemo(() => {
    const c = { TAT: 0, OK: 0, LOI: 0, CHUA_KIEM: 0, CHUA_CO: 0, TAT_K: 0 };
    (ds || []).forEach((x) => { c.TAT++; if (x.trang_thai === 'TAT') c.TAT_K++; else c[x.trang_thai] = (c[x.trang_thai] || 0) + 1; });
    return c;
  }, [ds]);
  if (!ds) return <div className="cb-trong">Đang tải danh sách nhóm…</div>;
  const qq = q.trim().toLowerCase();
  const hien = xep(ds.filter((x) => (loc === 'TAT' || (loc === 'TAT_K' ? x.trang_thai === 'TAT' : x.trang_thai === loc))
    && (!qq || [x.ma_ch, x.ten, x.kv, x.ten_nhom, x.chat_id].some((v) => String(v || '').toLowerCase().includes(qq)))));
  const luu = async () => {
    try { await goi('fn_cb_kenh_luu', { p_ma_ch: sua.ma_ch, p: { chat_id: sua.chat_id } }); baoToast(sua.chat_id ? 'Đã lưu — đang kiểm tra nhóm' : 'Đã xóa nhóm của cửa hàng'); setSua(null); taiLai(); }
    catch (e) { baoToast('Lỗi: ' + e.message); }
  };
  return (
    <>
      <div className="the-hang cb-the-hang">
        {[['TAT', 'Tất cả', 'nơi bán + nhóm đã nạp'], ['OK', 'Hoạt động', 'bot gửi được'], ['LOI', 'Lỗi', 'cần xử lý'],
          ['CHUA_KIEM', 'Chưa kiểm tra', 'đang chờ xác minh'], ['CHUA_CO', 'Chưa có nhóm', 'không nhận cảnh báo'], ['TAT_K', 'Đã tắt', 'tạm ngừng gửi']].map(([id, t, s]) => (
          <button key={id} className={'the-g' + (loc === id ? ' on' : '')} onClick={() => setLoc(id)}>
            <span className="the-g-n">{fmt(dem[id] || 0)}</span><span className="the-g-t">{t}<small>{s}</small></span></button>
        ))}
      </div>
      <div className="toolbar">
        <div className="cb-tim"><IcSearch /><input className="inp" placeholder="Tìm mã, tên cửa hàng, khu vực, nhóm, chat id…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn btn-mini" disabled={dang.kiemloi} onClick={() => chay('kiemloi', 'fn_cb_kiem', { p_pham_vi: 'LOI' }, (r) => `Đang kiểm tra ${fmt(r?.so_kenh)} nhóm chưa ổn`).then(taiLai)}>Kiểm tra nhóm chưa ổn</button>
        <button className="btn btn-ai" disabled={dang.kiemtat} onClick={() => chay('kiemtat', 'fn_cb_kiem', { p_pham_vi: 'TAT_CA' }, (r) => `Đang kiểm tra ${fmt(r?.so_kenh)} nhóm`).then(taiLai)}><IcShield /> Kiểm tra toàn bộ</button>
      </div>
      <div className="tbl-wrap">
        <table className="tbl cb-bang">
          <thead><tr>
            <th className="cb-stt">#</th>{th('ten', 'Cửa hàng', 'cb-trai')}{th('kv', 'Khu vực')}{th('ten_nhom', 'Nhóm Telegram', 'cb-trai')}
            {th('trang_thai', 'Trạng thái')}{th('tin_30', 'Tin 30 ngày')}{th('loi_30', 'Lỗi')}{th('tre_tb', 'Độ trễ TB')}{th('gui_cuoi', 'Giao gần nhất')}<th>Thao tác</th>
          </tr></thead>
          <tbody>
            {hien.map((x, i) => {
              const tt = TT_KENH[x.trang_thai] || [x.trang_thai, ''];
              return (
                <tr key={x.ma_ch}>
                  <td className="cb-stt">{i + 1}</td>
                  <td className="cb-trai"><b>{x.ten}</b><div className="cb-mo">{x.ma_ch}{!x.hoat_dong && ' · không hoạt động'}</div></td>
                  <td className="center">{x.kv || '—'}</td>
                  <td className="cb-trai">{x.chat_id ? <>{x.ten_nhom || <span className="cb-mo">chưa đọc tên nhóm</span>}<div className="cb-mo mono">{x.chat_id}</div></> : <span className="cb-mo">—</span>}</td>
                  <td className="center"><span className={'cb-tt ' + tt[1]} title={x.loi || ''}>{tt[0]}</span>{x.loi && <div className="cb-loi-nho" title={x.loi}>{giaiLoi(x.loi).y}</div>}</td>
                  <td className="center mono">{fmt(x.tin_30)}</td>
                  <td className={'center mono' + (x.loi_30 ? ' cb-do' : '')}>{fmt(x.loi_30)}</td>
                  <td className="center mono">{x.tre_tb != null ? fmt(x.tre_tb, 1) + ' giây' : '—'}</td>
                  <td className="center">{x.gui_cuoi ? ddGio(x.gui_cuoi) : '—'}</td>
                  <td className="center cb-tac">
                    <button className="btn btn-mini" onClick={() => setSua({ ma_ch: x.ma_ch, ten: x.ten, chat_id: x.chat_id || '' })}>{x.chat_id ? 'Sửa' : 'Thêm'}</button>
                    {x.chat_id && <button className="btn btn-mini" onClick={() => chay('k_' + x.ma_ch, 'fn_cb_kiem', { p_pham_vi: x.ma_ch }, 'Đang kiểm tra nhóm ' + x.ten).then(taiLai)}>Kiểm tra</button>}
                    {x.chat_id && <Gat nho bat={x.trang_thai !== 'TAT'} onChange={(b) => chay('t_' + x.ma_ch, 'fn_cb_kenh_luu', { p_ma_ch: x.ma_ch, p: { bat: b } }, b ? 'Đã bật nhóm ' + x.ten : 'Đã tắt nhóm ' + x.ten).then(taiLai)} />}
                  </td>
                </tr>
              );
            })}
            {!hien.length && <tr><td colSpan="10" className="cb-trong">Không có nhóm nào khớp bộ lọc</td></tr>}
          </tbody>
        </table>
      </div>
      {sua && (
        <LopPhu onClose={() => setSua(null)} tieuDe={(sua.chat_id ? 'Sửa' : 'Thêm') + ' nhóm Telegram'} phu={sua.ten + ' · ' + sua.ma_ch} rong={460}>
          <div className="cb-xn">
            <label className="lbl">Chat id của nhóm (nhóm bắt đầu bằng dấu -)</label>
            <input className="inp mono" style={{ width: '100%' }} autoFocus value={sua.chat_id} onChange={(e) => setSua({ ...sua, chat_id: e.target.value.trim() })} placeholder="-5207649476" />
            <p className="cb-mo" style={{ marginTop: 8 }}>Để trống rồi lưu = xóa nhóm của cửa hàng. Sau khi lưu, hệ thống tự kiểm tra bot có trong nhóm không.</p>
            <div className="cb-xn-nut">
              <button className="btn btn-ghost" onClick={() => setSua(null)}>Hủy</button>
              <button className="btn btn-ai" onClick={luu}><IcCheck /> Lưu</button>
            </div>
          </div>
        </LopPhu>
      )}
    </>
  );
}

// ===== NHẬT KÝ GIAO TIN =====
function BangTin({ ds, loc, setLoc, goi, setXem, chay, dang, taiLai, lanDs }) {
  const { th, xep } = useSapXep('id');
  const lan = loc.lan ? lanDs.find((l) => l.id === loc.lan) : null;
  const moTin = async (t) => {
    try { const x = await goi('fn_cb_tin_xem', { p_id: t.id });
      setXem({ tieuDe: 'Nội dung tin #' + t.id, phu: `${TEN_KB[t.kich_ban] || t.kich_ban} · ${t.ten} · ${TT_TIN[t.trang_thai]?.[0] || t.trang_thai}${t.tg_msg_id ? ' · message_id ' + t.tg_msg_id : ''}`,
        tin: [{ ten: t.ten, noi_dung: x.noi_dung, luc: t.xac_nhan_luc || t.tao_luc }], ghi: t.loi ? 'Lỗi: ' + t.loi + ' — ' + giaiLoi(t.loi).lam : null });
    } catch (e) { setXem({ tieuDe: 'Lỗi', tin: [], ghi: e.message }); }
  };
  return (
    <>
      <div className="toolbar">
        {[[null, 'Tất cả'], ['DA_GUI', 'Đã giao'], ['LOI', 'Lỗi'], ['CHO', 'Đang chờ'], ['DANG_GUI', 'Đang gửi'], ['HUY', 'Đã hủy']].map(([v, t]) => (
          <button key={t} className={'pv-seg' + (loc.tt === v ? ' on' : '')} onClick={() => setLoc({ ...loc, tt: v })}>{t}</button>
        ))}
        {lan && <span className="cb-chip">Lần chạy #{lan.id} · {TEN_KB[lan.kich_ban]} · {ddGio(lan.bat_dau)}<button onClick={() => setLoc({ ...loc, lan: null })}>✕</button></span>}
        <span className="cb-thanh-ghi">{fmt((ds || []).length)} tin gần nhất</span>
        {lan && lan.hong > 0 && <button className="btn btn-ai" disabled={dang.guilai} onClick={() => chay('guilai', 'fn_cb_gui_lai', { p_lan: lan.id }, (r) => `Đã xếp gửi lại ${fmt(r?.so_tin)} tin lỗi`).then(taiLai)}>Gửi lại tin lỗi</button>}
      </div>
      {!ds ? <div className="cb-trong">Đang tải nhật ký…</div> : (
        <div className="tbl-wrap">
          <table className="tbl cb-bang">
            <thead><tr>
              {th('id', 'Mã tin')}{th('tao_luc', 'Thời gian')}{th('kich_ban', 'Kịch bản', 'cb-trai')}{th('ten', 'Nơi nhận', 'cb-trai')}{th('trang_thai', 'Trạng thái')}
              {th('so_lan', 'Lần gửi')}{th('tre', 'Độ trễ')}{th('so_ky_tu', 'Ký tự')}{th('loi', 'Ghi chú', 'cb-trai')}
            </tr></thead>
            <tbody>
              {xep(ds).map((t) => {
                const tt = TT_TIN[t.trang_thai] || [t.trang_thai, ''];
                return (
                  <tr key={t.id} className="cb-dong-bam" onClick={() => moTin(t)}>
                    <td className="center mono">#{t.id}</td>
                    <td className="center">{ddGio(t.tao_luc)}</td>
                    <td className="cb-trai">{TEN_KB[t.kich_ban] || t.kich_ban}{t.che_do && t.che_do !== 'THAT' && <span className="cb-nhan">{CHE_DO[t.che_do]}</span>}</td>
                    <td className="cb-trai">{t.ten}{t.tong_phan > 1 && <span className="cb-nhan">phần {t.phan}/{t.tong_phan}</span>}</td>
                    <td className="center"><span className={'cb-tt ' + tt[1]}>{tt[0]}</span></td>
                    <td className="center mono">{t.so_lan}</td>
                    <td className="center mono">{t.tre != null ? giay(t.tre) : '—'}</td>
                    <td className="center mono">{fmt(t.so_ky_tu)}</td>
                    <td className="cb-trai cb-ghi">{t.loi ? giaiLoi(t.loi).y : (t.tg_msg_id ? 'Telegram xác nhận · message_id ' + t.tg_msg_id : '')}</td>
                  </tr>
                );
              })}
              {!ds.length && <tr><td colSpan="9" className="cb-trong">Chưa có tin nào</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// ===== LẦN CHẠY =====
function BangLan({ ds, chay, dang, moNhatKy }) {
  const { th, xep } = useSapXep('id');
  const hien = xep(ds.map((l) => ({ ...l, ten_kb: TEN_KB[l.kich_ban] || l.kich_ban, ty_le: l.so_tin ? (l.ok * 100) / l.so_tin : null })));
  return (
    <div className="tbl-wrap">
      <table className="tbl cb-bang">
        <thead><tr>
          {th('id', 'Lần')}{th('bat_dau', 'Bắt đầu')}{th('ten_kb', 'Kịch bản', 'cb-trai')}{th('che_do', 'Chế độ')}{th('nguon', 'Kích hoạt')}{th('trang_thai', 'Trạng thái')}
          {th('so_tin', 'Tin')}{th('ok', 'Đã giao')}{th('hong', 'Lỗi')}{th('ty_le', 'Tỷ lệ')}{th('thoi_gian_ms', 'Sinh tin')}{th('giao_giay', 'Giao xong sau')}<th>Dữ liệu tồn</th><th></th>
        </tr></thead>
        <tbody>
          {hien.map((l) => {
            const tt = TT_LAN[l.trang_thai] || [l.trang_thai, ''];
            return (
              <tr key={l.id}>
                <td className="center mono">#{l.id}</td>
                <td className="center">{ddGio(l.bat_dau)}</td>
                <td className="cb-trai">{l.ten_kb}{l.loi && <div className="cb-loi-nho" title={l.loi}>{l.loi}</div>}</td>
                <td className="center">{CHE_DO[l.che_do] || l.che_do}</td>
                <td className="center">{l.nguon === 'LICH' ? 'Theo lịch' : (l.nguoi || 'Thủ công')}</td>
                <td className="center"><span className={'cb-tt ' + tt[1]}>{tt[0]}</span></td>
                <td className="center mono">{fmt(l.so_tin)}</td>
                <td className="center mono">{fmt(l.ok)}</td>
                <td className={'center mono' + (l.hong ? ' cb-do' : '')}>{fmt(l.hong)}</td>
                <td className="center mono">{l.ty_le != null && l.che_do !== 'XEM' ? fmt(l.ty_le, 1) + '%' : '—'}</td>
                <td className="center mono">{l.thoi_gian_ms != null ? fmt(l.thoi_gian_ms) + ' ms' : '—'}</td>
                <td className="center mono">{l.giao_giay != null ? giay(l.giao_giay) : '—'}</td>
                <td className="center">{l.du_lieu ? phutTruoc(l.du_lieu.ton_phut) : '—'}</td>
                <td className="center cb-tac">
                  {l.so_tin > 0 && <button className="btn btn-mini" onClick={() => moNhatKy(l.id)}>Nhật ký</button>}
                  {l.hong > 0 && l.che_do !== 'XEM' && <button className="btn btn-mini" disabled={dang['gl_' + l.id]} onClick={() => chay('gl_' + l.id, 'fn_cb_gui_lai', { p_lan: l.id }, (r) => `Đã xếp gửi lại ${fmt(r?.so_tin)} tin`)}>Gửi lại lỗi</button>}
                </td>
              </tr>
            );
          })}
          {!hien.length && <tr><td colSpan="14" className="cb-trong">Chưa có lần chạy nào trong kỳ</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

// ===== LỖI =====
function BangLoi({ ds }) {
  if (!ds.length) return <div className="card cb-ok-to"><IcCheck /> Không có lỗi giao tin nào trong kỳ đo lường.</div>;
  const max = Math.max(...ds.map((x) => x.n));
  return (
    <div className="cb-loi-luoi">
      {ds.map((x, i) => {
        const g = giaiLoi(x.loi);
        return (
          <div key={i} className="card cb-loi-the">
            <div className="cb-loi-dau"><b>{g.y}</b><span className="cb-loi-so">{fmt(x.n)}<i>tin</i></span></div>
            <div className="kt-bar cb-loi-bar"><div className="kt-fill" style={{ width: (x.n * 100) / max + '%' }} /></div>
            <div className="cb-loi-lam"><IcGear /> {g.lam}</div>
            <div className="cb-mo">{fmt(x.so_nhom)} nhóm · gần nhất {ddGio(x.cuoi)}</div>
            <div className="cb-loi-goc mono">{x.loi}</div>
          </div>
        );
      })}
    </div>
  );
}

// ===== CẤU HÌNH =====
function CauHinh({ ht, chay, dang }) {
  const [token, setToken] = useState('');
  const [f, setF] = useState(null);
  const g = ht.chan_du_lieu_cu || { bat: true, ton_gio: 6, dc_gio: 3 };
  const v = f || { chat_thu: ht.chat_thu || '', chat_quan_tri: ht.chat_quan_tri || '', toc_do: ht.toc_do, tre_toi_da_phut: ht.tre_toi_da_phut,
    chan_du_lieu_cu: { bat: g.bat !== false, ton_gio: g.ton_gio, dc_gio: g.dc_gio } };
  const doi = (p) => setF({ ...v, ...p });
  const cron = (ht.cron || [])[0];
  const tk = ht.cron_tk || {};
  return (
    <div className="cb-ch-luoi">
      <div className="card cb-ch">
        <div className="cb-ch-tit"><IcChat2 /> Bot Telegram</div>
        <div className={'cb-bot ' + (ht.bot?.ok ? 'ok' : ht.bot ? 'loi' : '')}>
          <span className="cb-bot-cham" />
          <div><b>{ht.bot?.username ? '@' + ht.bot.username : 'Chưa xác minh'}</b>
            <div className="cb-mo">{ht.bot?.ok ? (ht.bot.ten || '') + ' · xác minh ' + ddGio(ht.bot.luc) : ht.bot?.loi || 'Đang chờ kiểm tra'} · {ht.token_rieng ? 'bot riêng của Trung tâm cảnh báo' : 'đang dùng chung bot báo bán hàng'}</div></div>
        </div>
        <label className="lbl">Nạp bot token mới (chỉ ghi, không hiển thị lại)</label>
        <div className="cb-hang">
          <input className="inp mono" type="password" autoComplete="off" placeholder="123456789:AA…" value={token} onChange={(e) => setToken(e.target.value.trim())} />
          <button className="btn btn-ai" disabled={!token || dang.token} onClick={() => chay('token', 'fn_cb_cau_hinh_luu', { p: { bot_token: token } }, 'Đã lưu bot token — đang xác minh').then(() => setToken(''))}>Lưu token</button>
        </div>
        {ht.token_rieng && <button className="cb-link" onClick={() => chay('xoatoken', 'fn_cb_cau_hinh_luu', { p: { xoa_token: true } }, 'Đã chuyển về bot chung')}>Dùng lại bot chung</button>}
        <p className="cb-mo">Bot phải là thành viên (có quyền gửi tin) của mọi nhóm cửa hàng. Đổi bot xong hãy bấm "Kiểm tra toàn bộ" ở thẻ Nhóm cửa hàng.</p>
      </div>

      <div className="card cb-ch">
        <div className="cb-ch-tit"><IcGear /> Vận hành</div>
        <div className="cb-ch-o"><label className="lbl">Nhóm thử (nhận 3 tin mẫu khi bấm Gửi thử)</label>
          <input className="inp mono" value={v.chat_thu} placeholder="-100…" onChange={(e) => doi({ chat_thu: e.target.value.trim() })} /></div>
        <div className="cb-ch-o"><label className="lbl">Nhóm quản trị IT (nhận báo cáo giao tin + cảnh báo lỗi)</label>
          <input className="inp mono" value={v.chat_quan_tri} placeholder="-100…" onChange={(e) => doi({ chat_quan_tri: e.target.value.trim() })} /></div>
        <div className="cb-hang2">
          <div className="cb-ch-o"><label className="lbl">Tốc độ gửi (tin / 10 giây)</label>
            <input className="inp" type="number" min="1" max="30" value={v.toc_do} onChange={(e) => doi({ toc_do: Number(e.target.value) })} /></div>
          <div className="cb-ch-o"><label className="lbl">Bỏ lượt nếu trễ quá (phút)</label>
            <input className="inp" type="number" min="15" max="720" value={v.tre_toi_da_phut} onChange={(e) => doi({ tre_toi_da_phut: Number(e.target.value) })} /></div>
        </div>
        <div className="cb-ch-o cb-hang"><Gat bat={v.chan_du_lieu_cu.bat} onChange={(b) => doi({ chan_du_lieu_cu: { ...v.chan_du_lieu_cu, bat: b } })} />
          <span>Chặn gửi khi dữ liệu nguồn cũ — tránh báo sai cho cửa hàng</span></div>
        <div className="cb-hang2">
          <div className="cb-ch-o"><label className="lbl">Tồn kho cũ hơn (giờ)</label>
            <input className="inp" type="number" min="1" max="72" value={v.chan_du_lieu_cu.ton_gio} onChange={(e) => doi({ chan_du_lieu_cu: { ...v.chan_du_lieu_cu, ton_gio: Number(e.target.value) } })} /></div>
          <div className="cb-ch-o"><label className="lbl">Điều chuyển cũ hơn (giờ)</label>
            <input className="inp" type="number" min="1" max="72" value={v.chan_du_lieu_cu.dc_gio} onChange={(e) => doi({ chan_du_lieu_cu: { ...v.chan_du_lieu_cu, dc_gio: Number(e.target.value) } })} /></div>
        </div>
        {f && <div className="cb-kb-luu"><span>Có thay đổi chưa lưu</span>
          <button className="btn btn-ghost" onClick={() => setF(null)}>Bỏ</button>
          <button className="btn btn-ai" disabled={dang.cauhinh} onClick={() => chay('cauhinh', 'fn_cb_cau_hinh_luu', { p: v }, 'Đã lưu cấu hình').then((r) => r && setF(null))}><IcCheck /> Lưu</button></div>}
      </div>

      <div className="card cb-ch">
        <div className="cb-ch-tit"><IcPulse /> Máy chủ</div>
        <div className="cb-may">
          <div><span>Lịch nhịp pg_cron</span><b>{cron ? `${cron.ten} · ${cron.lich}` : 'Chưa có'}</b><i className={cron?.bat ? 'ok' : 'loi'}>{cron?.bat ? 'Đang bật' : 'Tắt'}</i></div>
          <div><span>Số nhịp 24 giờ</span><b>{fmt(tk.chay_24h)}</b><i className={tk.loi_24h ? 'loi' : 'ok'}>{fmt(tk.loi_24h)} lỗi</i></div>
          <div><span>Thời gian mỗi nhịp</span><b>{tk.tb_ms != null ? fmt(tk.tb_ms) + ' ms' : '—'}</b><i className="ok">trung bình</i></div>
          <div><span>Hàng đợi</span><b>{fmt(ht.hang_doi?.cho)} chờ · {fmt(ht.hang_doi?.dang)} đang gửi</b><i className={ht.tam_dung ? 'loi' : 'ok'}>{ht.tam_dung ? 'Tạm dừng' : 'Đang chạy'}</i></div>
        </div>
        {tk.loi_cuoi && <div className="cb-kb-loi">Lỗi nhịp gần nhất {ddGio(tk.loi_cuoi.luc)}: {tk.loi_cuoi.tin}</div>}
        <button className="btn btn-mini cb-dung" disabled={dang.huycho || !ht.hang_doi?.cho} onClick={() => chay('huycho', 'fn_cb_huy_cho', {}, (r) => `Đã hủy ${fmt(r?.so_tin)} tin đang chờ`)}>Hủy toàn bộ tin đang chờ</button>
      </div>
    </div>
  );
}
