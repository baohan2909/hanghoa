// NEW - 3.239.0: thẻ "AI giám sát" trong Sale cửa hàng (SQL 381 · Edge ai-giam-sat)
// Báo cáo sáng của AI (4 biểu đồ dựng lại y như ảnh gửi Telegram + nhận định), danh sách tín hiệu theo mức,
// cảnh báo trong ngày; Điều phối / Quản trị đánh dấu "Đã xử lý"; Quản trị bấm "Phân tích ngay" (chạy thử, không gửi Telegram).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../../lib/supabase.js';
import { Sel } from '../../lib/ui.jsx';
import { IcAlert } from '../../lib/icons.jsx';
import { veTongQuan, veXuHuong, veKhuVuc, veMaBanChay } from '../../../edge/sgs-bieu-do.ts';

const MUC = [['KHAN', 'Khẩn cấp', 'do'], ['CANH_BAO', 'Cảnh báo', 'cam'], ['THONG_TIN', 'Thông tin', 'lam'], ['TICH_CUC', 'Tích cực', 'xanh']];
const MUC_LOP = Object.fromEntries(MUC.map(([k, , l]) => [k, l]));
const LOAI = {
  HET_HANG: 'Hết hàng', SAP_HET: 'Sắp hết hàng', DU_THUA: 'Tồn không bán', KHO_CAN: 'Kho sale không đủ', DT_KHONG: 'Không có doanh thu',
  DT_GIAM: 'Doanh thu giảm', DT_TANG: 'Doanh thu tăng', HQ_THAP: 'Hiệu quả triển khai thấp', SB_GIAM: 'Sức bán giảm', TOP_TANG: 'Tăng trưởng tốt',
  DT_GIO_THAP: 'Doanh thu trong ngày thấp', DT_GIO_CAO: 'Doanh thu trong ngày cao',
};
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const gio = (s) => (s ? new Date(s).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) : '');
const isoVn = (s) => new Date(new Date(s).getTime() + 7 * 3600000).toISOString().slice(0, 10);
const ngayGio = (s) => { if (!s) return ''; const x = isoVn(s); return `${gio(s)} ${x.slice(8, 10)}/${x.slice(5, 7)}`; };
const vn = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '');
const thongBao = (e) => (/could not find|does not exist|PGRST202/i.test(e?.message || '') ? 'Máy chủ chưa cập nhật phần AI giám sát' : e?.message || 'Không tải được');

// nội dung AI (HTML Telegram: chỉ <b> <i> <code>) -> HTML an toàn; chấm màu thay emoji mức, bỏ các emoji khác
function htmlBaoCao(s) {
  const an = String(s || '').replace(/<(?!\/?(b|i|code)>)/g, '&lt;');
  const cham = an.replace(/🔴/g, '\u0001do\u0002').replace(/🟠/g, '\u0001cam\u0002').replace(/🔵/g, '\u0001lam\u0002').replace(/🟢/g, '\u0001xanh\u0002')
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\u0001(\w+)\u0002\s*/g, '<i class="sgs-cham $1"></i>');
  return cham.split('\n').map((l) => {
    const t = l.trim();
    if (!t) return '<div class="sgs-nd-cach"></div>';
    if (/^(<i class="sgs-cham \w+"><\/i>)?\s*<b>[^<]*<\/b>(\s*(<i>)?\([^)]*\)(<\/i>)?)?\s*$/.test(t) && !/^•/.test(t)) return `<div class="sgs-nd-h">${t}</div>`;
    return `<div class="sgs-nd-l${/^\s{2,}|^<i>Đề xuất|^<i>Xử lý/.test(l) ? ' phu' : ''}">${t}</div>`;
  }).join('');
}

// NEW - 3.242.x: pCh (mảng mã cửa hàng | null) → đọc fn_bc_sgs (SQL 395): chỉ tín hiệu của cửa hàng trong phạm vi quyền ∩ pCh (null = mọi cửa hàng được xem);
//   báo cáo sáng + cảnh báo trong ngày (số toàn chiến dịch) chỉ hiện cho quyền Tổng / tài khoản Sale cửa hàng. Không truyền pCh → fn_sgs_xem như cũ.
export default function AiGiamSat({ user, baoToast, lan, pCh }) {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [lanTai, setLanTai] = useState(0);
  const [muc, setMuc] = useState('');
  const [tt, setTt] = useState('chua');
  const [q, setQ] = useState('');
  const [dangChay, setDangChay] = useState(false);
  const [phong, setPhong] = useState(null);
  const [dangDanh, setDangDanh] = useState(new Set());
  const laQl = ['DIEU_PHOI', 'ADMIN'].includes(user.vai_tro);
  const laAdmin = user.vai_tro === 'ADMIN';

  const theoPv = pCh !== undefined;
  const khoaCh = theoPv ? JSON.stringify(pCh) : '';
  const tai = useCallback(() => (theoPv ? sb.rpc('fn_bc_sgs', { p_token: user.token, p_ngay: null, p_ch: pCh }) : sb.rpc('fn_sgs_xem', { p_token: user.token, p_ngay: null })).then(({ data, error }) => {
    if (error) setLoi(thongBao(error)); else { setD(data); setLoi(''); }
    return data;
  }), [user.token, khoaCh]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { tai(); }, [tai, lan, lanTai]);

  useEffect(() => {
    if (phong == null) return undefined;
    const h = (e) => { if (e.key === 'Escape') setPhong(null); else if (e.key === 'ArrowRight') setPhong((p) => Math.min(p + 1, 3)); else if (e.key === 'ArrowLeft') setPhong((p) => Math.max(p - 1, 0)); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [phong]);
  const bc = d?.bao_cao, cfg = d?.cfg || {};
  const hinh = useMemo(() => {
    const du = bc?.du_lieu;
    if (!du?.tong) return [];
    const dd = { ...du, ngay_bao: isoVn(bc.tao_luc) };
    const ve = [['Tổng quan', () => veTongQuan(dd, cfg)], ['Xu hướng 14 ngày', () => (du.chuoi?.length ? veXuHuong(dd, du.chuoi) : '')],
      ['Theo khu vực', () => veKhuVuc(dd)], ['Mã bán chạy', () => veMaBanChay(dd)]];
    return ve.map(([ten, f]) => { try { return [ten, f()]; } catch { return [ten, '']; } }).filter(([, s]) => s);
  }, [bc, cfg]);
  const nd = useMemo(() => htmlBaoCao(bc?.noi_dung), [bc]);

  const ds = d?.tin_hieu || [];
  const dem = useMemo(() => { const m = {}; ds.forEach((t) => { if (tt === 'tat' || (tt === 'chua') === !t.xu_ly_luc) m[t.muc] = (m[t.muc] || 0) + 1; }); return m; }, [ds, tt]);
  const loc = ds.filter((t) => (!muc || t.muc === muc) && (tt === 'tat' || (tt === 'chua' ? !t.xu_ly_luc : !!t.xu_ly_luc))
    && (!q.trim() || `${t.tieu_de} ${t.ma_ch || ''} ${t.ma || ''} ${t.chi_tiet || ''}`.toLowerCase().includes(q.trim().toLowerCase())));

  const danh = async (ids, bo) => {
    setDangDanh((s) => new Set([...s, ...ids]));
    const { error } = await sb.rpc('fn_sgs_xu_ly', { p_token: user.token, p_ids: ids, p_bo: bo });
    setDangDanh((s) => { const t = new Set(s); ids.forEach((i) => t.delete(i)); return t; });
    if (error) { baoToast?.('Chưa lưu được: ' + thongBao(error)); return; }
    baoToast?.(bo ? 'Đã bỏ đánh dấu' : ids.length > 1 ? `Đã đánh dấu ${ids.length} tín hiệu là đã xử lý` : 'Đã đánh dấu đã xử lý');
    setLanTai((x) => x + 1);
  };

  const chayNgay = async () => {
    setDangChay(true);
    const truoc = bc?.id || 0;
    const { data, error } = await sb.rpc('fn_sgs_chay', { p_token: user.token, p_kieu: 'SANG', p_thu: true });
    if (error) { setDangChay(false); baoToast?.('Chưa chạy được: ' + thongBao(error)); return; }
    void data;
    baoToast?.('Đã gửi yêu cầu phân tích — kết quả hiện trong 1–3 phút');
    let xong = false;
    for (let i = 0; i < 24 && !xong; i++) {
      await new Promise((r) => setTimeout(r, 10000));
      const x = await tai();
      xong = (x?.bao_cao?.id || 0) > truoc && !!x?.bao_cao?.thu;
    }
    setDangChay(false);
    baoToast?.(xong ? 'Đã có kết quả phân tích mới' : 'Chưa có kết quả sau 4 phút — bấm Làm mới để xem lại');
  };

  if (loi && !d) return <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={() => setLanTai((x) => x + 1)}>Thử lại</button></div>;
  if (!d) return <div className="sc5-cho">Đang tải…</div>;

  const ngayBc = bc ? isoVn(bc.tao_luc) : null;
  return (
    <div className="sgs">
      <section className="sgs-dau">
        <div className="sgs-dau-chu">
          <b>AI giám sát Sale cửa hàng{d.gioi_han ? ' · cửa hàng trong phạm vi được xem' : ''}</b>
          <span>Báo cáo sáng {cfg.gio_sang || '07:30'} · quét cảnh báo mỗi 60 phút từ {String(cfg.tu_gio ?? 8).padStart(2, '0')}:00 đến {String(cfg.den_gio ?? 22).padStart(2, '0')}:00
            {cfg.nhom ? <> · gửi nhóm Telegram <b>{cfg.nhom}</b></> : ''}</span>
        </div>
        <div className="sgs-dau-phai">
          <span className={'sgs-trang ' + (cfg.bat ? 'bat' : 'tat')}><i />{cfg.bat ? 'Đang hoạt động' : 'Đang tắt'}</span>
          {d.lan_quet && <span className="sgs-quet">Lần quét gần nhất {ngayGio(d.lan_quet)}</span>}
          {laAdmin && <button className="btn btn-ai" onClick={chayNgay} disabled={dangChay} title="Chạy thử: lưu kết quả trong app, không gửi Telegram">
            {dangChay ? 'Đang phân tích…' : 'Phân tích ngay'}</button>}
        </div>
      </section>

      {bc ? (
        <section className="sgs-bc">
          <div className="sgs-bc-dau">
            <div>
              <h2>Báo cáo sáng · {THU[new Date(ngayBc + 'T12:00:00').getDay()]} {vn(ngayBc)}</h2>
              <span>Số liệu ngày {vn(bc.ngay)} · lập lúc {gio(bc.xong_luc || bc.tao_luc)}{bc.gui_tg && !bc.thu ? ` · đã gửi ${bc.gui_tg.split(' · ')[0]}` : ''}</span>
            </div>
            <div className="sgs-bc-chip">
              {bc.thu && <span className="sgs-chip xam">Chạy thử · không gửi Telegram</span>}
              {bc.trang_thai === 'XONG' ? <span className="sgs-chip teal">AI phân tích</span>
                : <span className="sgs-chip cam" title={bc.loi || ''}>Bản tự động theo luật</span>}
            </div>
          </div>
          {bc.trang_thai !== 'XONG' && bc.loi && <div className="odn-bao vang sgs-loi"><IcAlert /> AI chưa phân tích được: {bc.loi.split(' FableAI')[0]}</div>}
          {hinh.length > 0 && (
            <div className="sgs-hinh">
              {hinh.map(([ten, svg], i) => (
                <button key={ten} className="sgs-hinh-o" onClick={() => setPhong(i)} aria-label={'Phóng to ' + ten}>
                  <span className="sgs-hinh-svg" dangerouslySetInnerHTML={{ __html: svg }} />
                  <em>{ten}</em>
                </button>))}
            </div>)}
          <article className="sgs-nd" dangerouslySetInnerHTML={{ __html: nd }} />
        </section>
      ) : d.gioi_han ? null : <div className="sc5-cho">Chưa có báo cáo sáng. Báo cáo đầu tiên được lập lúc {cfg.gio_sang || '07:30'}.</div>}

      <section className="sgs-th">
        <div className="sgs-th-dau">
          <h2>Tín hiệu hôm nay và hôm qua</h2>
          <div className="sgs-muc" role="group" aria-label="Mức">
            <button className={!muc ? 'on' : ''} onClick={() => setMuc('')}>Tất cả <b>{Object.values(dem).reduce((a, b) => a + b, 0)}</b></button>
            {MUC.map(([k, t, l]) => (
              <button key={k} className={muc === k ? 'on' : ''} onClick={() => setMuc(muc === k ? '' : k)}><i className={'sgs-cham ' + l} />{t} <b>{dem[k] || 0}</b></button>))}
          </div>
        </div>
        <div className="sgs-th-loc">
          <Sel value={tt} onChange={setTt} options={[{ value: 'chua', label: 'Chưa xử lý' }, { value: 'da', label: 'Đã xử lý' }, { value: 'tat', label: 'Tất cả trạng thái' }]} />
          <label className="sc5-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm cửa hàng, mã hàng" aria-label="Tìm tín hiệu" /></label>
          <span className="sgs-th-so">{loc.length} tín hiệu</span>
          {laQl && tt === 'chua' && loc.length > 1 && <button className="sc5-nut phu" onClick={() => danh(loc.map((t) => t.id), false)}>Đánh dấu {loc.length} tín hiệu đã xử lý</button>}
        </div>
        <div className="sgs-ds">
          {loc.map((t) => (
            <div key={t.id} className={'sgs-tin ' + MUC_LOP[t.muc] + (t.xu_ly_luc ? ' xong' : '')}>
              <i className={'sgs-cham ' + MUC_LOP[t.muc]} />
              <div className="sgs-tin-nd">
                <b>{t.tieu_de}</b>
                {t.chi_tiet && <p>{t.chi_tiet}</p>}
                {t.de_xuat && <p className="dx"><span>Đề xuất:</span> {t.de_xuat}</p>}
                <small>{LOAI[t.loai] || t.loai} · phát hiện {ngayGio(t.lan_dau)}{t.so_lan > 1 ? ` · ${t.so_lan} lần quét` : ''}
                  {t.bao_luc ? ` · đã báo ${ngayGio(t.bao_luc)}` : ''}{t.xu_ly_luc ? ` · đã xử lý ${ngayGio(t.xu_ly_luc)} bởi ${t.xu_ly_boi || ''}` : ''}</small>
              </div>
              {laQl && <button className={'sc5-nut' + (t.xu_ly_luc ? ' phu' : '')} disabled={dangDanh.has(t.id)} onClick={() => danh([t.id], !!t.xu_ly_luc)}>
                {t.xu_ly_luc ? 'Bỏ đánh dấu' : 'Đã xử lý'}</button>}
            </div>))}
          {!loc.length && <div className="sgs-trong">{tt === 'chua' ? 'Không còn tín hiệu chưa xử lý.' : 'Không có tín hiệu.'}</div>}
        </div>
      </section>

      {(d.canh_bao || []).length > 0 && (
        <section className="sgs-cb">
          <h2>Cảnh báo trong ngày</h2>
          {d.canh_bao.map((c) => (
            <details key={c.id} className="sgs-cb-o">
              <summary><b>{gio(c.tao_luc)}</b><span>{c.trang_thai === 'XONG' ? 'AI phân tích' : c.trang_thai === 'CHO_AI' ? 'Đang phân tích' : 'Bản tự động theo luật'}{c.thu ? ' · chạy thử' : c.gui_tg ? ' · đã gửi Telegram' : ''}</span></summary>
              <article className="sgs-nd" dangerouslySetInnerHTML={{ __html: htmlBaoCao(c.telegram) }} />
            </details>))}
        </section>)}

      {phong != null && hinh[phong] && createPortal(
        <div className="modal-nen sgs-phong" onClick={() => setPhong(null)}>
          <div className="sgs-phong-hop" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={hinh[phong][0]}>
            <div className="sgs-phong-dau">
              <b>{hinh[phong][0]}</b><span>{phong + 1} / {hinh.length}</span>
              <button className="sc5-nut phu" disabled={phong === 0} onClick={() => setPhong(phong - 1)}>Trước</button>
              <button className="sc5-nut phu" disabled={phong === hinh.length - 1} onClick={() => setPhong(phong + 1)}>Sau</button>
              <button className="modal-x" onClick={() => setPhong(null)} aria-label="Đóng">✕</button>
            </div>
            <div className="sgs-phong-than" dangerouslySetInnerHTML={{ __html: hinh[phong][1] }} />
          </div>
        </div>, document.body)}
    </div>
  );
}
