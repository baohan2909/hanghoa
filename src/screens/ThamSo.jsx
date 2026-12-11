import { useEffect, useState, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { IcGear, IcCheck, IcShield, IcSearch, IcTool } from '../lib/icons.jsx';
import { useApp } from '../App.jsx';
import { BanTinCaiDat } from '../lib/BanTin.jsx';
import { BaoTriCaiDat } from '../lib/BaoTri.jsx';
const XemBan = lazy(() => import('./XemBan.jsx'));   // NEW - 3.176 xem trước giao diện Theo dõi hàng bán

// NEW - 3.188.0: làm lại màn Tham số — 4 thẻ (Phát hành · Bảo trì & bản tin · Tham số hệ thống · Tài khoản),
//   dải tóm tắt trên cùng, tham số chia nhóm nghiệp vụ có tên dễ đọc, ô nhập theo đúng kiểu (số / bật-tắt / chữ / JSON),
//   giá trị bí mật (token) ẩn mặc định. KHÔNG đổi giá trị nào — vẫn lưu qua fn_luu_tham_so như cũ.
const NHOM = [
  { ten: 'Gợi ý chia hàng', mo: 'Công thức tính đề nghị cho từng cửa hàng', keys: ['k_shrinkage', 'z_an_toan', 'he_so_hang_moi',
      'nguong_hang_moi_ngay', 'nguong_du_lieu_day', 'min_display', 'cua_so_gan_ngay', 'cua_so_xa_ngay', 'kho_san_nguong', 'kho_san_toi_da'] },
  { ten: 'Ưu tiên khi kho thiếu', mo: 'Trọng số chia khi kho không đủ cho mọi cửa hàng', keys: ['w_het_hang', 'w_thu_tu', 'w_toc_do', 'w_nhom_ch'] },
  { ten: 'Lịch và thời gian', mo: 'Giờ chốt, chu kỳ, lịch tự động', keys: ['gio_chot_de_nghi', 'ngay_goc_chu_ky', 'phut_giu_hang',
      'lich_tu_dong', 'lich_tu_dong_so_ngay', 'lich_tu_dong_lan_cuoi'] },
  { ten: 'Đội sale và Online', mo: 'Làm tròn, gợi ý thùng, chia kho online', keys: ['ds_an_non_vai_sale', 'ds_lam_tron', 'thung_goi_y', 'chia_online'] },
  { ten: 'Kho và tồn', mo: 'Mã kho tổng, hàng đã hứa xuất, đối chiếu tồn', keys: ['kho_tong_ma', 'ton_cam_ket', 'ton_doi_chieu', 'rt_nguong_gia'] },
  { ten: 'Odoo', mo: 'File xuất và kết nối Odoo', keys: ['odoo_mapping', 'odoo_api', 'odoo_pk'] },
  { ten: 'SIÊU TRÍ TUỆ và Đấu trường', mo: 'Cấu hình AI và trò chơi', keys: ['ai', 'ai_hoc', 'thi_uu_tien_moi'] },
  { ten: 'Telegram', mo: 'Bot và nhóm nhận báo', keys: ['tg_bot_token', 'tg_chat_id', 'tg_wm_ban'] },
];
const TEN_THEM = {   // tên dễ đọc cho tham số chưa có mô tả trong máy chủ
  lich_tu_dong: 'Lịch đề nghị tự động: 1 = bật, 0 = tắt',
  lich_tu_dong_so_ngay: 'Lịch tự động: số ngày sinh trước',
  lich_tu_dong_lan_cuoi: 'Lịch tự động: lần chạy gần nhất (máy chủ tự ghi)',
  rt_nguong_gia: 'Ngưỡng giá (từ / đến) — bật = áp dụng',
};
const BI_MAT = (key) => /token|secret|khoa_api|api_key/i.test(key);
const THE = [['ph', 'Phát hành'], ['bt', 'Bảo trì và bản tin'], ['ts', 'Tham số hệ thống'], ['tk', 'Tài khoản']];
const LS_THE = 'ns_ts_the_v1';

const soBan = (v) => String(v || '').split('.').map((x) => parseInt(x, 10) || 0);
const moiHon = (a, b) => { const x = soBan(a), y = soBan(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

export default function ThamSo({ chonTab }) {
  const { user, baoToast } = useApp();
  const [the, setThe] = useState(() => { try { return localStorage.getItem(LS_THE) || 'ph'; } catch { return 'ph'; } });
  const [ds, setDs] = useState(null);
  const [banHT, setBanHT] = useState(null);      // bản đang phát hành trên hệ thống
  const [bt, setBt] = useState(null);            // trạng thái bảo trì (đọc từ tham_so)

  const tai = async () => {
    const { data } = await sb.from('tham_so').select('*').order('key').order('pham_vi');
    setDs(data || []);
    const b = (data || []).find((t) => t.key === 'bao_tri' && t.pham_vi === 'GLOBAL');
    setBt(b?.gia_tri || {});
  };
  useEffect(() => { tai(); }, []);
  useEffect(() => { sb.rpc('fn_phien_ban').then(({ data }) => setBanHT(data || {}), () => {}); }, []);
  const chon = (k) => { setThe(k); try { localStorage.setItem(LS_THE, k); } catch { /* bỏ qua */ } };
  const soTs = (ds || []).filter((t) => t.key !== 'bao_tri').length;

  return (
    <div className="ts2">
      <div className="cmdbar">
        <h1>Tham số hệ thống</h1>
        <div className="sub">Phát hành bản mới, khoá app bảo trì, bản tin, hệ số tính toán và tài khoản. Mọi lần lưu đều được ghi lại.</div>
      </div>

      <div className="ts2-tom">
        <div className="odn-k"><span>Máy này đang chạy</span><b>v{__APP_VERSION__}</b>
          <em>{banHT?.ban && moiHon(__APP_VERSION__, banHT.ban) ? 'mới hơn bản đang công bố — cần phát hành' : 'bản trên máy này'}</em></div>
        <div className={'odn-k' + (banHT?.ban && moiHon(__APP_VERSION__, banHT.ban) ? ' ts2-can' : '')}><span>Hệ thống đang công bố</span>
          <b>{banHT ? (banHT.ban ? 'v' + banHT.ban : '—') : '…'}</b><em>{banHT?.bat_buoc ? 'bản bắt buộc' : banHT?.ban ? 'cửa hàng được mời cập nhật' : ''}</em></div>
        <div className={'odn-k' + (bt?.bat ? ' ts2-can' : '')}><span>Bảo trì</span><b>{bt ? (bt.bat ? 'Đang khoá' : 'Đang mở') : '…'}</b>
          <em>{bt?.bat ? 'cửa hàng chưa dùng được app' : 'mọi tài khoản dùng bình thường'}</em></div>
        <div className="odn-k"><span>Tham số</span><b>{ds ? soTs : '…'}</b><em>chia {NHOM.length} nhóm</em></div>
      </div>

      <div className="tss-seg sch-the ts2-the">
        {THE.map(([k, ten]) => <button key={k} className={the === k ? 'on' : ''} onClick={() => chon(k)}>{ten}</button>)}
      </div>

      {the === 'ph' && <PhatHanh user={user} baoToast={baoToast} banHT={banHT} setBanHT={setBanHT} />}
      {the === 'bt' && <div className="ts2-cot">
        <BaoTriCaiDat user={user} baoToast={(m) => { baoToast(m); tai(); }} />
        <BanTinCaiDat user={user} baoToast={baoToast} />
      </div>}
      {the === 'ts' && <BangThamSo ds={ds} user={user} baoToast={baoToast} tai={tai} />}
      {the === 'tk' && <div className="ts2-cot">
        <TaiKhoanXemBan user={user} baoToast={baoToast} />
        <div className="ts2-hai">
          <DoiMatKhau user={user} baoToast={baoToast} />
          <section className="card ts2-khung">
            <h3><IcShield /> Key Quản Trị</h3>
            <p className="ts2-ghi">Key mở menu Quản Trị đổi ở <b>Quản Trị › Cài đặt › Đổi key Quản Trị</b>, sau khi đã mở khoá.
              Chỉ tài khoản NS00490 thấy khung đổi key; đổi xong mọi phiên Quản Trị khác đang mở sẽ bị đóng.</p>
            {chonTab && <button className="odn-nut-phu" onClick={() => chonTab('quantri')}>Mở Quản Trị</button>}
          </section>
        </div>
      </div>}
    </div>
  );
}

/* ---------- Phát hành ---------- */
function PhatHanh({ user, baoToast, banHT, setBanHT }) {
  const [ph, setPh] = useState({ ban: __APP_VERSION__, bat_buoc: false, ghi_chu: '' });
  const [dang, setDang] = useState(false);
  const ban = ph.ban.trim();
  const hopLe = /^\d+\.\d+\.\d+$/.test(ban);
  const cu = banHT?.ban && hopLe && !moiHon(ban, banHT.ban);
  // Phát hành: mọi máy đang mở app sẽ nhận tín hiệu và hiện thanh mời cập nhật.
  const phatHanh = async () => {
    if (!hopLe) { baoToast('Số phiên bản dạng 3.188.0'); return; }
    setDang(true);
    const { data, error } = await sb.rpc('fn_phat_hanh', {
      p_ban: ban, p_bat_buoc: ph.bat_buoc, p_ghi_chu: ph.ghi_chu, p_nguoi: user.ma_dang_nhap });
    setDang(false);
    if (error) { baoToast('Lỗi: ' + error.message); return; }
    setBanHT(data || {});
    baoToast('Đã phát hành ' + ban + ' — các máy đang mở sẽ nhận thông báo');
  };
  return (
    <div className="ts2-hai">
      <section className="card ts2-khung">
        <h3><IcCheck /> Phát hành bản mới</h3>
        <p className="ts2-ghi">Bấm phát hành: mọi cửa hàng đang mở app sẽ thấy lời mời cập nhật. <b>Không máy nào tự tải lại khi nhân viên đang nhập dở.</b></p>
        <label className="ts2-o"><span>Số phiên bản</span>
          <input className="inp" value={ph.ban} inputMode="decimal" placeholder="Vd: 3.188.0"
            onChange={(e) => setPh((v) => ({ ...v, ban: e.target.value }))} /></label>
        {ban && !hopLe && <div className="ts2-loi">Số phiên bản gồm 3 số cách nhau bởi dấu chấm, vd 3.188.0.</div>}
        {cu && <div className="ts2-loi">Bản {ban} không mới hơn bản đang công bố v{banHT.ban} — máy đã cập nhật sẽ không thấy lời mời.</div>}
        <label className="ts2-o"><span>Ghi chú hiện cho cửa hàng (không bắt buộc)</span>
          <input className="inp" value={ph.ghi_chu} maxLength={200} placeholder="Vd: Thêm menu Quản Trị"
            onChange={(e) => setPh((v) => ({ ...v, ghi_chu: e.target.value }))} /></label>
        <label className="ts2-chon"><input type="checkbox" checked={ph.bat_buoc}
          onChange={(e) => setPh((v) => ({ ...v, bat_buoc: e.target.checked }))} />
          <span><b>Bản bắt buộc</b> — tự cập nhật ngay khi nhân viên rảnh tay (dùng cho bản sửa lỗi)</span></label>
        <div className="ts2-nut"><button className={'btn btn-ai' + (dang ? ' dang-chay' : '')} disabled={dang || !hopLe} onClick={phatHanh}>
          {dang ? 'Đang phát hành…' : 'Phát hành v' + (hopLe ? ban : '…')}</button></div>
      </section>
      <section className="card ts2-khung">
        <h3><IcTool /> Đang công bố</h3>
        <dl className="ts2-dl">
          <dt>Phiên bản</dt><dd>{banHT?.ban ? 'v' + banHT.ban : '—'}</dd>
          <dt>Kiểu</dt><dd>{banHT?.ban ? (banHT.bat_buoc ? 'Bắt buộc' : 'Mời cập nhật') : '—'}</dd>
          <dt>Ghi chú</dt><dd>{banHT?.ghi_chu || '—'}</dd>
          <dt>Máy này</dt><dd>v{__APP_VERSION__}</dd>
        </dl>
        <p className="ts2-ghi">Mã nguồn mới tự lên máy chủ sau khi đẩy lên GitHub; phát hành ở đây chỉ để cửa hàng được mời tải bản mới.</p>
      </section>
    </div>
  );
}

/* ---------- Đổi mật khẩu ---------- */
function DoiMatKhau({ user, baoToast }) {
  const [mk, setMk] = useState({ cu: '', moi: '', lai: '' });
  const [dang, setDang] = useState(false);
  const doiMk = async () => {
    if (!mk.cu || !mk.moi) { baoToast('Nhập đủ mật khẩu hiện tại và mới'); return; }
    if (mk.moi.length < 6) { baoToast('Mật khẩu mới tối thiểu 6 ký tự'); return; }
    if (mk.moi !== mk.lai) { baoToast('Hai lần nhập mật khẩu mới chưa khớp'); return; }
    setDang(true);
    const { error } = await sb.rpc('fn_doi_mat_khau', { p_ma: user.ma_dang_nhap, p_cu: mk.cu, p_moi: mk.moi });
    setDang(false);
    if (error) { baoToast('Lỗi: ' + error.message); return; }
    baoToast('Đã đổi mật khẩu'); setMk({ cu: '', moi: '', lai: '' });
  };
  const o = (k, nhan, ph) => (
    <label className="ts2-o"><span>{nhan}</span>
      <input className="inp" type="password" autoComplete={k === 'cu' ? 'current-password' : 'new-password'} placeholder={ph}
        value={mk[k]} onChange={(e) => setMk((m) => ({ ...m, [k]: e.target.value }))} /></label>);
  return (
    <section className="card ts2-khung">
      <h3><IcShield /> Đổi mật khẩu đăng nhập</h3>
      <p className="ts2-ghi">Tài khoản <b>{user.ma_dang_nhap}</b>{user.ten ? ' · ' + user.ten : ''}</p>
      {o('cu', 'Mật khẩu hiện tại', '')}
      {o('moi', 'Mật khẩu mới', 'Tối thiểu 6 ký tự')}
      {o('lai', 'Nhập lại mật khẩu mới', 'Gõ lại giống ô trên')}
      <div className="ts2-nut"><button className="btn btn-primary" disabled={dang || !mk.cu || !mk.moi || !mk.lai} onClick={doiMk}>
        {dang ? 'Đang đổi…' : 'Đổi mật khẩu'}</button></div>
    </section>
  );
}

/* ---------- Bảng tham số ---------- */
function BangThamSo({ ds, user, baoToast, tai }) {
  const [sua, setSua] = useState({});          // {'key/pham_vi': chuỗi đang gõ}
  const [q, setQ] = useState('');
  const [mo, setMo] = useState({});            // JSON / bí mật đang mở
  const [dang, setDang] = useState('');
  if (!ds) return <div className="odn-trong">Đang tải tham số…</div>;

  const k = (t) => t.key + '/' + t.pham_vi;
  const goc = (t) => typeof t.gia_tri === 'object' && t.gia_tri !== null ? JSON.stringify(t.gia_tri, null, 2) : String(t.gia_tri);
  const hien = (t) => (sua[k(t)] !== undefined ? sua[k(t)] : goc(t));
  const dat = (t, v) => setSua((s) => { const x = { ...s }; if (v === goc(t)) delete x[k(t)]; else x[k(t)] = v; return x; });
  const huy = (t) => setSua((s) => { const x = { ...s }; delete x[k(t)]; return x; });

  const luu = async (t) => {
    const raw = hien(t).trim();
    let gt;
    if (typeof t.gia_tri === 'string') gt = raw;                 // chữ: lưu đúng chuỗi đã gõ
    else {
      try { gt = JSON.parse(raw); }                            // '5', '0.8', 'true', '[...]' đều là JSON hợp lệ
      catch { baoToast('Giá trị không hợp lệ (số hoặc JSON)'); return; }
      if (typeof gt !== typeof t.gia_tri || Array.isArray(gt) !== Array.isArray(t.gia_tri)) {
        baoToast('Giá trị phải cùng kiểu với giá trị cũ'); return; }
    }
    setDang(k(t));
    const { error } = await sb.rpc('fn_luu_tham_so', {
      p_key: t.key, p_pham_vi: t.pham_vi, p_gia_tri: gt, p_mo_ta: t.mo_ta, p_token: user.token });
    setDang('');
    if (error) { baoToast('Lỗi: ' + error.message); return; }
    huy(t);
    baoToast(`Đã lưu ${t.key} (${t.pham_vi}) — có hiệu lực ngay`); tai();
  };

  const tim = q.trim().toLowerCase();
  const hop = (t) => !tim || [t.key, t.mo_ta, TEN_THEM[t.key], t.pham_vi].some((x) => String(x || '').toLowerCase().includes(tim));
  const all = ds.filter((t) => t.key !== 'bao_tri');                 // bao_tri: chỉnh ở thẻ Bảo trì
  const daNhom = new Set(NHOM.flatMap((n) => n.keys));
  const nhom = [...NHOM, { ten: 'Khác', mo: 'Tham số chưa xếp nhóm', keys: all.filter((t) => !daNhom.has(t.key)).map((t) => t.key) }]
    .map((n) => ({ ...n, items: n.keys.flatMap((key) => all.filter((t) => t.key === key && hop(t))) }))
    .filter((n) => n.items.length);
  const soSua = Object.keys(sua).length;

  const oNhap = (t) => {   // hàm thường (không phải component) để ô nhập không bị dựng lại, mất con trỏ khi gõ
    const v = hien(t);
    if (typeof t.gia_tri === 'boolean') {
      const on = v === 'true';
      return <div className="tss-seg nho">
        <button className={on ? 'on' : ''} onClick={() => dat(t, 'true')}>Bật</button>
        <button className={!on ? 'on' : ''} onClick={() => dat(t, 'false')}>Tắt</button></div>;
    }
    if (BI_MAT(t.key) && !mo[k(t)]) return <button className="odn-nut-phu" onClick={() => setMo((m) => ({ ...m, [k(t)]: true }))}>Đã đặt · Hiện để sửa</button>;
    if (typeof t.gia_tri === 'object' && t.gia_tri !== null) {
      if (!mo[k(t)]) return <button className="odn-nut-phu" onClick={() => setMo((m) => ({ ...m, [k(t)]: true }))}>
        Xem / sửa ({Array.isArray(t.gia_tri) ? t.gia_tri.length + ' dòng' : Object.keys(t.gia_tri).length + ' mục'})</button>;
      return null;
    }
    return <input className={'inp ' + (typeof t.gia_tri === 'number' ? 'ts2-so' : 'ts2-chu')} value={v}
      inputMode={typeof t.gia_tri === 'number' ? 'decimal' : undefined} onChange={(e) => dat(t, e.target.value)} />;
  };

  return (
    <div className="ts2-cot">
      <div className="ts2-loc">
        <label className="odn-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tham số theo tên hoặc ý nghĩa…" /></label>
        <span className="ts2-ghi">Lưu là có hiệu lực ngay. {soSua ? <b>{soSua} tham số đang sửa chưa lưu.</b> : 'Ô đang sửa hiện nền vàng.'}</span>
      </div>
      {!nhom.length && <div className="odn-trong">Không có tham số khớp “{q}”.</div>}
      {nhom.map((n) => (
        <section key={n.ten} className="card ts2-nhom">
          <div className="ts2-nhom-dau"><h3><IcGear /> {n.ten}</h3><span>{n.mo} · {n.items.length} mục</span></div>
          {n.items.map((t) => {
            const daSua = sua[k(t)] !== undefined;
            const laJson = typeof t.gia_tri === 'object' && t.gia_tri !== null;
            return (
              <div key={k(t)} className={'ts2-dong' + (daSua ? ' sua' : '')}>
                <div className="ts2-ten">
                  <b>{t.mo_ta || TEN_THEM[t.key] || t.key}</b>
                  <small><code>{t.key}</code>{t.pham_vi !== 'GLOBAL' && t.pham_vi !== 'chung' ? <span className="chip dim">{t.pham_vi}</span> : null}</small>
                </div>
                <div className="ts2-gt">
                  {oNhap(t)}
                  {daSua && <>
                    <button className="odn-nut-phu" onClick={() => huy(t)}>Huỷ</button>
                    <button className="btn btn-primary" disabled={dang === k(t)} onClick={() => luu(t)}><IcCheck /> {dang === k(t) ? 'Đang lưu…' : 'Lưu'}</button>
                  </>}
                  {(laJson || BI_MAT(t.key)) && mo[k(t)] && !daSua &&
                    <button className="odn-nut-phu" onClick={() => setMo((m) => ({ ...m, [k(t)]: false }))}>Thu gọn</button>}
                </div>
                {laJson && mo[k(t)] && <textarea className="inp ts2-json" rows={Math.min(14, hien(t).split('\n').length + 1)} spellCheck={false}
                  value={hien(t)} onChange={(e) => dat(t, e.target.value)} />}
              </div>);
          })}
        </section>))}
    </div>
  );
}

// NEW - 3.176: tài khoản Theo dõi hàng bán (XEM_BAN) — Quản trị đặt mật khẩu (máy chủ băm bcrypt, không bao giờ trả về)
//   và cấp nhóm kênh được xem. Phiên đăng nhập của tài khoản này vĩnh viễn, không bị khoá khi bảo trì.
function TaiKhoanXemBan({ user, baoToast }) {
  const [d, setD] = useState(null);
  const [sua, setSua] = useState({});        // {ma: {ten, mk, mk2, nhom}}
  const [dang, setDang] = useState('');
  const [xem, setXem] = useState(false);
  const nap = (x) => { setD(x); setSua(Object.fromEntries((x?.tk || []).map((t) => [t.ma, { ten: t.ten, mk: '', mk2: '', nhom: t.nhom || [] }]))); };
  useEffect(() => {
    sb.rpc('fn_xb_tk_lay', { p_token: user.token }).then(({ data, error }) => { if (!error) nap(data); }, () => {});
  }, [user.token]);
  if (!d) return null;
  const luu = async (t) => {
    const s = sua[t.ma];
    if (s.mk && s.mk.length < 6) { baoToast('Mật khẩu tối thiểu 6 ký tự'); return; }
    if (s.mk !== s.mk2) { baoToast('Hai lần nhập mật khẩu chưa khớp'); return; }
    setDang(t.ma);
    const { data, error } = await sb.rpc('fn_xb_tk_luu', { p_token: user.token, p_ma: t.ma, p_ten: s.ten, p_mat_khau: s.mk || null, p_nhom: s.nhom });
    setDang('');
    if (error) { baoToast('Lỗi: ' + error.message); return; }
    nap(data);
    baoToast(s.mk ? 'Đã lưu và đặt mật khẩu mới' : 'Đã lưu');
  };
  return (
    <div className="card" style={{ maxWidth: 760, marginBottom: 18 }}>
      <h3 style={{ fontSize: 15, marginBottom: 4, display: 'flex', gap: 6, alignItems: 'center' }}>
        <IcCheck /> Tài khoản theo dõi hàng bán</h3>
      <div className="tq-ghi" style={{ marginBottom: 12 }}>
        Giao diện riêng chỉ xem hàng bán. Đăng nhập bằng tên (có dấu hay không dấu đều được) — <b>không bao giờ tự đăng xuất</b>,
        không bị khoá khi bảo trì, máy chủ chặn mọi phân hệ khác. Mật khẩu chỉ đặt ở đây, máy chủ lưu dạng mã hoá.
        <button className="btn btn-ghost" style={{ marginLeft: 8, height: 30 }} onClick={() => setXem(true)}>Xem trước giao diện</button>
      </div>
      {d.tk.map((t) => {
        const s = sua[t.ma] || {};
        const dat = (p) => setSua((v) => ({ ...v, [t.ma]: { ...v[t.ma], ...p } }));
        return (
          <div key={t.ma} style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            {/* NEW - 3.176.1: ghi rõ nhãn từng ô — tên đăng nhập cố định, ô "Tên hiển thị" KHÔNG dùng để đăng nhập */}
            <div className="xbq-dn">
              <span>Tên đăng nhập</span><b>{t.ma}</b>
              <em>gõ có dấu hay không dấu đều được · {t.so_phien > 0 ? `đang đăng nhập trên ${t.so_phien} máy` : 'chưa đăng nhập máy nào'}</em>
            </div>
            <div className="xbq-hang">
              <label className="xbq-o"><span>Tên hiển thị trên màn (không dùng để đăng nhập)</span>
                <input className="inp" style={{ width: '100%' }} placeholder="Vd: Trần Anh Sơn" value={s.ten || ''}
                  onChange={(e) => dat({ ten: e.target.value })} /></label>
              <span />
              <label className="xbq-o"><span>Mật khẩu mới (để trống = giữ nguyên)</span>
                <input className="inp" style={{ width: '100%' }} type="password" autoComplete="new-password"
                  placeholder="Tối thiểu 6 ký tự" value={s.mk || ''} onChange={(e) => dat({ mk: e.target.value })} /></label>
              <label className="xbq-o"><span>Nhập lại mật khẩu mới</span>
                <input className="inp" style={{ width: '100%' }} type="password" autoComplete="new-password"
                  placeholder="Gõ lại giống ô bên trái" value={s.mk2 || ''} onChange={(e) => dat({ mk2: e.target.value })} /></label>
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 600 }}>Kênh được xem</div>
            <div className="xbq-nhom">
              {d.nhom.map(([k, ten]) => {
                const on = (s.nhom || []).includes(k);
                return <button key={k} className={on ? 'on' : ''} aria-pressed={on}
                  onClick={() => dat({ nhom: on ? s.nhom.filter((x) => x !== k) : [...(s.nhom || []), k] })}>{ten}</button>;
              })}
            </div>
            <button className="btn btn-ai" style={{ boxShadow: '0 0 10px rgba(63,182,168,.28)' }} disabled={dang === t.ma} onClick={() => luu(t)}>
              {dang === t.ma ? 'Đang lưu…' : 'Lưu'}</button>
          </div>);
      })}
      {xem && createPortal(
        <div className="xb-xem-truoc">
          <Suspense fallback={<div className="xb-cho">Đang mở…</div>}>
            <XemBan user={user} dangXuat={() => setXem(false)} capNhat={null} onThoat={() => setXem(false)} />
          </Suspense>
        </div>, document.body)}
    </div>
  );
}
