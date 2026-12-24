// NEW - 3.247.0: góp ý báo cáo gửi qua Telegram (SQL 438) và những điều hệ thống đã nhớ để viết báo cáo lần sau. Quản trị và Điều phối xem; chỉ Quản trị sửa.
import { useState } from 'react';
import { goiPt, useTaiPt } from '../chung.js';
import { gioVN } from '../../../lib/bcai/pdf.js';
import { ddmm } from '../../../lib/bcai/du_lieu.js';
import { Dang, Loi } from './bo.jsx';
import './ncbk.css';

const TEN_PHAN = { chung: 'Cả báo cáo', tong: 'Tổng quan', ch: 'Từng cửa hàng', sale: 'Chương trình sale', doi: 'Đội sale', online: 'Bán online', hang: 'Hàng hóa', gu: 'Khách ưa chuộng', khach: 'Khách không mua', ton: 'Tồn kho', luan: 'Luân chuyển', cong: 'Giờ công', ngoai: 'Tác động bên ngoài', de_xuat: 'Đề xuất', van: 'Cách viết' };
const TEN_TT = { cho_duyet: 'Chờ duyệt người gửi', cho: 'Đang chờ xử lý', dang: 'Đang xử lý', xong: 'Xong', loi: 'Lỗi', bo: 'Đã bỏ', chua_doc: 'Chưa đọc được' }, TEN_Y = { nho: 'Đã nhớ', sua: 'Đã sửa', hoi: 'Trả lời', khong_lam: 'Chưa làm được', khac: 'Ghi nhận' };
const NGUON = { goc: 'có sẵn', gop_y: 'từ góp ý', tay: 'thêm tay' };

export function TheGopY({ the, setThe }) {
  return <div className="ncgy-the" role="tablist">{[['bc', 'Báo cáo'], ['gy', 'Góp ý'], ['hieu', 'Điều đã nhớ']].map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={the === k} className={the === k ? 'on' : undefined} onClick={() => setThe(k)}>{t}</button>)}</div>;
}
function SuaDieu({ dau, nut, luu, huy, dang }) {   // ô viết một điều cần nhớ
  const [dieu, setDieu] = useState(dau.dieu || ''), [phan, setPhan] = useState(dau.phan || 'chung'), [moi, setMoi] = useState(true), n = dieu.trim().length;
  return (
    <div>
      <textarea aria-label="Điều cần nhớ" maxLength={320} value={dieu} onChange={(e) => setDieu(e.target.value)} />
      <div className="ncgy-sua">
        <select aria-label="Áp dụng cho phần" value={phan} onChange={(e) => setPhan(e.target.value)}>{Object.entries(TEN_PHAN).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        {dau.id ? null : <label className="chon"><input type="checkbox" checked={moi} onChange={(e) => setMoi(e.target.checked)} />Dùng cho mọi khu vực</label>}
        <button type="button" className="ncbc-phu dam" disabled={dang || n < 12} onClick={() => luu({ dieu: dieu.trim(), phan, moi_khu_vuc: moi })}>{nut}</button><button type="button" className="ncbc-phu" onClick={huy}>Đóng</button>
        <span className="phu">{n < 12 ? 'Viết ít nhất 12 ký tự' : `${n} / 320 ký tự`}</span>
      </div>
    </div>);
}

export default function GopY({ ctx, the, bcId, moBc }) {
  const { user, kv, baoToast } = ctx, [lan, setLan] = useState(0), [rieng, setRieng] = useState(false), [sua, setSua] = useState(null), [dang, setDang] = useState(false);
  const t = useTaiPt(true, 'fn_bcai_gop_y', { p_token: user.token, p_kv: kv, p_bc_id: rieng ? bcId : null, p_gioi_han: 60 }, `${kv}|${rieng ? bcId : ''}|${ctx.lan}|${lan}`), d = t.d, ad = !!d?.sua_duoc;
  const dat = async (viec, p, xong) => { if (dang) return; setDang(true); try { await goiPt('fn_bcai_gop_y_dat', { p_token: user.token, p_kv: kv, p_viec: viec, p }); baoToast(xong); setSua(null); setLan((x) => x + 1); } catch (e) { baoToast(e?.message || String(e)); } finally { setDang(false); } };
  if (t.loi) return <div className="ncgy"><Loi chu={t.loi} thuLai={() => setLan((x) => x + 1)} /></div>;
  if (!d) return <div className="ncgy"><Dang chu="Đang mở góp ý…" /></div>;
  if (the === 'hieu') {
    const ds = d.hieu || [], cho = ds.filter((h) => h.cho_duyet), con = ds.filter((h) => !h.cho_duyet), phan = Object.keys(TEN_PHAN).filter((p) => con.some((h) => h.phan === p));
    const mot = (h) => (sua === h.id ? <li key={h.id}><SuaDieu dau={h} nut="Lưu" dang={dang} huy={() => setSua(null)} luu={(p) => dat('hieu_sua', { id: h.id, dieu: p.dieu, phan: p.phan }, 'Đã lưu')} /></li> : (
      <li key={h.id} className={h.bat || h.cho_duyet ? undefined : 'tat'}><p>{h.dieu}</p><p className="phu">{[NGUON[h.nguon], h.nguoi, h.moi_khu_vuc ? 'mọi khu vực' : 'riêng khu vực này', h.bi_thay ? 'đã có điều mới thay' : '', h.bat || h.cho_duyet ? '' : 'đang tắt'].filter(Boolean).join(', ')}</p>
        {ad && <div className="ncgy-nut"><button type="button" className={'ncbc-phu' + (h.cho_duyet ? ' dam' : '')} disabled={dang} onClick={() => dat('hieu_sua', { id: h.id, bat: h.cho_duyet ? true : !h.bat }, h.cho_duyet ? 'Đã duyệt, dùng từ báo cáo sau' : h.bat ? 'Đã tắt' : 'Đã bật')}>{h.cho_duyet ? 'Duyệt' : h.bat ? 'Tắt' : 'Bật'}</button>{h.cho_duyet ? <button type="button" className="ncbc-phu" disabled={dang} onClick={() => dat('hieu_sua', { id: h.id, bat: false }, 'Đã bỏ qua')}>Không dùng</button> : null}<button type="button" className="ncbc-phu" onClick={() => setSua(h.id)}>Sửa</button></div>}</li>));
    return (
      <section className="ncgy"><h2>Điều đã nhớ</h2>
        <div className="ncgy-loc"><p className="phu">Mỗi báo cáo mới đều viết theo những điều đang bật.</p>{ad && sua !== 'moi' ? <button type="button" className="ncbc-phu dam" onClick={() => setSua('moi')}>Thêm điều cần nhớ</button> : null}</div>
        {sua === 'moi' && <SuaDieu dau={{}} nut="Thêm" dang={dang} huy={() => setSua(null)} luu={(p) => dat('hieu_them', p, 'Đã thêm, dùng từ báo cáo sau')} />}
        {cho.length > 0 && <><h3>Chờ duyệt</h3><ul className="ncgy-ds">{cho.map(mot)}</ul></>}
        {phan.map((p) => <div key={p}><h3>{TEN_PHAN[p]}</h3><ul className="ncgy-ds">{con.filter((h) => h.phan === p).map(mot)}</ul></div>)}
        {!ds.length && <p>Chưa có điều nào được ghi nhớ.</p>}
      </section>);
  }
  const ct = d.cong_tac || {}, nguoi = d.nguoi || [], choDuyet = nguoi.filter((n) => !n.bat && n.cho > 0), duoc = nguoi.filter((n) => n.bat);
  return (
    <section className="ncgy"><h2>Góp ý</h2>
      <div className="ncgy-loc"><p className="phu">{ct.nhan === false ? 'Đang tạm dừng nhận góp ý từ Telegram.' : 'Trả lời tin báo cáo trong nhóm Telegram để góp ý.'}</p>{bcId ? <label className="chon"><input type="checkbox" checked={rieng} onChange={(e) => setRieng(e.target.checked)} />Chỉ báo cáo đang mở</label> : null}</div>
      {ad && choDuyet.length > 0 && <><h3>Người gửi chờ duyệt</h3><ul className="ncgy-ds">{choDuyet.map((n) => <li key={n.tg_id}><p><b>{n.ten}</b>{n.ten_dn ? ` (@${n.ten_dn})` : ''}, {n.cho} tin đang chờ</p><div className="ncgy-nut"><button type="button" className="ncbc-phu dam" disabled={dang} onClick={() => dat('nguoi', { tg_id: n.tg_id, bat: true, vai: 'gop_y' }, 'Đã cho phép góp ý')}>Cho phép góp ý</button></div></li>)}</ul></>}
      {(d.gop_y || []).length ? <ul className="ncgy-ds">{d.gop_y.map((x) => (
        <li key={x.id}>
          <div className="ncgy-dau"><p><b>{x.nguoi}</b> <span className="phu">{gioVN(x.luc)}, về {x.kieu === 'tuan' ? 'báo cáo tuần đến' : 'báo cáo ngày'} {ddmm(x.ngay)}</span></p><span className={'ncgy-tt ' + x.trang_thai}>{TEN_TT[x.trang_thai] || x.trang_thai}</span></div>
          {x.trich ? <blockquote className="ncgy-trich">{x.trich}</blockquote> : null}<p className="ncgy-nguyen">{x.noi_dung || (x.co_hinh ? 'Gửi hình, không kèm chữ' : '')}{x.noi_dung && x.co_hinh ? <span className="phu"> (có kèm hình)</span> : null}</p>
          {(x.y || []).length > 0 && <ul className="ncgy-y">{x.y.map((y, i) => <li key={i}><b className={y.loai}>{TEN_Y[y.loai] || TEN_Y.khac}</b><span>{y.loai === 'hoi' ? y.tra_loi || y.tom_tat : y.loai === 'khong_lam' ? [y.tom_tat, y.ly_do].filter(Boolean).join('. ') : y.dieu || y.tom_tat || y.yeu_cau}{y.phan && TEN_PHAN[y.phan] ? <span className="phu"> ({TEN_PHAN[y.phan]})</span> : null}</span></li>)}</ul>}
          {x.loi ? <p className="phu">{x.loi}</p> : null}
          {(x.bc_moi || (ad && ['loi', 'cho', 'chua_doc'].includes(x.trang_thai))) && <div className="ncgy-nut">{x.bc_moi ? <button type="button" className="ncbc-phu dam" onClick={() => moBc(x.bc_moi)}>Mở bản đã sửa</button> : null}{ad && x.trang_thai === 'loi' && x.ph_id ? <button type="button" className="ncbc-phu" disabled={dang} onClick={() => dat('lam_lai', { ph_id: x.ph_id }, 'Đang làm lại')}>Làm lại</button> : null}{ad && ['loi', 'cho', 'chua_doc'].includes(x.trang_thai) ? <button type="button" className="ncbc-phu" disabled={dang} onClick={() => dat('gop_y_bo', { id: x.id }, 'Đã bỏ góp ý này')}>Bỏ</button> : null}</div>}
        </li>))}</ul> : <p>{rieng ? 'Báo cáo này chưa có góp ý.' : 'Chưa có góp ý nào.'}</p>}
      {ad && duoc.length > 0 && <><h3>Người được góp ý</h3><ul className="ncgy-ds">{duoc.map((n) => <li key={n.tg_id}><div className="ncgy-dau"><p><b>{n.ten}</b>{n.ten_dn ? ` (@${n.ten_dn})` : ''} <span className="phu">{n.vai === 'quan_tri' ? 'quản trị' : 'góp ý'}, {n.so_tin || 0} tin</span></p><button type="button" className="ncbc-phu" disabled={dang} onClick={() => dat('nguoi', { tg_id: n.tg_id, bat: false, vai: n.vai }, 'Đã ngừng nhận góp ý từ người này')}>Ngừng nhận</button></div></li>)}</ul></>}
    </section>);
}
