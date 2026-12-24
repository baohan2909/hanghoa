// =====================================================================================================
// NEW - 3.198.0: QUẢN LÝ TÀI KHOẢN (chỉ Quản trị) — thay khối "Tài khoản theo dõi hàng bán" cũ ở Tham số (SQL 336)
//   Tài khoản xem hàng bán (XEM_BAN) có 2 loại, máy chủ tự nhận theo CHỨC DANH:
//     • "Trợ lý - <Khu vực>"  → chỉ xem hàng bán cửa hàng + đội sale của khu vực đó (đội sale theo nơi đứng bán)
//     • "Trợ lý"              → xem mọi cửa hàng + đội sale
//     • chức danh khác / trống → Theo dõi đặc biệt: xem theo "Kênh được xem" (như tài khoản Trần Anh Sơn)
//   Bố cục: đầu màn (Thêm tài khoản) · 6 số chính · dải khu vực (bao nhiêu trợ lý / khu vực, bấm = lọc) · lọc 1 hàng · lưới thẻ tài khoản.
//   Bấm thẻ / Sửa → hộp sửa: Loại tài khoản · Khu vực phụ trách (ô bấm) · Chức danh (tự điền, gõ tay được) · Kênh · Đăng nhập · Trạng thái.
//   Tài khoản luôn giữ đăng nhập (Trần Anh Sơn): không khoá / đăng xuất / xoá được — máy chủ cũng chặn.
//   NEW - 3.198.1 (SQL 337): tên đăng nhập (dn) đổi được mà không đổi mã tài khoản → phiên đang mở không bị thoát;
//     nút "Đặt mật khẩu" đặt 1 mật khẩu cho nhiều tài khoản một lần.
// =====================================================================================================
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { Sel } from '../lib/ui.jsx';
import { IcRefresh, IcSearch } from '../lib/icons.jsx';
import { useApp } from '../App.jsx';
import QuyenBaoCao from './taikhoan/QuyenBaoCao.jsx';   // NEW - 3.242.0 thẻ Quyền báo cáo (SQL 392)

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const kd = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]/g, '');
const gioNgay = (t) => { if (!t) return ''; const d = new Date(t); return d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }); };
const chuDau = (ten) => String(ten || '?').trim().split(/\s+/).slice(-2).map((x) => x[0] || '').join('').toUpperCase();

// Đọc chức danh giống máy chủ (_fn_xb_cd) để xem trước ngay khi gõ
function docCd(cd, dsKv) {
  const t = String(cd || '').replace(/\s+/g, ' ').trim();
  if (!t) return { tro_ly: false };
  const i = t.indexOf('-');
  if (i < 0) return kd(t) === 'troly' ? { tro_ly: true, hop_le: true, kv: null, ten: 'Mọi khu vực' } : { tro_ly: false };
  if (kd(t.slice(0, i)) !== 'troly') return { tro_ly: false };
  const phai = t.slice(i + 1).trim();
  if (!kd(phai)) return { tro_ly: true, hop_le: true, kv: null, ten: 'Mọi khu vực' };
  const k = (dsKv || []).find(([kv]) => kd(kv).replace(/^khuvuc/, '') === kd(phai).replace(/^khuvuc/, ''));
  return k ? { tro_ly: true, hop_le: true, kv: k[0], ten: k[1] } : { tro_ly: true, hop_le: false, kv: null, ten: phai };
}
// NEW - 3.212.3: loại "Sale cửa hàng" = chức danh đúng "Sale cửa hàng" → chỉ xem báo cáo Sale cửa hàng (SQL 351)
const CD_SALE = 'Sale cửa hàng';
const laSale = (cd) => kd(cd) === 'salecuahang' || kd(cd) === 'banchidaokhuvuc';   // 3.242.2: Ban chỉ đạo khu vực cùng loại chỉ xem báo cáo cửa hàng
const loaiCua = (t) => (laSale(t.chuc_danh) ? 'sale' : t.pv?.tro_ly ? (t.pv.kv || !t.pv.hop_le ? 'kv' : 'all') : 'db');
const LOAI = { kv: ['Trợ lý khu vực', 'xanh'], all: ['Trợ lý mọi khu vực', 'xanh'], sale: ['Sale cửa hàng / Ban chỉ đạo', 'vang'], db: ['Theo dõi đặc biệt', 'xam'] };

// NEW - 3.242.0: 2 thẻ — Tài khoản xem hàng bán (màn cũ) · Quyền báo cáo (phạm vi xem Báo cáo doanh thu & hàng hóa theo người)
const LS_THE = 'ns_qltk_the';
export default function QuanLyTaiKhoan() {
  const [the, setThe] = useState(() => { try { return localStorage.getItem(LS_THE) === 'qbc' ? 'qbc' : 'tk'; } catch { return 'tk'; } });
  const chon = (k) => { setThe(k); try { localStorage.setItem(LS_THE, k); } catch { /* bỏ qua */ } };
  const thanh = (
    <div className="qbc-the-hang">
      <nav className="sc5-the" aria-label="Mục quản lý tài khoản">
        {[['tk', 'Tài khoản xem hàng bán'], ['qbc', 'Quyền báo cáo']].map(([k, t]) => (
          <button key={k} className={the === k ? 'on' : ''} aria-current={the === k ? 'page' : undefined} onClick={() => chon(k)}>{t}</button>))}
      </nav>
    </div>);
  if (the === 'qbc') return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Quản lý tài khoản</h1>
          <div className="sub">Quyền xem Báo cáo doanh thu &amp; hàng hóa theo từng người · Tổng · 5 khu vực · Online công ty · Online cửa hàng</div>
        </div>
      </div>
      <div className="odn tts tk">{thanh}<QuyenBaoCao /></div>
    </>);
  return <TaiKhoanXemBan thanh={thanh} />;
}

function TaiKhoanXemBan({ thanh }) {
  const { user, baoToast } = useApp();
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [lan, setLan] = useState(0);
  const [q, setQ] = useState('');
  const [kv, setKv] = useState('');
  const [loai, setLoai] = useState('');
  const [tt, setTt] = useState('');
  const [sua, setSua] = useState(null);       // null | { tao: true } | tài khoản
  const [moMk, setMoMk] = useState(false);    // NEW - 3.198.1: hộp đặt mật khẩu nhiều tài khoản

  useEffect(() => {
    let huy = false;
    setDang(true); setLoi('');
    sb.rpc('fn_tk_xb_lay', { p_token: user.token }).then(({ data, error }) => {
      if (huy) return;
      setDang(false);
      if (error) setLoi(/could not find|does not exist|PGRST202/i.test(error.message || '') ? 'Máy chủ chưa cập nhật (cần chạy SQL 336)' : error.message);
      else setD(data);
    });
    return () => { huy = true; };
  }, [user.token, lan]);

  const tk = d?.tk || [];
  const dsKv = d?.kv || [];
  const tenNhom = useMemo(() => Object.fromEntries((d?.nhom || []).map(([k, t]) => [k, t])), [d]);
  const dem = useMemo(() => ({
    tat: tk.length, kv: tk.filter((t) => loaiCua(t) === 'kv').length, all: tk.filter((t) => loaiCua(t) === 'all').length,
    db: tk.filter((t) => loaiCua(t) === 'db').length, sale: tk.filter((t) => loaiCua(t) === 'sale').length, may: tk.reduce((s, t) => s + (t.so_phien || 0), 0),
    khoa: tk.filter((t) => !t.hoat_dong).length, sai: tk.filter((t) => t.pv?.tro_ly && !t.pv?.hop_le).length,
  }), [tk]);
  const troLyKv = useMemo(() => { const m = {}; tk.forEach((t) => { if (t.pv?.kv) (m[t.pv.kv] = m[t.pv.kv] || []).push(t); }); return m; }, [tk]);
  const loc = useMemo(() => {
    const t = kd(q);
    return tk.filter((x) => (!t || kd(`${x.ten} ${x.ma} ${x.dn || ''} ${x.chuc_danh || ''}`).includes(t))
      && (!kv || (kv === '_all' ? loaiCua(x) === 'all' : x.pv?.kv === kv))
      && (!loai || loaiCua(x) === loai) && (!tt || (tt === 'dung' ? x.hoat_dong : !x.hoat_dong)));
  }, [tk, q, kv, loai, tt]);
  const coLoc = q || kv || loai || tt;

  const viec = async (t, v, bao) => {
    const { data, error } = await sb.rpc('fn_tk_xb_viec', { p_token: user.token, p_ma: t.ma, p_viec: v });
    if (error) { baoToast('Lỗi: ' + error.message); return false; }
    setD(data); baoToast(bao); return true;
  };
  const doiKhoa = async (t) => {
    const { data, error } = await sb.rpc('fn_tk_xb_luu', { p_token: user.token, p: { ma: t.ma, hoat_dong: !t.hoat_dong } });
    if (error) { baoToast('Lỗi: ' + error.message); return; }
    setD(data); baoToast(t.hoat_dong ? `Đã khoá ${t.ten} — mọi máy đã thoát` : `Đã mở khoá ${t.ten}`);
  };

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Quản lý tài khoản</h1>
          <div className="sub">Tài khoản xem hàng bán · trợ lý khu vực chỉ thấy cửa hàng + đội sale khu vực mình · theo dõi đặc biệt xem theo kênh được cấp · Sale cửa hàng chỉ xem báo cáo Sale cửa hàng</div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang" onClick={() => setLan((x) => x + 1)} disabled={dang}><IcRefresh /> {dang ? 'Đang tải…' : 'Tải lại'}</button>
          <button className="dh-nut-trang" onClick={() => setMoMk(true)} disabled={!d}>Đặt mật khẩu</button>
          <button className="btn btn-ai tk-them" onClick={() => setSua({ tao: true })} disabled={!d}>+ Thêm tài khoản</button>
        </div>
      </div>

      <div className="odn tts tk">
        {thanh}
        {loi && <div className="odn-bao do">Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

        <div className="odn-kpi tk-kpi">
          <div className="odn-k"><span>Tài khoản xem hàng bán</span><b>{d ? fmt(dem.tat) : '…'}</b><em>{fmt(dem.tat - dem.khoa)} đang dùng</em></div>
          <div className="odn-k"><span>Trợ lý khu vực</span><b>{d ? fmt(dem.kv) : '…'}</b><em>{fmt(Object.keys(troLyKv).length)} / {fmt(dsKv.length)} khu vực có trợ lý</em></div>
          <div className="odn-k"><span>Trợ lý mọi khu vực</span><b>{d ? fmt(dem.all) : '…'}</b><em>chức danh "Trợ lý"</em></div>
          <div className="odn-k"><span>Theo dõi đặc biệt</span><b>{d ? fmt(dem.db) : '…'}</b><em>xem theo kênh được cấp</em></div>
          <div className="odn-k"><span>Sale cửa hàng</span><b>{d ? fmt(dem.sale) : '…'}</b><em>chỉ xem báo cáo Sale cửa hàng</em></div>
          <div className="odn-k"><span>Đang đăng nhập</span><b>{d ? fmt(dem.may) : '…'}</b><em>máy (mọi tài khoản)</em></div>
          <div className={'odn-k' + (dem.khoa || dem.sai ? ' do' : '')}><span>Đã khoá / sai chức danh</span><b>{d ? `${fmt(dem.khoa)} / ${fmt(dem.sai)}` : '…'}</b><em>{dem.sai ? 'có chức danh không nhận ra khu vực' : 'không có lỗi chức danh'}</em></div>
        </div>

        {/* dải khu vực: mỗi ô = 1 khu vực, số cửa hàng + trợ lý đang phụ trách; bấm = lọc */}
        <div className="tk-kv" role="group" aria-label="Khu vực">
          {dsKv.map(([k, ten, so]) => {
            const ds = troLyKv[k] || [];
            return (
              <button key={k} className={'tk-kv-o' + (kv === k ? ' on' : '') + (ds.length ? '' : ' trong')} onClick={() => setKv(kv === k ? '' : k)}>
                <b>{ten}</b><small>{fmt(so)} cửa hàng</small>
                <em>{ds.length ? ds.map((t) => t.ten).join(', ') : 'Chưa có trợ lý'}</em>
              </button>);
          })}
          <button className={'tk-kv-o tat' + (kv === '_all' ? ' on' : '')} onClick={() => setKv(kv === '_all' ? '' : '_all')}>
            <b>Mọi khu vực</b><small>toàn bộ cửa hàng + đội sale</small><em>{fmt(dem.all)} trợ lý</em>
          </button>
        </div>

        <div className="odn-loc">
          <label className="odn-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên, tên đăng nhập, chức danh…" /></label>
          <Sel value={loai} onChange={setLoai} placeholder="Loại tài khoản"
            options={[{ value: '', label: 'Mọi loại tài khoản' }, ...Object.entries(LOAI).map(([k, [t]]) => ({ value: k, label: t, sub: `${fmt(dem[k])} tài khoản` }))]} />
          <Sel value={tt} onChange={setTt} placeholder="Trạng thái"
            options={[{ value: '', label: 'Mọi trạng thái' }, { value: 'dung', label: 'Đang dùng' }, { value: 'khoa', label: 'Đã khoá' }]} />
          {coLoc && <button className="odn-nut-phu" onClick={() => { setQ(''); setKv(''); setLoai(''); setTt(''); }}>Bỏ lọc</button>}
          <span className="odn-phu">{fmt(loc.length)} / {fmt(tk.length)} tài khoản</span>
        </div>

        {!d && !loi ? <div className="odn-trong">{dang ? 'Đang tải…' : ''}</div>
          : !loc.length ? <div className="odn-trong">{tk.length ? 'Không có tài khoản nào khớp bộ lọc' : 'Chưa có tài khoản — bấm "+ Thêm tài khoản"'}</div> : (
          <div className="tk-luoi">
            {loc.map((t) => {
              const l = loaiCua(t);
              return (
                <article key={t.ma} className={'tk-the ' + l + (t.hoat_dong ? '' : ' khoa')}>
                  <div className="tk-dau">
                    <span className="tk-av" aria-hidden="true">{chuDau(t.ten)}</span>
                    <div className="tk-ten"><b>{t.ten || t.dn || t.ma}</b><code title="Tên đăng nhập">{t.dn || t.ma}</code></div>
                    <span className={'odn-chip ' + (t.hoat_dong ? 'ok' : 'do')}>{t.hoat_dong ? 'Đang dùng' : 'Đã khoá'}</span>
                  </div>
                  <div className="tk-cd">
                    <span className={'odn-chip ' + LOAI[l][1]}>{LOAI[l][0]}</span>
                    <b>{t.chuc_danh || 'Chưa có chức danh'}</b>
                  </div>
                  <div className="tk-pv">
                    {laSale(t.chuc_danh) ? <>Chỉ xem báo cáo <b>Hệ thống cửa hàng</b> (Chiến dịch sale · Toàn bộ cửa hàng) theo phạm vi ở thẻ Quyền báo cáo</> : t.pv?.tro_ly ? (t.pv.hop_le
                      ? <>Xem hàng bán <b>cửa hàng + đội sale</b> · {t.pv.kv ? <><b>{t.pv.ten}</b> · {fmt(t.so_ch)} cửa hàng</> : <b>mọi khu vực</b>}</>
                      : <span className="tk-sai">Không nhận ra khu vực "{t.pv.ten}" — đang xem được 0 cửa hàng, bấm Sửa để chọn lại</span>)
                      : <>Kênh được xem: {(t.nhom || []).length ? (t.nhom || []).map((k) => tenNhom[k] || k).join(' · ') : <span className="tk-sai">chưa cấp kênh nào</span>}</>}
                  </div>
                  <div className="tk-chan">
                    <span>{t.so_phien ? <><b>{t.so_phien}</b> máy đang đăng nhập</> : 'Chưa đăng nhập máy nào'}{t.sua_luc ? ` · sửa ${gioNgay(t.sua_luc)}${t.sua_nguoi ? ' bởi ' + t.sua_nguoi : ''}` : ''}</span>
                    {t.bao_ve && <span className="odn-chip vang" title="Quy tắc: tài khoản này không bao giờ bị đăng xuất">Luôn giữ đăng nhập</span>}
                  </div>
                  <div className="tk-nut">
                    <button className="odn-nut-phu chinh" onClick={() => setSua(t)}>Sửa</button>
                    {!t.bao_ve && <>
                      {t.so_phien > 0 && <button className="odn-nut-phu" onClick={() => viec(t, 'dang_xuat', `Đã đăng xuất ${t.ten} khỏi mọi máy`)}>Đăng xuất mọi máy</button>}
                      <button className="odn-nut-phu" onClick={() => doiKhoa(t)}>{t.hoat_dong ? 'Khoá' : 'Mở khoá'}</button>
                    </>}
                  </div>
                </article>);
            })}
          </div>)}
      </div>

      {sua && <HopSua t={sua.tao ? null : sua} d={d} user={user} baoToast={baoToast} dong={() => setSua(null)}
        xong={(x) => { setD(x); setSua(null); }} viec={viec} />}
      {moMk && <HopMatKhau tk={tk} user={user} baoToast={baoToast} dong={() => setMoMk(false)} xong={(x) => { if (x) setD(x); setMoMk(false); }} />}
    </>
  );
}

/* ---------- Hộp thêm / sửa 1 tài khoản ---------- */
function HopSua({ t, d, user, baoToast, dong, xong, viec }) {
  const tao = !t;
  const dsKv = d?.kv || [];
  const pv0 = t ? docCd(t.chuc_danh, dsKv) : { tro_ly: true, hop_le: true, kv: null };
  const [loai, setLoai] = useState(t && laSale(t.chuc_danh) ? 'sale' : pv0.tro_ly ? 'tl' : 'db');
  const [cd, setCd] = useState(t ? t.chuc_danh || '' : 'Trợ lý');
  const [ten, setTen] = useState(t?.ten || '');
  const [ma, setMa] = useState(t ? t.dn || t.ma : '');
  const [mk, setMk] = useState('');
  const [mk2, setMk2] = useState('');
  const [hien, setHien] = useState(false);
  const [nhom, setNhom] = useState(t?.nhom || []);
  const [dung, setDung] = useState(t ? t.hoat_dong : true);
  const [luu, setLuu] = useState(false);
  const [hoiXoa, setHoiXoa] = useState(false);
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  const pv = docCd(cd, dsKv);
  const chonKv = (k) => { const x = dsKv.find((z) => z[0] === k); setCd(x ? `Trợ lý - ${x[1]}` : 'Trợ lý'); };
  const doiLoai = (l) => { setLoai(l); if (l === 'sale') { setCd(CD_SALE); return; } if (l === 'tl' && !pv.tro_ly) setCd('Trợ lý'); if (l === 'db' && (pv.tro_ly || laSale(cd))) setCd(''); };
  const soCh = pv.kv ? dsKv.find((z) => z[0] === pv.kv)?.[2] : null;
  const loiCd = loai === 'tl' ? (!pv.tro_ly ? 'Chức danh phải bắt đầu bằng "Trợ lý"' : !pv.hop_le ? `Không có khu vực "${pv.ten}" — bấm chọn khu vực ở trên` : '')
    : loai === 'sale' ? ''
    : pv.tro_ly ? 'Chức danh "Trợ lý…" sẽ thành tài khoản trợ lý — chọn loại Trợ lý khu vực ở trên'
    : laSale(cd) ? 'Chức danh "Sale cửa hàng" dành cho loại Sale cửa hàng — chọn loại đó ở trên' : '';
  const loiMk = mk && mk.length < 6 ? 'Mật khẩu tối thiểu 6 ký tự' : mk !== mk2 ? 'Hai lần nhập mật khẩu chưa khớp' : tao && !mk ? 'Tài khoản mới cần mật khẩu' : '';
  const thieu = !ten.trim() ? 'Chưa nhập tên hiển thị' : !ma.trim() ? 'Chưa nhập tên đăng nhập' : '';
  const chan = loiCd || loiMk || thieu;

  const luuLai = async () => {
    if (chan) { baoToast(chan); return; }
    setLuu(true);
    // chức danh trợ lý lưu đúng dạng chuẩn "Trợ lý - <Khu vực>" dù anh gõ không dấu / thiếu chữ
    const cdLuu = loai === 'sale' ? (laSale(cd) ? cd.trim() : CD_SALE) : loai === 'tl' && pv.tro_ly && pv.hop_le ? (pv.kv ? `Trợ lý - ${pv.ten}` : 'Trợ lý') : cd.trim();
    const p = { ma: tao ? ma.trim() : t.ma, tao, ten: ten.trim(), chuc_danh: cdLuu, mat_khau: mk || null };
    if (!tao && ma.trim() && ma.trim() !== (t.dn || t.ma)) p.dn = ma.trim();   // đổi tên đăng nhập, giữ mã tài khoản
    if (loai === 'db') p.nhom = nhom;
    if (!t?.bao_ve && !tao) p.hoat_dong = dung;
    const { data, error } = await sb.rpc('fn_tk_xb_luu', { p_token: user.token, p });
    setLuu(false);
    if (error) { baoToast('Lỗi: ' + error.message); return; }
    baoToast(tao ? `Đã tạo tài khoản ${ten.trim()}` : mk ? 'Đã lưu và đặt mật khẩu mới' : 'Đã lưu');
    xong(data);
  };
  const xoa = async () => { setLuu(true); const ok = await viec(t, 'xoa', `Đã xoá tài khoản ${t.ten}`); setLuu(false); if (ok) dong(); };

  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop tk-hop" role="dialog" aria-label={tao ? 'Thêm tài khoản' : 'Sửa tài khoản ' + t.ten} onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau">
          <b>{tao ? 'Thêm tài khoản xem hàng bán' : <>Sửa tài khoản <span className="tk-ma">{t.dn || t.ma}</span></>}</b>
          <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button>
        </div>
        <div className="modal-than tk-than">
          <section className="tk-muc">
            <h4>Loại tài khoản</h4>
            <div className="tss-seg">
              <button className={loai === 'tl' ? 'on' : ''} onClick={() => doiLoai('tl')}>Trợ lý (xem cửa hàng + đội sale)</button>
              <button className={loai === 'db' ? 'on' : ''} onClick={() => doiLoai('db')}>Theo dõi đặc biệt (xem theo kênh)</button>
              <button className={loai === 'sale' ? 'on' : ''} onClick={() => doiLoai('sale')}>Sale cửa hàng (chỉ xem báo cáo Sale cửa hàng)</button>
            </div>
          </section>

          {loai === 'sale' ? (
            <section className="tk-muc">
              <h4>Phạm vi xem</h4>
              <div className="tk-xem">Đăng nhập vào thẳng <b>báo cáo Sale cửa hàng</b>: Doanh thu · Hiệu quả chiến dịch · Sản phẩm · chi tiết từng cửa hàng · xuất PDF / Excel. Không thấy thẻ Quản lý và các phần khác của app. Phiên đăng nhập giữ lâu dài như tài khoản trợ lý.</div>
            </section>
          ) : loai === 'tl' ? (
            <section className="tk-muc">
              <h4>Khu vực phụ trách</h4>
              <div className="tk-chon-kv">
                <button className={pv.tro_ly && pv.hop_le && !pv.kv ? 'on' : ''} onClick={() => chonKv('')}><b>Mọi khu vực</b><small>toàn bộ cửa hàng + đội sale</small></button>
                {dsKv.map(([k, tn, so]) => (
                  <button key={k} className={pv.kv === k ? 'on' : ''} onClick={() => chonKv(k)}><b>{tn}</b><small>{fmt(so)} cửa hàng</small></button>))}
              </div>
            </section>
          ) : (
            <section className="tk-muc">
              <h4>Kênh được xem</h4>
              <div className="xbq-nhom">
                {(d?.nhom || []).map(([k, tn]) => {
                  const on = nhom.includes(k);
                  return <button key={k} className={on ? 'on' : ''} aria-pressed={on} onClick={() => setNhom(on ? nhom.filter((x) => x !== k) : [...nhom, k])}>{tn}</button>;
                })}
              </div>
            </section>
          )}

          <section className="tk-muc">
            <h4>Chức danh</h4>
            <input className="inp tk-inp" value={cd} onChange={(e) => setCd(e.target.value)} disabled={loai === 'sale'} placeholder={loai === 'tl' ? 'Trợ lý - Hồ Chí Minh' : 'Vd: Giám đốc kinh doanh'} />
            <div className={'tk-xem' + (loiCd ? ' sai' : '')}>
              {loiCd || (loai === 'sale' ? <>Chức danh cố định <b>Sale cửa hàng</b>.</> : loai === 'tl'
                ? <>Sẽ xem hàng bán tại <b>{pv.kv ? `${fmt(soCh)} cửa hàng ${pv.ten}` : 'mọi cửa hàng'}</b> và <b>đội sale đứng bán {pv.kv ? 'ở các cửa hàng này' : 'mọi nơi'}</b>. Không thấy TikTok, Shopee, Website, Lazada, Fanpage.</>
                : <>Xem theo kênh đã chọn ở trên{nhom.length ? '' : ' — chưa chọn kênh nào, đăng nhập sẽ không thấy số'}.</>)}
            </div>
          </section>

          <section className="tk-muc tk-hai">
            <label><span>Tên hiển thị trên màn</span><input className="inp tk-inp" value={ten} onChange={(e) => setTen(e.target.value)} placeholder="Vd: Nguyễn Văn A" /></label>
            <label><span>Tên đăng nhập (gõ có / không dấu, hoa / thường đều được){!tao && ma.trim() !== (t.dn || t.ma) ? ' · máy đang mở không bị thoát' : ''}</span>
              <input className="inp tk-inp" value={ma} onChange={(e) => setMa(e.target.value)} placeholder="Vd: hochiminh" autoComplete="off" /></label>
            <label><span>{tao ? 'Mật khẩu' : 'Mật khẩu mới (để trống = giữ nguyên)'}</span>
              <input className="inp tk-inp" type={hien ? 'text' : 'password'} autoComplete="new-password" value={mk} onChange={(e) => setMk(e.target.value)} placeholder="Tối thiểu 6 ký tự" /></label>
            <label><span>Nhập lại mật khẩu</span>
              <input className="inp tk-inp" type={hien ? 'text' : 'password'} autoComplete="new-password" value={mk2} onChange={(e) => setMk2(e.target.value)} placeholder="Gõ lại giống ô bên trái" /></label>
            <button className="odn-nut-phu tk-hien" onClick={() => setHien((v) => !v)}>{hien ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}</button>
            {loiMk && (mk || mk2 || tao) && <div className="tk-xem sai">{loiMk}</div>}
          </section>

          {!tao && (
            <section className="tk-muc">
              <h4>Trạng thái</h4>
              {t.bao_ve ? <div className="tk-xem">Tài khoản này <b>luôn giữ đăng nhập</b> — không khoá, không đăng xuất, không xoá được.</div> : (
                <div className="tss-seg">
                  <button className={dung ? 'on' : ''} onClick={() => setDung(true)}>Đang dùng</button>
                  <button className={!dung ? 'on' : ''} onClick={() => setDung(false)}>Khoá (thoát mọi máy)</button>
                </div>)}
            </section>)}
        </div>
        <div className="tk-chan-hop">
          {!tao && !t.bao_ve && (hoiXoa
            ? <span className="tk-xoa-hoi">Xoá tài khoản {t.ten}? Tạo lại đúng tên đăng nhập là khôi phục.
                <button className="odn-nut-phu do" onClick={xoa} disabled={luu}>Xoá</button><button className="odn-nut-phu" onClick={() => setHoiXoa(false)}>Thôi</button></span>
            : <button className="odn-nut-phu do" onClick={() => setHoiXoa(true)}>Xoá tài khoản</button>)}
          <span className="tk-gian" />
          <button className="odn-nut-phu" onClick={dong}>Huỷ</button>
          <button className="btn btn-ai" onClick={luuLai} disabled={luu || !!chan} title={chan || ''}>{luu ? 'Đang lưu…' : tao ? 'Tạo tài khoản' : 'Lưu'}</button>
        </div>
      </div>
    </div>, document.body);
}

/* ---------- NEW - 3.198.1: đặt 1 mật khẩu cho nhiều tài khoản (mật khẩu chỉ gửi thẳng lên máy chủ, máy chủ mã hoá) ---------- */
function HopMatKhau({ tk, user, baoToast, dong, xong }) {
  const [chon, setChon] = useState(() => tk.filter((t) => !t.so_phien && !t.bao_ve).map((t) => t.ma));
  const [mk, setMk] = useState('');
  const [mk2, setMk2] = useState('');
  const [hien, setHien] = useState(false);
  const [dang, setDang] = useState(false);
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  const loi = !chon.length ? 'Chưa chọn tài khoản nào' : mk.length < 6 ? 'Mật khẩu tối thiểu 6 ký tự' : mk !== mk2 ? 'Hai lần nhập mật khẩu chưa khớp' : '';
  const dat = async () => {
    if (loi) { baoToast(loi); return; }
    setDang(true);
    let cuoi = null; let ok = 0; const hong = [];
    for (const ma of chon) {
      const { data, error } = await sb.rpc('fn_tk_xb_luu', { p_token: user.token, p: { ma, mat_khau: mk } });
      if (error) hong.push(ma); else { ok += 1; cuoi = data; }
    }
    setDang(false);
    baoToast(hong.length ? `Đã đặt ${ok} tài khoản · lỗi ${hong.length}: ${hong.join(', ')}` : `Đã đặt mật khẩu cho ${ok} tài khoản`);
    xong(cuoi);
  };
  const tat = chon.length === tk.length;
  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop tk-hop" role="dialog" aria-label="Đặt mật khẩu nhiều tài khoản" onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>Đặt mật khẩu cho nhiều tài khoản</b><button className="modal-x" onClick={dong} aria-label="Đóng">✕</button></div>
        <div className="modal-than tk-than">
          <section className="tk-muc">
            <h4>Chọn tài khoản <button className="odn-nut-phu tk-tat" onClick={() => setChon(tat ? [] : tk.map((t) => t.ma))}>{tat ? 'Bỏ chọn hết' : 'Chọn hết'}</button></h4>
            <div className="tk-mk-ds">
              {tk.map((t) => {
                const on = chon.includes(t.ma);
                return (
                  <button key={t.ma} className={on ? 'on' : ''} aria-pressed={on} onClick={() => setChon(on ? chon.filter((x) => x !== t.ma) : [...chon, t.ma])}>
                    <i aria-hidden="true">{on ? '✓' : ''}</i><span><b>{t.dn || t.ma}</b><small>{t.ten}{t.so_phien ? ` · ${t.so_phien} máy đang đăng nhập` : ' · chưa đăng nhập'}</small></span>
                  </button>);
              })}
            </div>
          </section>
          <section className="tk-muc tk-hai">
            <label><span>Mật khẩu mới</span><input className="inp tk-inp" type={hien ? 'text' : 'password'} autoComplete="new-password" value={mk} onChange={(e) => setMk(e.target.value)} placeholder="Tối thiểu 6 ký tự" /></label>
            <label><span>Nhập lại mật khẩu</span><input className="inp tk-inp" type={hien ? 'text' : 'password'} autoComplete="new-password" value={mk2} onChange={(e) => setMk2(e.target.value)} placeholder="Gõ lại giống ô bên trái" /></label>
            <button className="odn-nut-phu tk-hien" onClick={() => setHien((v) => !v)}>{hien ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}</button>
            <div className={'tk-xem' + (loi && (mk || mk2) ? ' sai' : '')}>{loi && (mk || mk2) ? loi : `Đổi mật khẩu không làm thoát máy đang đăng nhập. Sẽ đặt cho ${chon.length} tài khoản.`}</div>
          </section>
        </div>
        <div className="tk-chan-hop">
          <span className="tk-gian" />
          <button className="odn-nut-phu" onClick={dong}>Huỷ</button>
          <button className="btn btn-ai" onClick={dat} disabled={dang || !!loi}>{dang ? 'Đang đặt…' : `Đặt mật khẩu (${chon.length})`}</button>
        </div>
      </div>
    </div>, document.body);
}

