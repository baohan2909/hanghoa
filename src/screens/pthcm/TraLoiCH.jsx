// NEW - 3.240.x: phía CỬA HÀNG — "Báo cáo nhanh hôm nay" (SQL 388 · Edge pt-cau-hoi)
//   Mỗi màn 1 câu hỏi chữ lớn + chip bấm nhanh + nút micro tròn giữa đáy: bấm để nói, bấm lần nữa để dừng.
//   Chữ: src/lib/sttGiong.js (Web Speech, đã xử lý lỗi Safari iPhone). Đồng thời ghi âm (MediaRecorder) làm bản lưu:
//   mỗi lượt nói 1 tệp, tải lên NGAY khi dừng qua Edge (kho riêng tư); mất mạng -> giữ IndexedDB, tự gửi lại.
//   Lưu nháp tự động (máy + máy chủ, mỗi câu 1 lần gọi nhỏ). Màn cuối xem lại toàn bộ, sửa chữ, "Gửi báo cáo".
//   Trạng thái từng câu: Đã ghi · Đã gửi · Đã chuyển chữ · Đã tổng hợp.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../App.jsx';
import { Sel } from '../../lib/ui.jsx';
import { useGiong } from '../../lib/sttGiong.js';
import { useGhiAm } from './ch/ghiAm.js';
import SongAm from './ch/SongAm.jsx';
import { rpc, loiChu, taiGhiAm, tongHopAI, hangDoi, maMoi, TT_TEN, nhanCau, ngayDai, gioPhut, dongHo, coTraLoi } from './ch/goi.js';
import './ch.css';

const LS_NHAP = (id) => 'ptch_nhap_' + id;
const docNhap = (id) => { try { return JSON.parse(localStorage.getItem(LS_NHAP(id)) || '{}'); } catch { return {}; } };
const LS_CHI_CHU = 'ptch_chi_chu';

const IcMic = () => (<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></svg>);
const IcDung = () => (<svg width="26" height="26" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" /></svg>);
const IcTrai = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>);
const IcPhai = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>);
const IcDs = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>);

function Vong({ xong, tong }) {
  const r = 24, cv = 2 * Math.PI * r, p = tong ? xong / tong : 0;
  return (
    <svg className="ptch-vong" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <defs><linearGradient id="ptchVg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1E5F63" /><stop offset="1" stopColor="#3FB6A8" /></linearGradient></defs>
      <circle cx="32" cy="32" r={r} fill="none" stroke="#E6EEED" strokeWidth="6" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="url(#ptchVg)" strokeWidth="6" strokeLinecap="round"
        strokeDasharray={`${cv * p} ${cv}`} transform="rotate(-90 32 32)" />
      <text x="32" y="36.5" textAnchor="middle" className="ptch-vong-so">{xong}/{tong}</text>
    </svg>
  );
}

export default function TraLoiCH() {
  const { user, baoToast } = useApp();
  const ql = ['ADMIN', 'DIEU_PHOI'].includes(user?.vai_tro);
  const [xemMa, setXemMa] = useState('');
  const [dsCh, setDsCh] = useState([]);
  const [d, setD] = useState(null);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState('');
  const [man, setMan] = useState('dau');
  const [i, setI] = useState(0);
  const [nhap, setNhap] = useState({});
  const [tt, setTt] = useState({});
  const [cho, setCho] = useState({});
  const [daTai, setDaTai] = useState({});   // số tệp đã tải lên trong lần mở này
  const [mang, setMang] = useState(typeof navigator === 'undefined' || navigator.onLine !== false);
  const [guiDang, setGuiDang] = useState(false);
  const [noi, setNoi] = useState(null);
  const [giay, setGiay] = useState(0);
  const [canh, setCanh] = useState('');
  const nhapRef = useRef({}); nhapRef.current = nhap;
  const dRef = useRef(null); dRef.current = d;
  const noiRef = useRef(null);
  const oRef = useRef(null);
  const dichRef = useRef(null);      // câu đang nhận chữ (giữ cả sau khi dừng để nhận chữ đến muộn)
  const henLuu = useRef({});
  const dayDang = useRef(false);
  const chiChu = useRef(typeof localStorage !== 'undefined' && localStorage.getItem(LS_CHI_CHU) === '1');
  const ghi = useGhiAm();
  const ghiRef = useRef(ghi); ghiRef.current = ghi;
  const baoRef = useRef(baoToast); baoRef.current = baoToast;   // hàm báo có thể đổi mỗi lần vẽ -> dùng qua ref

  // ---------- tải ----------
  const tai = useCallback(async (im) => {
    if (!im) setDangTai(true);
    try {
      const r = await rpc('fn_pt_ch_hom_nay', { p_token: user.token, p_ma_ch: ql ? (xemMa || null) : null });
      setD(r); setLoi('');
      if (r?.co) {
        const goc = docNhap(r.bo.id);
        const n = {}, t = {};
        for (const c of r.cau || []) {
          const sv = { v: c.tl?.van_ban || '', c: c.tl?.chon || [], g: c.tl?.giay || 0, ban: false };
          const l = goc[c.id];
          n[c.id] = l && l.ban ? l : (im && nhapRef.current[c.id]?.ban ? nhapRef.current[c.id] : sv);
          if (c.tl) t[c.id] = c.tl.trang_thai;
        }
        setNhap(n); setTt(t);
        if (!im) {
          setMan(r.bo.trang_thai === 'xong' ? 'xong' : 'dau');
          const k = (r.cau || []).findIndex((c) => !coTraLoi(n[c.id]));
          setI(k >= 0 ? k : 0);
        }
      }
    } catch (e) { if (!im) setLoi(loiChu(e)); }
    setDangTai(false);
  }, [user.token, ql, xemMa]);
  useEffect(() => { tai(false); }, [tai]);
  useEffect(() => {
    if (!ql) return;
    rpc('fn_pt_ch_ds', { p_token: user.token, p_kv: 'HCM' }).then((r) => setDsCh(r?.ds || [])).catch(() => {});   // NEW - SQL 399: mã khu vực mới
  }, [ql, user.token]);

  // nháp trên máy
  useEffect(() => {
    if (!d?.co || d.chi_xem) return;
    try { localStorage.setItem(LS_NHAP(d.bo.id), JSON.stringify(nhap)); } catch { /* */ }
  }, [nhap, d]);

  // ---------- lưu lên máy chủ (mỗi câu 1 lần gọi nhỏ) ----------
  const luuCau = useCallback(async (id) => {
    const dd = dRef.current;
    if (!dd?.co || dd.chi_xem) return true;
    const x = nhapRef.current[id];
    if (!x || !x.ban) return true;
    const luc = x.luc;
    try {
      const r = await rpc('fn_pt_ch_luu', { p_token: user.token, p_cau_id: id, p_van_ban: x.v || '', p_chon: x.c || [], p_giay: x.g || 0 });
      setNhap((s) => (s[id] && s[id].luc === luc ? { ...s, [id]: { ...s[id], ban: false } } : s));
      if (r?.trang_thai) setTt((s) => ({ ...s, [id]: r.trang_thai }));
      setMang(true);
      return true;
    } catch (e) {
      if (e.mang) setMang(false); else baoRef.current(e.message);
      return false;
    }
  }, [user.token]);
  const henLuuCau = useCallback((id, ms = 1500) => {
    clearTimeout(henLuu.current[id]);
    henLuu.current[id] = setTimeout(() => luuCau(id), ms);
  }, [luuCau]);
  const sua = useCallback((id, ch) => {
    setNhap((s) => ({ ...s, [id]: { v: '', c: [], g: 0, ...(s[id] || {}), ...ch, ban: true, luc: Date.now() } }));
    henLuuCau(id);
  }, [henLuuCau]);

  // ---------- hàng đợi ghi âm ----------
  const dayHangDoi = useCallback(async () => {
    if (dayDang.current) return;
    dayDang.current = true;
    try {
      const ds = await hangDoi.tat();
      const dem = {};
      for (const x of ds) {
        try {
          const r = await taiGhiAm({ token: user.token, cau_id: x.cau_id, ma: x.ma, giay: x.giay, blob: x.blob, mime: x.mime });
          await hangDoi.xoa(x.ma);
          if (r?.trang_thai) setTt((s) => ({ ...s, [x.cau_id]: r.trang_thai }));
          setDaTai((s) => ({ ...s, [x.cau_id]: (s[x.cau_id] || 0) + 1 }));
          setMang(true);
        } catch (e) {
          if (e.mang) { setMang(false); dem[x.cau_id] = (dem[x.cau_id] || 0) + 1; continue; }
          await hangDoi.xoa(x.ma);
          baoRef.current('Ghi âm không gửi được: ' + e.message);
        }
      }
      setCho(dem);
    } finally { dayDang.current = false; }
  }, [user.token]);

  // gửi lại định kỳ + khi có mạng
  useEffect(() => {
    if (!d?.co || d.chi_xem) return undefined;
    const dong = () => {
      dayHangDoi();
      Object.entries(nhapRef.current).forEach(([id, x]) => { if (x?.ban && dichRef.current !== Number(id)) luuCau(Number(id)); });
    };
    hangDoi.tat().then((ds) => { if (ds.length) dong(); });
    const t = setInterval(dong, 15000);
    const on = () => { setMang(true); dong(); };
    const off = () => setMang(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { clearInterval(t); window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [d?.co, d?.chi_xem, d?.bo?.id, dayHangDoi, luuCau]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- nói ----------
  const g = useGiong({
    layNhap: () => nhapRef.current[dichRef.current]?.v || '',
    datNhap: (t) => { const id = dichRef.current; if (id) sua(id, { v: t }); },
    bao: (m) => {
      if (/micro/i.test(m) && ghiRef.current.dang && !chiChu.current) {
        chiChu.current = true;
        try { localStorage.setItem(LS_CHI_CHU, '1'); } catch { /* */ }
        baoToast('Máy này không cho vừa ghi âm vừa nhận chữ — bản ghi âm lần này vẫn được lưu; từ lần sau chỉ nhận chữ');
        return;
      }
      baoToast(m);
    },
  });
  const gRef = useRef(g); gRef.current = g;

  const dungNoi = useCallback(async () => {
    const v = noiRef.current;
    if (!v) return;
    noiRef.current = null; setNoi(null); setCanh('');
    if (gRef.current.nghe) gRef.current.dung();
    const kq = await ghiRef.current.dung();
    const s = Math.max(1, Math.round((Date.now() - v.t0) / 1000));
    setNhap((x) => ({ ...x, [v.id]: { v: '', c: [], ...(x[v.id] || {}), g: (x[v.id]?.g || 0) + s, ban: true, luc: Date.now() } }));
    henLuuCau(v.id, 1800);   // chờ chữ chốt (Android chốt sau ~1,5 giây)
    if (kq?.blob && kq.blob.size > 800 && dRef.current?.co) {
      const x = { ma: maMoi(), cau_id: v.id, bo_id: dRef.current.bo.id, blob: kq.blob, mime: kq.mime, giay: kq.giay, luc: Date.now() };
      await hangDoi.them(x);
      setCho((c) => ({ ...c, [v.id]: (c[v.id] || 0) + 1 }));
      dayHangDoi();
    }
  }, [henLuuCau, dayHangDoi]);

  const cau = d?.cau || [];
  const cauHien = cau[i];

  const bamMic = async () => {
    if (d?.chi_xem) { baoToast('Chế độ xem trước — không ghi âm, không lưu'); return; }
    if (noiRef.current) { await dungNoi(); return; }
    if (!cauHien) return;
    const v = { id: cauHien.id, t0: Date.now() };
    noiRef.current = v; dichRef.current = v.id; setNoi(v); setGiay(0); setCanh('');
    setTimeout(() => { try { oRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* */ } }, 60);
    let coAm = false;
    const hua = !chiChu.current && ghi.co
      ? ghi.batDau().then((ok) => { coAm = ok; return ok; }).catch((e) => {
        baoToast(/NotAllowed|Permission|denied/i.test(`${e?.name} ${e?.message}`)
          ? 'Chưa cho phép dùng micro — bật quyền micro cho trang này rồi bấm lại'
          : 'Không mở được ghi âm — vẫn nhận chữ bình thường');
        return false;
      })
      : Promise.resolve(false);
    if (g.co) g.bam();
    await hua;
    if (!g.co && !coAm) {
      noiRef.current = null; setNoi(null);
      baoToast('Máy này chưa hỗ trợ nói — anh chị gõ câu trả lời vào ô bên trên');
    } else if (!g.co) setCanh('Trình duyệt chưa chuyển giọng nói thành chữ — ghi âm vẫn được lưu, anh chị gõ thêm ý chính vào ô.');
  };

  // đồng hồ
  useEffect(() => {
    if (!noi) return undefined;
    const t = setInterval(() => setGiay(Math.round((Date.now() - noi.t0) / 1000)), 250);
    return () => clearInterval(t);
  }, [noi]);
  // nhận chữ tự dừng (im lặng lâu / lỗi): còn ghi âm thì báo, không ghi âm thì kết thúc lượt
  const ngheTruoc = useRef(false);
  useEffect(() => {
    if (ngheTruoc.current && !g.nghe && noiRef.current) {
      if (ghi.dang) setCanh('Nhận chữ đã dừng — ghi âm vẫn tiếp tục. Bấm micro để kết thúc.');
      else dungNoi();
    }
    ngheTruoc.current = g.nghe;
  }, [g.nghe, ghi.dang, dungNoi]);
  useEffect(() => {
    if (g.canh && noi) setCanh('Micro chưa nhận được chữ — anh chị có thể dùng nút micro trên bàn phím để đọc chính tả vào ô trả lời.');
  }, [g.canh, noi]);
  // rời trang / khoá máy: dừng nói
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'hidden' && noiRef.current) dungNoi(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [dungNoi]);

  // ---------- điều hướng ----------
  const den = async (k, m = 'cau') => {
    if (noiRef.current) await dungNoi();
    if (cauHien) { clearTimeout(henLuu.current[cauHien.id]); luuCau(cauHien.id); }
    setI(Math.max(0, Math.min(cau.length - 1, k))); setMan(m);
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* */ }
  };
  const moXemLai = async () => {
    if (noiRef.current) await dungNoi();
    if (cauHien) luuCau(cauHien.id);
    setMan('xem');
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* */ }
  };

  // ---------- trạng thái ----------
  const soXong = useMemo(() => cau.filter((c) => coTraLoi(nhap[c.id])).length, [cau, nhap]);
  const thieuBB = useMemo(() => cau.filter((c) => c.bat_buoc && !coTraLoi(nhap[c.id])), [cau, nhap]);
  const ttCau = (id) => {
    const x = nhap[id];
    if ((x && x.ban) || cho[id]) return coTraLoi(x) || cho[id] ? 'da_ghi' : 'chua';
    const s = tt[id];
    if (!s || (s === 'da_ghi' && !coTraLoi(x))) return coTraLoi(x) ? 'da_ghi' : 'chua';
    return s;
  };
  const daGui = d?.bo?.trang_thai === 'xong';
  const suaSauGui = daGui && Object.values(nhap).some((x) => x?.luc && d.bo.gui_luc && x.luc > Date.parse(d.bo.gui_luc));

  // ---------- gửi ----------
  const gui = async () => {
    if (noiRef.current) await dungNoi();
    cau.forEach((c) => clearTimeout(henLuu.current[c.id]));
    if (thieuBB.length) {
      baoToast(`Còn ${thieuBB.length} câu bắt buộc chưa trả lời`);
      setMan('xem'); return;
    }
    setGuiDang(true);
    const ok = await Promise.all(cau.map((c) => luuCau(c.id)));
    if (ok.some((x) => !x)) {
      setGuiDang(false);
      baoToast('Chưa lưu được câu trả lời lên máy chủ — kiểm tra mạng rồi bấm gửi lại');
      return;
    }
    try {
      const r = await rpc('fn_pt_ch_gui', { p_token: user.token, p_bo_id: d.bo.id });
      setD((x) => ({ ...x, bo: { ...x.bo, trang_thai: 'xong', tom_tat: r.tom_tat, diem: r.diem, gui_luc: r.luc, xong_luc: x.bo.xong_luc || r.luc } }));
      setTt((s) => { const m = { ...s }; cau.forEach((c) => { if (coTraLoi(nhapRef.current[c.id]) || m[c.id]) m[c.id] = 'da_tong_hop'; }); return m; });
      setNhap((s) => { const m = {}; Object.entries(s).forEach(([k, x]) => { m[k] = { ...x, luc: null }; }); return m; });
      setMan('xong');
      baoToast('Đã gửi báo cáo ngày của cửa hàng');
      tongHopAI({ token: user.token, bo_id: d.bo.id });
      setTimeout(() => tai(true), 40000);
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* */ }
    } catch (e) { baoToast(e.message); }
    setGuiDang(false);
  };

  // ---------- giao diện ----------
  const chipBam = (c, t) => {
    if (d?.chi_xem) return;
    const x = nhap[c.id]?.c || [];
    sua(c.id, { c: x.includes(t) ? x.filter((y) => y !== t) : [...x, t] });
  };
  const nhanTT = (id) => { const s = ttCau(id); return <span className={'ptch-tt ' + s}>{TT_TEN[s]}</span>; };
  const theTH = (c) => (
    <span className={'ptch-th' + (c.tinh_huong === 'su_co' || c.tinh_huong === 'giam_manh' ? ' canh' : c.tinh_huong === 'tang_manh' ? ' tot' : '')}>{nhanCau(c)}</span>
  );

  const dauGon = () => (
    <section className="ptch-dau gon">
      <div className="ptch-dau-chu">
        <span className="ptch-dau-nhan">Báo cáo nhanh hôm nay</span>
        <h1>{d.bo.ten_ch}</h1>
      </div>
      <span className="ptch-dau-so"><b>{soXong}/{cau.length}</b>{cau.length - soXong > 0 ? `còn ${cau.length - soXong} câu` : 'đã đủ'}</span>
    </section>
  );

  const dauThe = () => (
    <section className="ptch-dau">
      <div className="ptch-dau-chu">
        <span className="ptch-dau-nhan">Báo cáo nhanh hôm nay</span>
        <h1>{d.bo.ten_ch}</h1>
        <small>{ngayDai(d.bo.ngay)} · số liệu bán ngày {String(d.bo.so_lieu?.ngay_so_lieu || '').slice(8, 10)}/{String(d.bo.so_lieu?.ngay_so_lieu || '').slice(5, 7)}</small>
        <div className="ptch-dau-hang">
          {daGui ? <span className="ptch-tt da_tong_hop">Đã gửi lúc {gioPhut(d.bo.gui_luc)}</span>
            : <span className="ptch-con">{cau.length - soXong > 0 ? `Còn ${cau.length - soXong} câu` : 'Đã trả lời đủ'}</span>}
          {Object.values(cho).reduce((a, b) => a + b, 0) > 0 && <span className="ptch-tt da_ghi">{Object.values(cho).reduce((a, b) => a + b, 0)} ghi âm chờ gửi</span>}
        </div>
      </div>
      <Vong xong={soXong} tong={cau.length} />
    </section>
  );

  const manDau = () => (
    <section className="ptch-the ptch-mo">
      <h2>{soXong ? 'Tiếp tục trả lời' : 'Bắt đầu trả lời'}</h2>
      <p>Hôm nay có <b>{cau.length} câu hỏi</b> dựa trên số liệu bán hàng hôm qua của cửa hàng. Mỗi câu có thể <b>bấm micro để nói</b>, chọn nhanh các ý gợi ý, hoặc gõ chữ. Câu trả lời được lưu tự động.</p>
      <ol className="ptch-mo-ds">
        {cau.map((c, k) => (
          <li key={c.id}>
            <button onClick={() => den(k)}>
              <span className="ptch-mo-stt">{k + 1}</span>
              <span className="ptch-mo-nd"><b>{nhanCau(c)}</b>{c.bat_buoc ? '' : ' · không bắt buộc'}</span>
              {nhanTT(c.id)}
            </button>
          </li>
        ))}
      </ol>
      <button className="ptch-nut-lon" onClick={() => den(Math.max(0, cau.findIndex((c) => !coTraLoi(nhap[c.id]))))}>
        {soXong ? 'Tiếp tục' : 'Bắt đầu'}
      </button>
    </section>
  );

  const manCau = () => {
    const c = cauHien;
    if (!c) return null;
    const x = nhap[c.id] || { v: '', c: [] };
    const dangNoiCau = noi?.id === c.id;
    return (
      <>
        <nav className="ptch-cham" aria-label="Các câu hỏi">
          {cau.map((y, k) => (
            <button key={y.id} className={(k === i ? 'on ' : '') + (coTraLoi(nhap[y.id]) ? 'xong' : '')} onClick={() => den(k)} aria-label={`Câu ${k + 1}`} />
          ))}
        </nav>
        <section className="ptch-the ptch-cau">
          <div className="ptch-cau-dau">
            <span className="ptch-cau-so">Câu {i + 1}/{cau.length}</span>
            {theTH(c)}
            {c.bat_buoc && <span className="ptch-bb">Bắt buộc</span>}
          </div>
          <p className={'ptch-cau-chu' + ((c.cau_hoi || '').length > 190 ? ' dai' : '')}>{c.cau_hoi}</p>
          <div className="ptch-chip-hang" role="group" aria-label="Gợi ý trả lời nhanh">
            {(c.goi_y || []).map((gy) => (
              <button key={gy.t} className={'ptch-chip' + (x.c?.includes(gy.t) ? ' on' : '')} onClick={() => chipBam(c, gy.t)} aria-pressed={x.c?.includes(gy.t)}>{gy.t}</button>
            ))}
          </div>
          <textarea ref={oRef} className={'ptch-o' + (dangNoiCau ? ' dang' : '')} value={x.v || ''} readOnly={dangNoiCau || d.chi_xem}
            placeholder={dangNoiCau ? 'Đang nghe… chữ sẽ hiện dần tại đây' : 'Bấm micro để nói, hoặc gõ câu trả lời tại đây'}
            onChange={(e) => sua(c.id, { v: e.target.value })} onBlur={() => luuCau(c.id)} rows={4} />
          <div className="ptch-cau-chan">
            {nhanTT(c.id)}
            <span>{(() => { const n = (c.tl?.so_tep || 0) + (daTai[c.id] || 0) + (cho[c.id] || 0); return n > 0 ? `${n} bản ghi âm${cho[c.id] ? ` (${cho[c.id]} chờ gửi)` : ''}` : 'Chưa có ghi âm'; })()}{x.g ? ` · ${dongHo(x.g)} nói` : ''}</span>
          </div>
        </section>
        <div className="ptch-dock">
          {noi && (
            <div className="ptch-nghe" role="status">
              <span className="ptch-nghe-cham" />
              <span className="ptch-nghe-gio">{dongHo(giay)}</span>
              <SongAm an={ghi.an} dang={!!noi} />
              <span className="ptch-nghe-chu">{ghi.dang ? 'Đang ghi âm' : 'Đang nghe'}</span>
              <p className="ptch-nghe-dan">{(() => { const v = (nhap[noi.id]?.v || '').trim(); return v ? (v.length > 120 ? '…' + v.slice(-120) : v) : 'Mời anh chị nói, chữ sẽ hiện dần tại đây…'; })()}</p>
            </div>
          )}
          {canh && <div className="ptch-canh">{canh}</div>}
          <div className="ptch-dock-hang">
            <button className="ptch-tron" onClick={() => den(i - 1)} disabled={i === 0} aria-label="Câu trước"><IcTrai /><small>Câu trước</small></button>
            <button className={'ptch-mic' + (noi ? ' dang' : '')} onClick={bamMic} aria-label={noi ? 'Dừng nói' : 'Bấm để nói'}>
              {noi ? <IcDung /> : <IcMic />}
            </button>
            {i < cau.length - 1
              ? <button className="ptch-tron" onClick={() => den(i + 1)} aria-label="Câu sau"><IcPhai /><small>Câu sau</small></button>
              : <button className="ptch-tron chinh" onClick={moXemLai} aria-label="Xem lại"><IcDs /><small>Xem lại</small></button>}
          </div>
          <div className="ptch-mic-nhan">{noi ? 'Bấm lần nữa để dừng' : 'Bấm để nói'}</div>
        </div>
      </>
    );
  };

  const manXem = () => (
    <>
      <section className="ptch-the ptch-xl-dau">
        <h2>Xem lại câu trả lời</h2>
        <p>{thieuBB.length ? `Còn ${thieuBB.length} câu bắt buộc chưa trả lời — bấm vào câu để trả lời.` : 'Các câu bắt buộc đã đủ. Có thể sửa chữ trực tiếp trước khi gửi.'}</p>
      </section>
      {cau.map((c, k) => {
        const x = nhap[c.id] || { v: '', c: [] };
        const thieu = c.bat_buoc && !coTraLoi(x);
        return (
          <section key={c.id} className={'ptch-the ptch-xl' + (thieu ? ' thieu' : '')}>
            <div className="ptch-cau-dau">
              <span className="ptch-cau-so">Câu {k + 1}</span>{theTH(c)}{nhanTT(c.id)}
            </div>
            <p className="ptch-xl-hoi">{c.cau_hoi}</p>
            {x.c?.length > 0 && <div className="ptch-chip-hang nho">{x.c.map((t) => <span key={t} className="ptch-chip on nho">{t}</span>)}</div>}
            <textarea className="ptch-o nho" value={x.v || ''} readOnly={d.chi_xem} rows={3}
              placeholder={thieu ? 'Chưa trả lời — gõ tại đây hoặc bấm "Trả lời bằng giọng nói"' : 'Không có ghi chú bằng chữ'}
              onChange={(e) => sua(c.id, { v: e.target.value })} onBlur={() => luuCau(c.id)} />
            <button className="ptch-lien" onClick={() => den(k)}>Trả lời bằng giọng nói</button>
          </section>
        );
      })}
      <div className="ptch-gui">
        {suaSauGui && <div className="ptch-canh">Có thay đổi sau khi gửi — bấm gửi lại để cập nhật báo cáo.</div>}
        <button className="ptch-nut-lon" onClick={gui} disabled={guiDang || d.chi_xem || (daGui && !suaSauGui)}>
          {guiDang ? 'Đang gửi…' : daGui ? (suaSauGui ? 'Gửi lại báo cáo' : 'Đã gửi báo cáo') : 'Gửi báo cáo'}
        </button>
        <button className="ptch-lien" onClick={() => den(0)}>Quay lại câu 1</button>
      </div>
    </>
  );

  const manXong = () => {
    const t = d.bo.tom_tat || {};
    return (
      <>
        <section className="ptch-the ptch-bc">
          <div className="ptch-bc-dau">
            <h2>{t.tieu_de || 'Báo cáo ngày của cửa hàng'}</h2>
            <span>{t.nguon === 'AI' ? 'AI tổng hợp' : 'Tổng hợp theo luật'} · gửi lúc {gioPhut(d.bo.gui_luc)}{d.bo.diem != null ? ` · mức đầy đủ ${Math.round(d.bo.diem)}%` : ''}</span>
          </div>
          <ol className="ptch-bc-dong">{(t.dong || []).map((x, k) => <li key={k}>{x}</li>)}</ol>
          {t.y?.length > 0 && (<div className="ptch-bc-khoi canh"><b>Ý quan trọng</b><ul>{t.y.map((x, k) => <li key={k}>{x}</li>)}</ul></div>)}
          <div className="ptch-bc-khoi"><b>Việc cần hỗ trợ</b>
            {t.ho_tro?.length ? <ul>{t.ho_tro.map((x, k) => <li key={k}>{x}</li>)}</ul> : <p>Cửa hàng không đề nghị hỗ trợ.</p>}
          </div>
        </section>
        {suaSauGui && <div className="ptch-canh">Có thay đổi sau khi gửi — mở "Xem lại" và bấm gửi lại để cập nhật báo cáo.</div>}
        <div className="ptch-gui">
          <button className="ptch-nut-phu" onClick={() => setMan('xem')}>Xem lại và sửa câu trả lời</button>
        </div>
      </>
    );
  };

  return (
    <div className="ptch ptch-ch">
      {ql && (
        <div className="ptch-xem-truoc">
          <span>Xem trước màn cửa hàng (chỉ xem)</span>
          <Sel value={xemMa} onChange={setXemMa} timKiem placeholder="Chọn cửa hàng"
            options={[{ value: '', label: 'Chọn cửa hàng' }, ...dsCh.map((c) => ({ value: c.ma, label: c.ten, sub: c.ma }))]} />
        </div>
      )}
      {!mang && <div className="ptch-mang">Đang mất kết nối — câu trả lời và ghi âm được giữ trên máy, sẽ tự gửi khi có mạng.</div>}
      {dangTai ? <div className="ptch-trong">Đang tải bộ câu hỏi hôm nay…</div>
        : loi ? <div className="ptch-trong loi">Không tải được: {loi}<button className="ptch-nut-phu" onClick={() => tai(false)}>Thử lại</button></div>
        : !d?.co ? <div className="ptch-trong"><b>Báo cáo nhanh hôm nay</b><span>{d?.ly_do || 'Hôm nay cửa hàng chưa có bộ câu hỏi.'}</span></div>
        : (
          <>
            {man === 'cau' ? dauGon() : dauThe()}
            {d.chi_xem && <div className="ptch-canh">Đang xem trước bộ câu hỏi của cửa hàng — không lưu, không gửi.</div>}
            {d.bo.trang_thai === 'qua_han' && <div className="ptch-canh">Bộ câu hỏi đã quá hạn trả lời.</div>}
            {man === 'dau' && manDau()}
            {man === 'cau' && manCau()}
            {man === 'xem' && manXem()}
            {man === 'xong' && manXong()}
          </>
        )}
    </div>
  );
}
