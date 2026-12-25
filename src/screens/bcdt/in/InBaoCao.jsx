// NEW - 3.243.0 (luồng In báo cáo): HỘP IN BÁO CÁO A4 theo phạm vi quyền — Báo cáo doanh thu & hàng hóa (SQL 398, Edge bc-bao-cao)
// Props: ctx (khung BaoCaoDTHH), phan ('tq' | 'ch' | 'onl'), dong().
// Luồng: chọn phạm vi (chỉ phạm vi được giao) · Ngày / Tuần / Tháng + kỳ → "Tạo bản nháp" (máy chủ chốt số liệu vào bc_bc + viết nhận định theo luật)
//   → sửa nhận định → "Xem và in" / "Tải PDF" (A4, pdfmake) → "Duyệt" / "Duyệt và gửi" (tin nhận định + tệp PDF sang nhóm Telegram, qua Edge bc-bao-cao).
// Máy chủ kiểm quyền mọi bước (_fn_bcq_u + _fn_bc_in_pv): phạm vi ngoài quyền bị từ chối; duyệt / gửi chỉ vai trò được phép (mặc định Quản trị, Điều phối).
import { useEffect, useMemo, useState } from 'react';
import { Sel, DateBox } from '../../../lib/ui.jsx';
import { SUPABASE_URL, SUPABASE_ANON } from '../../../config.js';
import { TEN, DON_VI, ngh, moiNgay } from '../ten.js';
import { goiPt, useTaiPt, fmt, ptLech, ngayVN, ddmm, congNgay, n0, thuCua, MAU, KV_TEN, PHAM_VI_TEN } from '../chung.js';
import './in.css';

// màu khu vực / kênh (bảng anh đã chốt — trùng KV_MAU / KENH_MAU của chung.js ở main)
const KVM = { MB: '#E5484D', TTN: '#CBA45A', HCM: '#D6006C', DNB: '#4D8FD6', TNB: '#2FB36B' };
const KENH_MAU = { CH: '#1E5F63', DS: '#B07D2B', ONL_CTY: '#4D8FD6', ONL_CH: '#3FB6A8' };
const TT = { nhap: ['Bản nháp', 'nhap'], da_duyet: ['Đã duyệt', 'duyet'], da_gui: ['Đã gửi', 'gui'] };
const KIEU = [['ngay', 'Ngày'], ['tuan', 'Tuần'], ['thang', 'Tháng']];
const KIEU_TEN = { ngay: 'ngày', tuan: 'tuần', thang: 'tháng' };
const SO_KY = { ngay: 'So cùng thứ tuần trước', tuan: 'So tuần trước', thang: 'So cùng kỳ tháng trước' };   // kỳ so sánh của bản in theo loại báo cáo
const VIEC = { tao: 'Lập bản nháp', sua: 'Sửa nhận định', sua_sau_duyet: 'Sửa nhận định sau khi duyệt (về bản nháp)', duyet: 'Duyệt', gui: 'Gửi Telegram' };
const laIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const cuoiThang = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const lucNgan = (s) => (s ? new Date(s).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '');

// khoảng ngày của báo cáo (giống máy chủ _fn_bc_in_dl)
function tinhKy(kieu, den) {
  if (kieu === 'ngay') return [den, den];
  if (kieu === 'tuan') return [congNgay(den, -6), den];
  return [den.slice(0, 8) + '01', den];
}
function kyNgan(b) {
  if (b.kieu === 'ngay') return ngayVN(b.den);
  if (b.kieu === 'thang') return 'Tháng ' + String(b.den).slice(5, 7) + '/' + String(b.den).slice(0, 4) + (String(b.den).slice(0, 10) !== cuoiThang(String(b.den).slice(0, 7)) ? ` (đến ${ddmm(b.den)})` : '');
  return ddmm(b.tu) + ' – ' + ngayVN(b.den);
}

// các phạm vi người dùng được lập (theo fn_bcq_toi)
function dsPhamVi(q) {
  if (!q) return [];
  const kv = q.kv_ds || [];
  const o = [];
  if (q.tong) o.push({ value: 'TONG', label: 'Toàn hệ thống', sub: '4 kênh · 5 khu vực · Online' });
  kv.forEach((k) => o.push({ value: 'KV:' + k.ma, label: 'Khu vực ' + k.ten, sub: `${fmt(k.so_ch)} cửa hàng · bán tại cửa hàng` }));
  if (kv.length > 1) o.push({ value: 'KV:' + kv.map((k) => k.ma).join('+'), label: kv.length === 5 ? 'Hệ thống cửa hàng (gộp 5 khu vực)' : 'Gộp ' + kv.length + ' khu vực được xem',
    sub: kv.map((k) => k.ten).join(' + ') + ` · ${fmt(kv.reduce((s, k) => s + n0(k.so_ch), 0))} cửa hàng` });
  if (q.onl_cty) o.push({ value: 'ONL_CTY', label: 'Online công ty', sub: 'TikTok công ty, KOL, Shopee, Lazada, Website, Mạng xã hội' });
  if (q.onl_ch) o.push({ value: 'ONL_CH', label: 'Online cửa hàng', sub: 'Tài khoản TikTok đã gắn mã cửa hàng' });
  return o;
}
const tenPhamVi = (pv, opt) => opt.find((o) => o.value === pv)?.label || PHAM_VI_TEN[pv] || pv;

async function dungPdf(b, user) {
  const [{ docBaoCao, tenTep }, { taoPdfBlob }] = await Promise.all([import('./pdfIn.js'), import('../../../lib/bao-cao/pdf.js')]);
  const blob = await taoPdfBlob(docBaoCao(b, { nguoi: user.ten || user.ma_dang_nhap || '', luc: new Date().toLocaleString('vi-VN') }));
  return { blob, ten: tenTep(b) };
}
function taiVe({ blob, ten }) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = u; a.download = ten; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 120000);
}

export default function InBaoCao({ ctx, phan, dong }) {
  const { user, q, baoToast, homNay, homQua } = ctx;
  const opt = useMemo(() => dsPhamVi(q), [q]);
  // mặc định theo phần đang xem + bộ lọc chung
  const pvDau = useMemo(() => {
    const kv = q?.kv_ds || [];
    let p = '';
    if (phan === 'tq' && q?.tong) p = 'TONG';
    else if (phan === 'ch') p = ctx.kv ? 'KV:' + ctx.kv : kv.length === 1 ? 'KV:' + kv[0].ma : kv.length ? 'KV:' + kv.map((k) => k.ma).join('+') : '';
    else if (phan === 'onl') p = q?.onl_cty ? 'ONL_CTY' : q?.onl_ch ? 'ONL_CH' : '';
    return opt.some((o) => o.value === p) ? p : opt[0]?.value || '';
  }, [opt]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [pv, setPv] = useState(pvDau);
  const [kieu, setKieu] = useState(ctx.n === 1 ? 'ngay' : ctx.ky === 'tn' || ctx.ky === 'tt' ? 'thang' : 'tuan');
  const denMax = homNay;
  const [den, setDen] = useState(() => (ctx.den > denMax ? denMax : ctx.den || homQua));
  const [locDs, setLocDs] = useState('pv');   // pv = phạm vi đang chọn · tat = mọi phạm vi được xem
  const [lanDs, setLanDs] = useState(0);
  const ds = useTaiPt(true, 'fn_bc_in_ds', { p_token: user.token, p_pham_vi: locDs === 'pv' ? pv : null }, (locDs === 'pv' ? pv : '*') + '|' + lanDs);
  const [chonId, setChonId] = useState(null);
  const [bc, setBc] = useState(null);
  const [nd, setNd] = useState('');
  const [dang, setDang] = useState('');
  const [hoiGui, setHoiGui] = useState(false);
  const [moNk, setMoNk] = useState(false);
  const [xemDs, setXemDs] = useState(false);     // iPhone: hiện danh sách thay cho xem trước

  // đóng bằng phím Esc, khoá cuộn trang nền
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') dong(); };
    document.addEventListener('keydown', h);
    const cu = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = cu; };
  }, [dong]);

  const dsBc = ds.d?.ds || [];
  const cfg = ds.d?.cfg || {};
  const duocDuyet = !!(bc?.duoc_duyet ?? ds.d?.duoc_duyet);
  const admin = user.vai_tro === 'ADMIN';
  useEffect(() => { if (chonId == null && dsBc.length) setChonId(dsBc[0].id); }, [dsBc.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (chonId == null) { setBc(null); return; }
    let huy = false;
    goiPt('fn_bc_in_xem', { p_token: user.token, p_id: chonId }).then((d) => { if (!huy) { setBc(d); setNd(d?.nhan_dinh || ''); setHoiGui(false); } })
      .catch((e) => !huy && baoToast(e.message));
    return () => { huy = true; };
  }, [chonId]);   // eslint-disable-line react-hooks/exhaustive-deps

  const [tu2, den2] = tinhKy(kieu, kieu === 'thang' && den.slice(0, 7) < homNay.slice(0, 7) ? cuoiThang(den.slice(0, 7)) : den);
  const moTaKy = kieu === 'ngay' ? `Ngày ${ngayVN(den2)} (${thuCua(den2)}) · so với cùng thứ tuần trước (${ddmm(congNgay(den2, -7))})`
    : kieu === 'tuan' ? `7 ngày ${ddmm(tu2)} – ${ngayVN(den2)} · so với 7 ngày liền trước (${ddmm(congNgay(tu2, -7))} – ${ddmm(congNgay(den2, -7))})`
      : `Tháng ${den2.slice(5, 7)}/${den2.slice(0, 4)}: ${ddmm(tu2)} – ${ddmm(den2)} · so với cùng kỳ tháng trước`;
  const chuaDu = den2 >= homNay || (ctx.moi && den2 > ctx.moi);
  // tháng chọn được: 8 tháng gần nhất
  const thangOpt = useMemo(() => {
    const a = []; let y = Number(homNay.slice(0, 4)), m = Number(homNay.slice(5, 7));
    for (let i = 0; i < 8; i++) { const ym = `${y}-${String(m).padStart(2, '0')}`; a.push({ value: ym, label: `Tháng ${String(m).padStart(2, '0')}/${y}`, sub: i === 0 ? `đến ${ddmm(homQua < ym + '-01' ? homNay : homQua)}` : 'cả tháng' }); m -= 1; if (!m) { m = 12; y -= 1; } }
    return a;
  }, [homNay, homQua]);

  const daSua = bc && nd !== (bc.nhan_dinh || '');
  const chay = async (viec, f) => { if (dang) return; setDang(viec); try { await f(); } catch (e) { baoToast(e?.message || String(e)); } finally { setDang(''); } };

  const tao = () => chay('tao', async () => {
    if (!pv) throw new Error('Chưa chọn phạm vi');
    const d = await goiPt('fn_bc_in_tao', { p_token: user.token, p_pham_vi: pv, p_kieu: kieu, p_tu: tu2, p_den: den2 });
    setBc(d); setNd(d.nhan_dinh || ''); setChonId(d.id); setLanDs((x) => x + 1); setXemDs(false);
    baoToast(`Đã lập bản nháp báo cáo ${KIEU_TEN[kieu]} ${kyNgan(d)} · ${d.ten_pham_vi}`);
  });
  const luuNd = async () => { const d = await goiPt('fn_bc_in_luu', { p_token: user.token, p_id: bc.id, p_nhan_dinh: nd }); setBc(d); setNd(d.nhan_dinh || ''); setLanDs((x) => x + 1); return d; };
  const luu = () => chay('luu', async () => { const truoc = bc.trang_thai; await luuNd(); baoToast(truoc !== 'nhap' ? 'Đã lưu nhận định — báo cáo trở về Bản nháp, cần duyệt lại' : 'Đã lưu nhận định'); });
  const taiPdf = () => chay('pdf', async () => {
    const b = daSua ? await luuNd() : bc;
    const f = await dungPdf(b, user);
    if (laIos() && navigator.canShare) {
      const file = new File([f.blob], f.ten, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: f.ten }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    }
    taiVe(f);
  });
  const xemIn = () => chay('in', async () => {
    const w = laIos() ? null : window.open('', '_blank');   // mở cửa sổ ngay khi bấm (trình duyệt không chặn), nạp PDF sau
    const b = daSua ? await luuNd() : bc;
    const f = await dungPdf(b, user);
    const u = URL.createObjectURL(f.blob);
    if (w) w.location.href = u; else window.open(u, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(u), 300000);
  });
  const duyet = () => chay('duyet', async () => {
    if (daSua) await luuNd();
    const d = await goiPt('fn_bc_in_duyet', { p_token: user.token, p_id: bc.id });
    setBc(d); setLanDs((x) => x + 1); baoToast('Đã duyệt báo cáo');
  });
  const gui = () => chay('gui', async () => {
    setHoiGui(false);
    const b = daSua ? await luuNd() : bc;
    const f = await dungPdf({ ...b, trang_thai: 'da_duyet', nguoi_duyet: b.nguoi_duyet || user.ma_dang_nhap, ten_nguoi_duyet: b.ten_nguoi_duyet || user.ten, duyet_luc: b.duyet_luc || new Date().toISOString() }, user);
    const fd = new FormData();
    fd.append('token', user.token); fd.append('id', String(b.id)); fd.append('ten', f.ten);
    fd.append('pdf', new File([f.blob], f.ten, { type: 'application/pdf' }));
    let r;
    try { r = await fetch(SUPABASE_URL + '/functions/v1/bc-bao-cao', { method: 'POST', headers: { apikey: SUPABASE_ANON }, body: fd }); }
    catch { throw new Error('Không kết nối được máy chủ gửi báo cáo — kiểm tra mạng rồi thử lại'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 404 && !j.loi) throw new Error('Máy chủ chưa có chức năng gửi báo cáo (bc-bao-cao chưa triển khai)');
    if (!r.ok || !j.ok) throw new Error(j.loi || 'Không gửi được báo cáo');
    const d = await goiPt('fn_bc_in_xem', { p_token: user.token, p_id: b.id });
    setBc(d); setLanDs((x) => x + 1);
    baoToast(`Đã gửi báo cáo sang nhóm ${j.nhom}${j.canh_bao ? ' (có cảnh báo: ' + j.canh_bao + ')' : ''}`);
  });
  const doiNhom = (chat) => chay('cfg', async () => {
    const x = (ds.d?.nhom || []).find((g) => g.chat === chat);
    await goiPt('fn_bc_in_cfg_luu', { p_token: user.token, p_chat: chat, p_ten: x?.ten || chat });
    setLanDs((k) => k + 1); baoToast('Đã đổi nhóm nhận báo cáo: ' + (x?.ten || chat));
  });
  const nhomOpt = useMemo(() => {
    const a = (ds.d?.nhom || []).map((x) => ({ value: x.chat, label: x.ten, sub: x.chat }));
    if (cfg.chat && !a.some((x) => x.value === cfg.chat)) a.unshift({ value: cfg.chat, label: cfg.ten || cfg.chat, sub: cfg.chat });
    return a;
  }, [ds.d]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="bcin-nen" role="dialog" aria-modal="true" aria-label="In báo cáo" onMouseDown={(e) => { if (e.target === e.currentTarget) dong(); }}>
      <div className="bcin-hop">
        <header className="bcin-dau">
          <div className="bcin-dau-chu">
            <h2>In báo cáo</h2>
            <span>Báo cáo A4 ngày / tuần / tháng theo phạm vi được giao · số liệu được chốt lúc lập</span>
          </div>
          <button className="bcin-dong" onClick={dong} aria-label="Đóng">Đóng</button>
        </header>

        <div className={'bcin-than' + (xemDs ? ' xem-ds' : '')}>
          <aside className="bcin-trai">
            <section className="bcin-the" aria-label="Lập báo cáo mới">
              <h3>Lập báo cáo mới</h3>
              <div className="bcin-truong">
                <span>Phạm vi</span>
                {opt.length ? <Sel value={pv} onChange={(x) => { setPv(x); setChonId(null); }} options={opt} timKiem={false} />
                  : <b className="bcin-loi">Tài khoản chưa được gán phạm vi báo cáo</b>}
              </div>
              <div className="bcin-truong">
                <span>Loại báo cáo</span>
                <div className="bcin-chon" role="group" aria-label="Loại báo cáo">
                  {KIEU.map(([k, t]) => <button key={k} className={kieu === k ? 'on' : ''} aria-pressed={kieu === k} onClick={() => setKieu(k)}>{t}</button>)}
                </div>
              </div>
              <div className="bcin-truong">
                <span>{kieu === 'thang' ? 'Tháng' : kieu === 'tuan' ? 'Ngày cuối của tuần' : 'Ngày báo cáo'}</span>
                {kieu === 'thang'
                  ? <Sel value={den.slice(0, 7)} onChange={(ym) => setDen(ym === homNay.slice(0, 7) ? (homQua < ym + '-01' ? homNay : homQua) : cuoiThang(ym))} options={thangOpt} timKiem={false} />
                  : <DateBox value={den} onChange={(x) => x && setDen(x > denMax ? denMax : x)} />}
              </div>
              <p className="bcin-mo">{moTaKy}.</p>
              {chuaDu && <p className="bcin-canh">Ngày cuối kỳ chưa đủ số liệu bán (số liệu có đến {ngayVN(ctx.moi || homQua)}). Báo cáo vẫn lập được nhưng số của ngày đó chưa trọn.</p>}
              <button className="btn btn-ai odn-nut-chinh bcin-nut-lon" disabled={!!dang || !pv} onClick={tao}>{dang === 'tao' ? 'Đang tổng hợp…' : 'Tạo bản nháp'}</button>
              <div className="bcin-nhan">
                <span>Gửi tới nhóm Telegram</span>
                {admin && nhomOpt.length > 0
                  ? <Sel value={cfg.chat || ''} onChange={doiNhom} options={nhomOpt} timKiem />
                  : <b>{cfg.ten || 'Chưa cấu hình'}</b>}
              </div>
            </section>

            <section className="bcin-the bcin-ls" aria-label="Báo cáo đã lập">
              <div className="bcin-the-dau">
                <h3>Báo cáo đã lập</h3>
                <div className="bcin-chon nho" role="group" aria-label="Lọc danh sách">
                  <button className={locDs === 'pv' ? 'on' : ''} onClick={() => setLocDs('pv')}>Phạm vi đang chọn</button>
                  <button className={locDs === 'tat' ? 'on' : ''} onClick={() => setLocDs('tat')}>Tất cả</button>
                </div>
              </div>
              {ds.loi && <div className="bcin-bao">{ds.loi}</div>}
              {!ds.loi && !dsBc.length && !ds.dang && <p className="bcin-mo">Chưa có báo cáo nào{locDs === 'pv' ? ' cho phạm vi ' + tenPhamVi(pv, opt) : ''}. Chọn phạm vi, loại, kỳ rồi bấm "Tạo bản nháp".</p>}
              <ul className="bcin-ds">
                {dsBc.map((b) => (
                  <li key={b.id}>
                    <button className={chonId === b.id ? 'on' : ''} onClick={() => { setChonId(b.id); setXemDs(false); }}>
                      <span className="bcin-ds-dau"><b>{b.kieu === 'ngay' ? 'Ngày ' : b.kieu === 'tuan' ? 'Tuần ' : ''}{kyNgan(b)}</b><em className={'bcin-tt ' + TT[b.trang_thai][1]}>{TT[b.trang_thai][0]}</em></span>
                      <span className="bcin-ds-pv">{b.ten_pham_vi}</span>
                      <span className="bcin-ds-phu">{moiNgay(TEN.dt, b.kieu === 'ngay')} {ngh(n0(b.dt) / Math.max(1, n0(b.so_ngay)))} · lập {lucNgan(b.tao_luc)} · {b.ten_nguoi_tao || b.nguoi_tao}{b.gui_luc ? ' · đã gửi ' + lucNgan(b.gui_luc) : ''}</span>
                    </button>
                  </li>))}
              </ul>
            </section>
          </aside>

          <section className="bcin-phai" aria-label="Xem trước báo cáo">
            <button className="bcin-ve-ds" onClick={() => setXemDs(true)}>Danh sách báo cáo đã lập ({fmt(dsBc.length)})</button>
            {!bc && <div className="bcin-trong"><b>Chưa chọn báo cáo</b><span>Tạo bản nháp mới hoặc chọn một báo cáo trong danh sách để xem trước, in hoặc gửi.</span></div>}
            {bc && <>
              <div className="bcin-thanh">
                <div className="bcin-thanh-chu">
                  <b>Báo cáo {KIEU_TEN[bc.kieu]} · {kyNgan(bc)}</b>
                  <span className={'bcin-tt ' + TT[bc.trang_thai][1]}>{TT[bc.trang_thai][0]}</span>
                  <small>{bc.ten_pham_vi}{bc.gui_luc ? ` · gửi ${bc.gui_tg} lúc ${lucNgan(bc.gui_luc)}` : ''}</small>
                </div>
                <div className="bcin-thanh-nut">
                  <button className="bcin-nut" disabled={!!dang || !daSua} onClick={luu}>{dang === 'luu' ? 'Đang lưu…' : 'Lưu nhận định'}</button>
                  <button className="bcin-nut" disabled={!!dang} onClick={xemIn}>{dang === 'in' ? 'Đang dựng…' : 'Xem và in'}</button>
                  <button className="bcin-nut" disabled={!!dang} onClick={taiPdf}>{dang === 'pdf' ? 'Đang dựng…' : 'Tải PDF'}</button>
                  {duocDuyet && bc.trang_thai === 'nhap' && <button className="bcin-nut" disabled={!!dang} onClick={duyet}>{dang === 'duyet' ? 'Đang duyệt…' : 'Duyệt'}</button>}
                  {duocDuyet && <button className="btn btn-ai odn-nut-chinh" disabled={!!dang || !cfg.ten} onClick={() => setHoiGui(true)}>
                    {dang === 'gui' ? 'Đang gửi…' : bc.trang_thai === 'da_gui' ? 'Gửi lại' : 'Duyệt và gửi'}</button>}
                </div>
              </div>
              {!duocDuyet && <p className="bcin-mo bcin-mo-khung">Bản nháp lập xong có thể in, tải PDF và sửa nhận định. Duyệt và gửi nhóm Telegram do Quản trị / Điều phối thực hiện.</p>}
              {daSua && bc.trang_thai !== 'nhap' && <p className="bcin-canh">Lưu nhận định đã sửa sẽ đưa báo cáo về Bản nháp — cần duyệt lại trước khi gửi.</p>}
              {hoiGui && (
                <div className="bcin-hoi" role="alertdialog" aria-label="Xác nhận gửi">
                  <span>Duyệt và gửi nhận định cùng tệp PDF báo cáo <b>{bc.ten_pham_vi} · {kyNgan(bc)}</b> sang nhóm Telegram <b>{cfg.ten}</b>?</span>
                  <div><button className="bcin-nut" onClick={() => setHoiGui(false)}>Huỷ</button>
                    <button className="btn btn-ai odn-nut-chinh" onClick={gui}>Gửi ngay</button></div>
                </div>)}
              <XemTruoc bc={bc} nd={nd} setNd={setNd} />
              {(bc.nhat_ky || []).length > 0 && (
                <section className="bcin-nk">
                  <button className="bcin-nk-dau" onClick={() => setMoNk((x) => !x)} aria-expanded={moNk}>Nhật ký báo cáo ({(bc.nhat_ky || []).length}) <span>{moNk ? 'Thu gọn' : 'Xem'}</span></button>
                  {moNk && <ul>{[...bc.nhat_ky].reverse().map((x, i) => (
                    <li key={i}><b>{lucNgan(x.luc)}</b><span>{VIEC[x.viec] || x.viec}{x.nhom ? ' · nhóm ' + x.nhom : ''}</span><em>{x.ten || x.ma}</em></li>))}</ul>}
                </section>)}
            </>}
          </section>
        </div>
      </div>
    </div>
  );
}

// Bản xem trước trên màn — cùng số với PDF (đọc du_lieu đã chốt). Bản PDF đầy đủ hơn (từng cửa hàng / tài khoản, mẫu bán chạy, biến động, phiếu hỗ trợ).
function XemTruoc({ bc, nd, setNd }) {
  const v = bc.du_lieu || {};
  const t = v.tong || {};
  const cc = v.co_cau || {};
  const n = Math.max(1, n0(v.so_ngay));
  const nTr = Math.max(1, n0(v.truoc?.so_ngay));
  const duTr = !!v.truoc?.du;
  const mot = n === 1;
  const tb = (x) => n0(x) / n;
  const tbT = (x) => (duTr && x != null ? n0(x) / nTr : null);
  const dt = n0(t.dt), don = n0(t.don), sl = n0(t.sl);
  const lop = (a, b) => { if (b == null || !(n0(b) > 0)) return ''; const x = n0(a) / n0(b) - 1; return x > 0.005 ? 'tang' : x < -0.005 ? 'giam' : ''; };
  const lechTxt = (a, b) => (b == null ? '—' : ptLech(a, b));
  const sale = dt > 0 ? (n0(t.sale_dt) / dt) * 100 : null;
  const saleTr = duTr && n0(t.dt_tr) > 0 ? (n0(t.sale_dt_tr) / n0(t.dt_tr)) * 100 : null;
  const soKy = SO_KY[bc.kieu] || 'So kỳ trước';
  const kpi = [
    [moiNgay(TEN.dt, mot), ngh(tb(dt)), lechTxt(tb(dt), tbT(t.dt_tr)), lop(tb(dt), tbT(t.dt_tr)), duTr ? `kỳ trước ${ngh(tbT(t.dt_tr))}` : ''],
    [moiNgay(TEN.don, mot), fmt(tb(don)), lechTxt(tb(don), tbT(t.don_tr)), lop(tb(don), tbT(t.don_tr)), duTr ? `kỳ trước ${fmt(tbT(t.don_tr))}` : ''],
    [TEN.gtd, ngh(dt / (don || NaN)), lechTxt(dt / (don || NaN), duTr && n0(t.don_tr) ? n0(t.dt_tr) / n0(t.don_tr) : null), lop(dt / (don || NaN), duTr && n0(t.don_tr) ? n0(t.dt_tr) / n0(t.don_tr) : null), ''],
    [TEN.gsp, ngh(dt / (sl || NaN)), '', '', `${TEN.spd}: ${fmt(sl / (don || NaN), 2)}`],
    [TEN.psale, sale == null ? '—' : fmt(sale, 1) + '%', '', '', saleTr != null ? `kỳ trước ${fmt(saleTr, 1)}%` : ''],
    [moiNgay(TEN.pk, mot), ngh(tb(t.pk_dt)), '', '', 'tính riêng, không cộng vào doanh thu'],
  ];
  const [sx, setSx] = useState({ k: 'dt', tang: false });
  const loai = v.loai, motKenh = loai === 'KV' && (v.kenh || []).length <= 1;   // NEW - 3.249.0 (SQL 442): khu vực chỉ tính bán tại cửa hàng; bản lập trước đó còn 3 kênh vẫn xem được
  if (motKenh && v.t11?.du && n0(t.dt_11) > 0 && bc.tu > '2026-11-30') kpi[5] = ['Trung bình tháng 11', ngh(n0(t.dt_11) / 30), lechTxt(tb(dt), n0(t.dt_11) / 30), lop(tb(dt), n0(t.dt_11) / 30), ''];
  // bảng chính: kênh (Tổng / khu vực) hoặc nguồn (Online)
  const dongChinh = useMemo(() => {
    const a = (loai === 'TONG' || loai === 'KV' ? v.kenh || [] : v.nguon || []).map((r) => ({ ...r, mau: KENH_MAU[r.ma] || KENH_MAU[r.kenh] || '#8C9BAB' }));
    const g = (r) => (sx.k === 'ten' ? r.ten : sx.k === 'lech' ? (duTr && n0(r.dt_tr) > 0 ? n0(r.dt) / n / (n0(r.dt_tr) / nTr) : -9) : n0(r[sx.k]));
    return a.sort((x, y) => { const p = g(x), q = g(y); const k = typeof p === 'string' ? p.localeCompare(q, 'vi') : p - q; return sx.tang ? k : -k; });
  }, [bc.id, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const dau = (k, chu, cls = '') => (
    <th className={cls} aria-sort={sx.k === k ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => setSx((s) => ({ k, tang: s.k === k ? !s.tang : k === 'ten' }))}>{chu}{sx.k === k ? (sx.tang ? ' ▲' : ' ▼') : ''}</button>
    </th>);
  const phan = [[TEN.bhc, cc.bh_c, MAU.bhC], [TEN.bhs, cc.bh_s, MAU.bhS], [TEN.nvc, cc.nv_c, MAU.nvC], [TEN.nvs, cc.nv_s, MAU.nvS]];
  const kv = (v.kv_bang || []).filter((r) => r.ma !== '' || loai === 'TONG');
  const chuoi = v.chuoi || [];
  const maxC = Math.max(1, ...chuoi.map((c) => n0(c.dt)));
  const coKv = kv.length > 1 && (loai === 'TONG' || loai === 'ONL_CH' || (v.kv || []).length > 1);
  const tieuChinh = loai === 'TONG' || loai === 'KV' ? 'Cơ cấu theo kênh' : 'Cơ cấu theo nguồn';

  return (
    <article className="bcin-giay">
      <header className="bcin-giay-dau">
        <small>NÓN SƠN · BÁO CÁO DOANH THU &amp; HÀNG HÓA</small>
        <h3>Báo cáo {KIEU_TEN[bc.kieu]} · {bc.ten_pham_vi}</h3>
        <span>{kyNgan(bc)} · {fmt(n)} ngày · so với {v.truoc?.nhan} ({v.truoc?.nhan_ky}){duTr ? '' : ' — chưa đủ số liệu kỳ trước'}<em className="bcdt-dv">{DON_VI}</em></span>
        <span>Lập bởi {bc.ten_nguoi_tao || bc.nguoi_tao} lúc {new Date(bc.tao_luc).toLocaleString('vi-VN')} · số liệu bán đến {ngayVN(v.ngay_moi)}{v.so_ch ? ` · ${fmt(v.so_ch)} cửa hàng` : ''}</span>
      </header>

      {(v.ghi_chu || []).map((g) => <p key={g} className="bcin-canh">Lưu ý: {g}</p>)}

      <div className="bcin-kpi">
        {kpi.map(([ten, so, l, c, phu]) => (
          <div key={ten} className="bcin-k"><span>{ten}</span><b>{so}</b><small>{l && l !== '—' && <em className={c}>{l}</em>} {phu}</small></div>))}
      </div>

      <label className="bcin-nd">
        <span>Nhận định và đề xuất {bc.trang_thai !== 'nhap' ? '(sửa và lưu sẽ đưa báo cáo về Bản nháp)' : '(sửa trực tiếp, mỗi dòng một ý; dòng bắt đầu bằng "Đề xuất:" / "Lưu ý:" in thành khối riêng)'}</span>
        <textarea value={nd} onChange={(e) => setNd(e.target.value)} rows={Math.min(18, Math.max(7, nd.split('\n').length + 2))} />
      </label>

      <div className={motKenh ? '' : 'bcin-hai'}>
        {!motKenh && <div>
          <h4>{tieuChinh}</h4>
          <div className="bcin-cuon">
            <table className="bcin-bang">
              <thead><tr>{dau('ten', loai === 'TONG' || loai === 'KV' ? TEN.kenh : 'Nguồn')}{dau('dt', moiNgay(TEN.dt, mot), 'tien')}<th className="so">{TEN.ty}</th>{dau('lech', soKy, 'so')}{dau('don', moiNgay(TEN.don, mot), 'so')}</tr></thead>
              <tbody>{dongChinh.map((r) => (
                <tr key={r.ma}><td><i className="bcin-cham" style={{ background: r.mau }} />{r.ten}</td><td className="tien">{ngh(tb(r.dt))}</td>
                  <td className="so">{dt ? fmt((n0(r.dt) / dt) * 100, 1) + '%' : '—'}</td>
                  <td className={'so ' + lop(tb(r.dt), tbT(r.dt_tr))}>{lechTxt(tb(r.dt), tbT(r.dt_tr))}</td><td className="so">{fmt(tb(r.don))}</td></tr>))}</tbody>
              <tfoot><tr><td>Tổng</td><td className="tien">{ngh(tb(dt))}</td><td className="so">100%</td><td className={'so ' + lop(tb(dt), tbT(t.dt_tr))}>{lechTxt(tb(dt), tbT(t.dt_tr))}</td><td className="so">{fmt(tb(don))}</td></tr></tfoot>
            </table>
          </div>
        </div>}
        <div>
          <h4>Cơ cấu ngành hàng</h4>
          <div className="bcin-thanh-tt">{phan.map(([ten, x, m]) => n0(x?.dt) > 0 && <i key={ten} style={{ flex: n0(x.dt), background: m }} title={ten} />)}</div>
          <table className="bcin-bang">
            <thead><tr><th>{TEN.ng}</th><th className="tien">{moiNgay(TEN.dt, mot)}</th><th className="so">{moiNgay(TEN.sl, mot)}</th><th className="so">{TEN.ty}</th></tr></thead>
            <tbody>{phan.map(([ten, x, m]) => (
              <tr key={ten}><td><i className="bcin-cham" style={{ background: m }} />{ten}</td><td className="tien">{ngh(tb(x?.dt))}</td>
                <td className="so">{fmt(tb(x?.sl), mot ? 0 : 1)}</td><td className="so">{dt ? fmt((n0(x?.dt) / dt) * 100, 1) + '%' : '—'}</td></tr>))}</tbody>
            <tfoot><tr><td>Tổng</td><td className="tien">{ngh(tb(dt))}</td><td className="so">{fmt(tb(sl), mot ? 0 : 1)}</td><td className="so">100%</td></tr></tfoot>
          </table>
        </div>
      </div>

      {coKv && <>
        <h4>Theo khu vực <small>{moiNgay(TEN.dt, mot).toLowerCase()}</small></h4>
        <div className="bcin-kv">{kv.map((r) => {
          const x = loai === 'ONL_CH' ? r.onl_ch : r.dt;
          return (
            <div key={r.ma || 'khac'}><i style={{ background: KVM[r.ma] || '#8C9BAB' }} /><span>{r.ten || KV_TEN[r.ma]}</span><b>{ngh(tb(x))}</b>
              <em className={lop(tb(r.dt), tbT(r.dt_tr))}>{lechTxt(tb(r.dt), tbT(r.dt_tr))}</em></div>);
        })}</div>
      </>}

      <h4>Diễn biến theo ngày <small>doanh thu · cột nhạt là ngày trước kỳ</small></h4>
      <div className="bcin-cot" role="img" aria-label="Doanh thu theo ngày">
        {chuoi.map((c, i) => (
          <div key={c.ngay} title={`${thuCua(c.ngay)} ${ddmm(c.ngay)}: ${TEN.dt.toLowerCase()} ${ngh(c.dt)} · ${TEN.don.toLowerCase()} ${fmt(c.don)}`}>
            <i style={{ height: (n0(c.dt) / maxC) * 100 + '%', background: c.ngay >= bc.tu && c.ngay <= bc.den ? MAU.tealDam : '#BFD9D6' }} />
            {(chuoi.length <= 16 || i % 3 === 0 || i === chuoi.length - 1) && <span>{ddmm(c.ngay).slice(0, 2)}</span>}
          </div>))}
      </div>
      <p className="bcin-mo">Bản PDF (A4) có thêm: {loai === 'KV' ? 'doanh thu từng cửa hàng, ' : loai === 'TONG' ? 'chi tiết theo nguồn, ' : 'từng tài khoản / shop, '}mẫu bán chạy, màu, biến động bất thường, đơn vị tăng / giảm mạnh{loai === 'KV' || loai === 'TONG' ? ', phiếu hỗ trợ đang mở' : ''} và dòng duyệt.</p>
    </article>
  );
}
