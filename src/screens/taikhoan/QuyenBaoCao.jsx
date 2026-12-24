// NEW - 3.242.0: QUẢN LÝ TÀI KHOẢN › thẻ "QUYỀN BÁO CÁO" (SQL 392 + 392b) — chỉ Quản trị
//   Mỗi người một hàng ô bấm: Tổng · Miền Bắc · Trung Tây Nguyên · TP.HCM · Đông Nam Bộ · Tây Nam Bộ · Online công ty · Online cửa hàng.
//   Chưa gán riêng → phạm vi MẶC ĐỊNH theo vai trò / chức danh (Quản trị, Điều phối = Tổng; "Trợ lý - <khu vực>" = khu vực đó;
//   "Sale cửa hàng" = 5 khu vực; tài khoản theo dõi đặc biệt = theo kênh được xem). Bấm ô = sửa nháp; "Lưu" mới ghi lên máy chủ.
//   Mỗi lần gán / gỡ / về mặc định đều ghi nhật ký (ai đổi, lúc nào, trước → sau). Máy chủ kiểm lại quyền ở mỗi lần mở báo cáo.
import { useEffect, useMemo, useState } from 'react';
import { sb } from '../../lib/supabase.js';
import { Sel } from '../../lib/ui.jsx';
import { IcRefresh, IcSearch } from '../../lib/icons.jsx';
import { useApp } from '../../App.jsx';
import './qbc.css';

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const kd = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]/g, '');
const gioNgay = (t) => (t ? new Date(t).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const COT = [
  ['TONG', 'Tổng', 'Toàn hệ thống'], ['KV:MB', 'Miền Bắc'], ['KV:TTN', 'Trung Tây Nguyên'], ['KV:HCM', 'TP.HCM'],
  ['KV:DNB', 'Đông Nam Bộ'], ['KV:TNB', 'Tây Nam Bộ'], ['ONL_CTY', 'Online công ty'], ['ONL_CH', 'Online cửa hàng'],
];
const TEN_PV = Object.fromEntries(COT.map(([k, t]) => [k, t]));
const VAI = { ADMIN: 'Quản trị', DIEU_PHOI: 'Điều phối', XEM_BAN: 'Xem hàng bán', CH: 'Cửa hàng', KHO: 'Kho' };
const NGUON = { bang: ['Gán riêng', 'rieng'], mac_dinh: ['Mặc định theo vai trò', 'md'], chuc_danh: ['Mặc định theo chức danh', 'md'], xb_quyen: ['Mặc định theo kênh được xem', 'md'], khong: ['Không có', 'md'] };
const tomTat = (pv) => (!pv?.length ? 'Không có quyền' : pv.includes('TONG') ? 'Toàn hệ thống' : pv.map((p) => TEN_PV[p] || p).join(' · '));
const giong = (a, b) => [...a].sort().join('|') === [...b].sort().join('|');

export default function QuyenBaoCao() {
  const { user, baoToast } = useApp();
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [lan, setLan] = useState(0);
  const [tim, setTim] = useState('');
  const [vai, setVai] = useState('');
  const [nguon, setNguon] = useState('');
  const [nhap, setNhap] = useState({});        // { ma: [pham_vi…] } — sửa chưa lưu
  const [luu, setLuu] = useState('');          // mã đang lưu
  const [moNk, setMoNk] = useState(false);

  useEffect(() => {
    let huy = false;
    setDang(true); setLoi('');
    sb.rpc('fn_bcq_lay', { p_token: user.token }).then(({ data, error }) => {
      if (huy) return;
      setDang(false);
      if (error) setLoi(/could not find|does not exist|PGRST202/i.test(error.message || '') ? 'Máy chủ chưa cập nhật (cần chạy SQL 392)' : error.message);
      else setD(data);
    });
    return () => { huy = true; };
  }, [user.token, lan]);

  const ds = d?.ds || [];
  const pvCua = (t) => nhap[t.ma] || t.hl?.pv || [];
  const loc = useMemo(() => {
    const q = kd(tim);
    return ds.filter((t) => (!q || kd(`${t.ten} ${t.ma} ${t.dn || ''} ${t.chuc_danh || ''}`).includes(q))
      && (!vai || t.vai_tro === vai) && (!nguon || (nguon === 'bang' ? t.hl?.nguon === 'bang' : t.hl?.nguon !== 'bang')));
  }, [ds, tim, vai, nguon]);
  const dem = useMemo(() => {
    const o = { rieng: 0, md: 0 };
    COT.forEach(([k]) => { o[k] = 0; });
    ds.forEach((t) => {
      if (!t.hoat_dong) return;
      const pv = t.hl?.pv || [];
      if (t.hl?.nguon === 'bang') o.rieng++; else o.md++;
      COT.forEach(([k]) => { if (pv.includes(k) || (k !== 'TONG' && pv.includes('TONG'))) o[k]++; });
    });
    return o;
  }, [ds]);
  const soNhap = Object.keys(nhap).length;

  const bam = (t, k) => {
    const cu = pvCua(t);
    const moi = cu.includes(k) ? cu.filter((x) => x !== k) : [...cu, k];
    setNhap((s) => {
      const n = { ...s };
      if (giong(moi, t.hl?.pv || [])) delete n[t.ma]; else n[t.ma] = moi;
      return n;
    });
  };
  const goi = async (t, fn, args, bao) => {
    setLuu(t.ma);
    const { data, error } = await sb.rpc(fn, { p_token: user.token, p_ma: t.ma, ...args });
    setLuu('');
    if (error) { baoToast('Lỗi: ' + error.message); return; }
    setD(data);
    setNhap((s) => { const n = { ...s }; delete n[t.ma]; return n; });
    baoToast(bao);
  };
  const luuDong = (t) => goi(t, 'fn_bcq_luu', { p_pham_vi: pvCua(t) }, `Đã lưu quyền báo cáo của ${t.ten}: ${tomTat(pvCua(t))}`);
  const veMacDinh = (t) => goi(t, 'fn_bcq_mac_dinh', {}, `${t.ten} đã về phạm vi mặc định`);

  return (
    <div className="qbc">
      {loi && <div className="odn-bao do">Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

      <div className="qbc-gioi">
        Quyền quyết định ai xem được phần nào trong <b>Báo cáo doanh thu &amp; hàng hóa</b>. <b>Tổng</b>: cả 3 phần, mọi khu vực, cả 2 nhóm Online.
        <b> Khu vực</b>: phần Hệ thống cửa hàng và Phân tích khu vực của khu vực đó (gồm đội sale đứng bán tại cửa hàng trong khu vực).
        <b> Online công ty</b> / <b>Online cửa hàng</b>: thẻ tương ứng trong phần Online. Chưa gán riêng thì dùng phạm vi mặc định theo vai trò và chức danh.
      </div>

      <div className="odn-kpi qbc-kpi">
        {COT.map(([k, t]) => (
          <div key={k} className="odn-k"><span>{k === 'TONG' ? 'Toàn hệ thống' : t}</span><b>{d ? fmt(dem[k]) : '…'}</b><em>{k === 'TONG' ? 'người' : 'người xem được'}</em></div>))}
        <div className="odn-k"><span>Gán riêng / mặc định</span><b>{d ? `${fmt(dem.rieng)} / ${fmt(dem.md)}` : '…'}</b><em>tài khoản đang dùng</em></div>
      </div>

      <div className="odn-loc">
        <label className="odn-tim"><IcSearch /><input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tên, tên đăng nhập, chức danh…" /></label>
        <Sel value={vai} onChange={setVai} options={[{ value: '', label: 'Mọi vai trò' }, ...['ADMIN', 'DIEU_PHOI', 'XEM_BAN'].map((v) => ({ value: v, label: VAI[v], sub: `${ds.filter((t) => t.vai_tro === v).length} tài khoản` }))]} />
        <Sel value={nguon} onChange={setNguon} options={[{ value: '', label: 'Gán riêng và mặc định' }, { value: 'bang', label: 'Chỉ gán riêng' }, { value: 'md', label: 'Chỉ mặc định' }]} />
        <span className="qbc-dem">{fmt(loc.length)} / {fmt(ds.length)} tài khoản</span>
        <button className="qbc-tai" onClick={() => { setNhap({}); setLan((x) => x + 1); }} disabled={dang}><IcRefresh /> {dang ? 'Đang tải…' : 'Tải lại'}</button>
      </div>

      {soNhap > 0 && <div className="qbc-nhap">Có {fmt(soNhap)} tài khoản đang sửa chưa lưu. Bấm <b>Lưu</b> ở từng dòng để ghi lên máy chủ.</div>}

      <div className="qbc-khung">
        <table className="qbc-bang">
          <thead>
            <tr>
              <th className="trai">Tài khoản</th>
              {COT.map(([k, t]) => <th key={k} className={k === 'TONG' ? 'tong' : k.startsWith('ONL') ? 'onl' : ''}>{t}</th>)}
              <th className="trai">Nguồn quyền</th>
              <th aria-label="Thao tác" />
            </tr>
          </thead>
          <tbody>
            {loc.map((t) => {
              const pv = pvCua(t), coTong = pv.includes('TONG'), sua = !!nhap[t.ma];
              const ng = NGUON[t.hl?.nguon] || NGUON.khong;
              return (
                <tr key={t.ma} className={(sua ? 'sua ' : '') + (t.hoat_dong ? '' : 'khoa')}>
                  <td className="trai">
                    <b>{t.ten}</b>
                    <small>{[t.dn || t.ma, VAI[t.vai_tro] || t.vai_tro, t.chuc_danh].filter(Boolean).join(' · ')}{t.hoat_dong ? '' : ' · đã khoá'}</small>
                  </td>
                  {COT.map(([k, tc]) => {
                    const on = pv.includes(k), ngam = !on && coTong && k !== 'TONG';
                    return (
                      <td key={k}>
                        <button type="button" className={'qbc-o' + (on ? ' on' : '') + (ngam ? ' ngam' : '')} aria-pressed={on}
                          aria-label={`${tc} — ${t.ten}`} title={ngam ? 'Đã gồm trong quyền Tổng' : tc} disabled={luu === t.ma} onClick={() => bam(t, k)}>
                          {(on || ngam) && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l2.9 2.9 6.1-6.6" /></svg>}
                        </button>
                      </td>);
                  })}
                  <td className="trai">
                    <span className={'qbc-nguon ' + (sua ? 'nhap' : ng[1])}>{sua ? 'Đang sửa' : ng[0]}</span>
                    <small>{sua ? tomTat(pv) : t.sua_luc ? `${gioNgay(t.sua_luc)}${t.sua_boi ? ' · ' + t.sua_boi : ''}` : tomTat(pv)}</small>
                  </td>
                  <td className="qbc-nut">
                    {sua && <><button className="qbc-luu" onClick={() => luuDong(t)} disabled={luu === t.ma}>{luu === t.ma ? 'Đang lưu…' : 'Lưu'}</button>
                      <button className="qbc-huy" onClick={() => setNhap((s) => { const n = { ...s }; delete n[t.ma]; return n; })}>Huỷ</button></>}
                    {!sua && t.hl?.nguon === 'bang' && <button className="qbc-huy" onClick={() => veMacDinh(t)} disabled={luu === t.ma} title="Bỏ gán riêng, dùng phạm vi mặc định theo vai trò / chức danh">Về mặc định</button>}
                  </td>
                </tr>);
            })}
            {d && !loc.length && <tr><td colSpan={COT.length + 3} className="qbc-trong">Không có tài khoản khớp bộ lọc.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="qbc-ghi">Gỡ hết ô của một tài khoản rồi Lưu = tài khoản đó không xem được báo cáo nào (kể cả Quản trị, Điều phối). Ô có dấu nhạt là đã gồm trong quyền Tổng.</p>

      <section className="qbc-nk">
        <button className="qbc-nk-dau" onClick={() => setMoNk((x) => !x)} aria-expanded={moNk}>
          Nhật ký thay đổi quyền <em>{fmt(d?.nk?.length || 0)} lần gần nhất</em><span>{moNk ? 'Thu gọn' : 'Xem'}</span>
        </button>
        {moNk && (
          <div className="qbc-khung">
            <table className="qbc-bang nk">
              <thead><tr><th className="trai">Lúc</th><th className="trai">Tài khoản</th><th className="trai">Trước</th><th className="trai">Sau</th><th className="trai">Người đổi</th></tr></thead>
              <tbody>
                {(d?.nk || []).map((x, i) => (
                  <tr key={i}>
                    <td className="trai">{gioNgay(x.luc)}</td>
                    <td className="trai"><b>{x.ten || x.ma}</b></td>
                    <td className="trai">{tomTat(x.cu)}</td>
                    <td className="trai">{(x.moi || [])[0] === '(mặc định)' ? 'Về mặc định: ' + tomTat(x.moi.slice(1)) : tomTat(x.moi)}</td>
                    <td className="trai">{x.ten_nguoi || x.nguoi}</td>
                  </tr>))}
                {!d?.nk?.length && <tr><td colSpan={5} className="qbc-trong">Chưa có thay đổi nào.</td></tr>}
              </tbody>
            </table>
          </div>)}
      </section>
    </div>
  );
}
