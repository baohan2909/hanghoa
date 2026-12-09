// ============================================================================
// NEW - 3.186.0: TIKTOK · LIÊN HỆ KHÁCH (làm lại toàn bộ — SQL 328: fn_tt_lienhe / fn_tt_lienhe_can_sdt / fn_tt_luu_sdt_tk)
//   Đơn TikTok Shop kèm tên, SĐT, địa chỉ để gọi lại khách. Lọc + phân trang trên máy chủ (bản 3.184 cắt cứng 500 đơn
//   trong khi 1 ngày ~1.400 đơn). Thẻ trạng thái bấm = lọc, mọi số kèm TB / NGÀY, bấm số để gọi / nhắn Zalo.
//   LẤY SĐT: app tự lấy danh sách đơn THIẾU SĐT → dựng script → anh dán vào Console TikTok Seller Center (máy tính).
//     Script tự lưu về hệ thống bằng phiên đăng nhập của người bấm (không dùng khóa nội bộ). Nếu trang TikTok chặn gửi
//     ra ngoài, script tự chép kết quả → dán vào ô "Dán kết quả" trong app → Lưu.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { SUPABASE_URL, SUPABASE_ANON } from '../config.js';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { useApp } from '../App.jsx';
import { IcSearch, IcRefresh, IcAlert } from '../lib/icons.jsx';
import { useSap } from '../lib/bao-cao/thanhPhan.jsx';
import { fmt, tien, ngayVN, tbN, tbTien } from '../lib/bao-cao/hangSo.js';

const TT = {
  UNPAID: ['Chưa thanh toán', 'vang'], ON_HOLD: ['Tạm giữ', 'vang'], AWAITING_SHIPMENT: ['Chờ gửi hàng', 'cam'],
  AWAITING_COLLECTION: ['Chờ lấy hàng', 'cam'], PARTIALLY_SHIPPING: ['Gửi một phần', 'cam'], IN_TRANSIT: ['Đang giao', 'duong'],
  DELIVERED: ['Đã giao', 'xanh'], COMPLETED: ['Hoàn tất', 'ok'], CANCELLED: ['Đã hủy', 'xam'],
};
const THU_TU_TT = ['UNPAID', 'ON_HOLD', 'AWAITING_SHIPMENT', 'AWAITING_COLLECTION', 'PARTIALLY_SHIPPING', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED'];
const ttTen = (s) => (TT[s] ? TT[s][0] : s || '—');
const ttCls = (s) => (TT[s] ? TT[s][1] : 'xam');
const truNgay = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return isoVN(d); };
const NHANH = [
  ['Hôm nay', () => [isoVN(), isoVN()]],
  ['Hôm qua', () => [truNgay(1), truNgay(1)]],
  ['7 ngày qua', () => [truNgay(6), isoVN()]],
  ['30 ngày qua', () => [truNgay(29), isoVN()]],
  ['Tháng này', () => { const d = new Date(); return [isoVN(new Date(d.getFullYear(), d.getMonth(), 1)), isoVN()]; }],
];
const TRANG = 200;
const gioPhut = (s) => (s ? new Date(s).toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' }) : '');
const ngayGio = (s) => { if (!s) return ''; const d = new Date(s); const h = (x) => String(x).padStart(2, '0'); return `${h(d.getDate())}/${h(d.getMonth() + 1)} ${h(d.getHours())}:${h(d.getMinutes())}`; };
// SĐT TikTok dạng "(+84)906xxxxxx" → "0906xxxxxx" để gọi / nhắn Zalo
const soGoi = (s) => { let d = String(s || '').replace(/\D/g, ''); if (d.startsWith('84')) d = '0' + d.slice(2); return d; };
const soDep = (s) => { const d = soGoi(s); return d.length === 10 ? d.slice(0, 4) + ' ' + d.slice(4, 7) + ' ' + d.slice(7) : s; };

// ===== Script lấy SĐT (chạy trong Console trình duyệt đã đăng nhập TikTok Seller Center) =====
function taoScript({ token, ds }) {
  return `// Nón Sơn · Lấy SĐT khách TikTok — dán vào Console của trang TikTok Seller Center rồi Enter
(async()=>{
const SB=${JSON.stringify(SUPABASE_URL)},ANON=${JSON.stringify(SUPABASE_ANON)},TK=${JSON.stringify(token)},SID='7494613715443091929';
const DS=${JSON.stringify(ds)};
const CHO=ms=>new Promise(r=>setTimeout(r,ms));
const p=new URLSearchParams({locale:'vi-VN',language:'vi-VN',oec_seller_id:SID,seller_id:SID,aid:'4068',app_name:'i18n_ecom_shop',device_platform:'web'});
const API='/api/fulfillment/orders/buyer_contact_info/get?'+p;
let guiDuoc=true,daLuu=0;const tatCa=[],cho=[];let loi=0;
const luu=async(lo)=>{if(!guiDuoc||!lo.length)return;try{const r=await fetch(SB+'/rest/v1/rpc/fn_tt_luu_sdt_tk',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+ANON,'Content-Type':'application/json','Content-Profile':'chiahang'},body:JSON.stringify({p_token:TK,p_ds:lo})});const j=await r.json();if(!r.ok)throw new Error(j.message||r.status);daLuu+=j.cap_nhat||0;console.log('💾 Đã lưu về hệ thống: '+daLuu+' đơn')}catch(e){guiDuoc=false;console.warn('⚠️ Trang TikTok chặn gửi về hệ thống ('+e.message+') — cuối cùng sẽ tự chép kết quả để dán vào app.')}};
console.log('📋 Cần lấy SĐT cho '+DS.length+' đơn (mỗi đơn ~0,4 giây, giữ nguyên tab này đến khi xong)');
for(let i=0;i<DS.length;i++){const id=DS[i];
 try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({order_id:id})});
  const j=await r.json();const d=j&&j.data;const sdt=d&&(d.phone||d.phone_number);
  if(j.code===0&&sdt){const x={d:id,ten:d.name||d.recipient_name||'',sdt,dc:d.full_address||d.address_detail||''};tatCa.push(x);cho.push(x)}
  else{loi++;if(loi<=5)console.log('⚠️ '+id+': '+((j&&j.message)||'không có SĐT'))}
 }catch(e){loi++;if(loi<=5)console.log('❌ '+id+': '+e.message)}
 document.title='SĐT '+(i+1)+'/'+DS.length;
 if((i+1)%25===0)console.log('… '+(i+1)+'/'+DS.length+' · có SĐT '+tatCa.length);
 if(cho.length>=50)await luu(cho.splice(0));
 await CHO(350);
}
await luu(cho.splice(0));
let chep=false;
if(!guiDuoc&&tatCa.length){try{copy(JSON.stringify(tatCa));chep=true}catch(e){console.log(JSON.stringify(tatCa))}}
const tb='Xong: lấy được '+tatCa.length+'/'+DS.length+' SĐT'+(guiDuoc?' — đã lưu về hệ thống. Quay lại app bấm Tải lại.':(chep?' — ĐÃ CHÉP kết quả: quay lại app, mở "Lấy SĐT khách" → dán vào ô "Dán kết quả" → Lưu.':' — chép đoạn JSON ở trên dán vào app.'));
console.log('✅ '+tb);alert(tb);
})();`;
}

export default function DonTikTokLienHe() {
  const { user, baoToast } = useApp();
  const [tu, setTu] = useState(truNgay(6));
  const [den, setDen] = useState(isoVN());
  const [tim, setTim] = useState('');
  const [timGui, setTimGui] = useState('');      // chữ tìm đã chờ gõ xong (gửi máy chủ)
  const [locSdt, setLocSdt] = useState('');
  const [locTt, setLocTt] = useState('');
  const [d, setD] = useState(null);
  const [ds, setDs] = useState([]);
  const [dang, setDang] = useState(false);
  const [them, setThem] = useState(false);
  const [loi, setLoi] = useState('');
  const [lan, setLan] = useState(0);
  const [moDon, setMoDon] = useState(null);
  const [moLay, setMoLay] = useState(false);
  const [xuat, setXuat] = useState(false);
  const goi = useRef(0);

  useEffect(() => { const t = setTimeout(() => setTimGui(tim.trim()), 400); return () => clearTimeout(t); }, [tim]);

  const args = (trang, co = TRANG) => ({ p_token: user.token, p_tu: tu, p_den: den, p_tim: timGui || null, p_sdt: locSdt, p_tt: locTt, p_trang: trang, p_co: co });
  useEffect(() => {
    const l = ++goi.current;
    setDang(true); setLoi('');
    sb.rpc('fn_tt_lienhe', args(0)).then(({ data, error }) => {
      if (l !== goi.current) return;
      setDang(false);
      if (error) { setLoi(error.message || 'Không tải được'); return; }
      setD(data); setDs(data?.ds || []);
    });
  }, [tu, den, timGui, locSdt, locTt, lan, user.token]);   // eslint-disable-line react-hooks/exhaustive-deps

  const taiThem = async () => {
    setThem(true);
    const l = goi.current;
    const { data, error } = await sb.rpc('fn_tt_lienhe', args(Math.ceil(ds.length / TRANG)));
    setThem(false);
    if (l !== goi.current) return;
    if (error) { baoToast('Lỗi: ' + error.message); return; }
    setDs((x) => [...x, ...(data?.ds || [])]);
  };

  const tk = d?.tk || {};
  const nKy = d?.so_ngay || 1;
  const locN = d?.loc?.n ?? 0;
  const ttDem = useMemo(() => Object.fromEntries((d?.tt || []).map((x) => [x.tt, x])), [d]);
  const dong = useMemo(() => ds.map((o) => ({ ...o, sl: (o.sp || []).reduce((s, x) => s + (Number(x.sl) || 0), 0), sp0: (o.sp || [])[0]?.ten || '' })), [ds]);
  const [rows, th] = useSap(dong, { k: 'tao_luc', d: -1 });
  const ptSdt = tk.tong ? Math.round(((tk.co_sdt || 0) / tk.tong) * 100) : 0;

  // ===== Xuất Excel: lấy đủ mọi trang theo đúng bộ lọc đang xem =====
  const xuatExcel = async () => {
    setXuat(true);
    try {
      let tat = []; let i = 0;
      for (;;) {
        const { data, error } = await sb.rpc('fn_tt_lienhe', args(i, 1000));
        if (error) throw error;
        tat = tat.concat(data?.ds || []);
        if (!data?.ds || data.ds.length < 1000 || i > 30) break;
        i++;
      }
      const { excelBlob } = await import('../lib/bao-cao/excel.js');
      const ghi = `Từ ${ngayVN(tu)} đến ${ngayVN(den)}${locTt ? ' · ' + ttTen(locTt) : ''}${locSdt ? ' · ' + (locSdt === 'co' ? 'có SĐT' : 'thiếu SĐT') : ''}${timGui ? ' · tìm "' + timGui + '"' : ''}`;
      const blob = await excelBlob([
        { ten: 'Đơn - liên hệ', tieuDe: 'Đơn TikTok · Liên hệ khách', ghiChu: ghi, dong: tat, cot: [
          { ten: 'Ngày', k: 'ngay', w: 11 }, { ten: 'Giờ đặt', f: (o) => gioPhut(o.tao_luc), w: 8 }, { ten: 'Mã đơn', k: 'ma_don', w: 21 },
          { ten: 'Trạng thái', f: (o) => ttTen(o.trang_thai), w: 14 }, { ten: 'Tên khách', k: 'ten_khach', w: 22 },
          { ten: 'SĐT', f: (o) => (o.sdt ? soGoi(o.sdt) : ''), w: 13 }, { ten: 'Tỉnh / TP', k: 'tinh', w: 16 }, { ten: 'Địa chỉ', k: 'dia_chi_ct', w: 40 },
          { ten: 'Sản phẩm', f: (o) => (o.sp || []).map((s) => `${s.ten}${s.pl ? ' (' + s.pl + ')' : ''} ×${s.sl}`).join('; '), w: 50 },
          { ten: 'Số lượng', f: (o) => (o.sp || []).reduce((s, x) => s + (Number(x.sl) || 0), 0), kieu: 'so', w: 9 },
          { ten: 'Thành tiền', k: 'tong_tien', kieu: 'tien', w: 13 }, { ten: 'Thanh toán', k: 'thanh_toan', w: 14 },
          { ten: 'Vận đơn', k: 'van_don', w: 18 }, { ten: 'Đơn vị vận chuyển', k: 'dvvc', w: 16 }] },
        { ten: 'Từng sản phẩm', tieuDe: 'Từng dòng sản phẩm', ghiChu: ghi, dong: tat.flatMap((o) => (o.sp || []).map((s) => ({ ...s, o }))), cot: [
          { ten: 'Ngày', f: (r) => r.o.ngay, w: 11 }, { ten: 'Mã đơn', f: (r) => r.o.ma_don, w: 21 }, { ten: 'Tên khách', f: (r) => r.o.ten_khach, w: 22 },
          { ten: 'SĐT', f: (r) => (r.o.sdt ? soGoi(r.o.sdt) : ''), w: 13 }, { ten: 'Sản phẩm', k: 'ten', w: 44 }, { ten: 'Phân loại', k: 'pl', w: 18 },
          { ten: 'SKU', k: 'sku', w: 22 }, { ten: 'Số lượng', k: 'sl', kieu: 'so', w: 9 }, { ten: 'Thành tiền', k: 'gia', kieu: 'tien', w: 13 }] },
      ]);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `TikTok_lien_he_${tu}_${den}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
      baoToast(`Đã xuất ${fmt(tat.length)} đơn`);
    } catch (e) { baoToast('Chưa xuất được: ' + (e?.message || e)); }
    setXuat(false);
  };

  const coLoc = tim || locSdt || locTt;
  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>TikTok · Liên hệ khách</h1>
          <div className="sub">Đơn TikTok Shop kèm tên, số điện thoại, địa chỉ — bấm số để gọi hoặc nhắn Zalo, bấm đơn để xem đủ thông tin.</div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang noi" onClick={() => setMoLay(true)} title="Lấy số điện thoại cho các đơn còn thiếu">Lấy SĐT khách</button>
          <button className="dh-nut-trang" disabled={!d || xuat} onClick={xuatExcel}>{xuat ? 'Đang xuất…' : 'Xuất Excel'}</button>
          <button className="dh-nut-trang vuong" onClick={() => setLan((x) => x + 1)} title="Tải lại"><IcRefresh /></button>
        </div>
      </div>

      <div className="odn tts bo ttl">
        <div className="odn-loc">
          <label className="odn-tim"><IcSearch />
            <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Mã đơn, tên khách, SĐT, tỉnh, vận đơn, tên sản phẩm, SKU…" /></label>
          <DateBox label="Từ" value={tu} onChange={(v) => setTu(v > den ? den : v)} />
          <DateBox label="Đến" value={den} onChange={(v) => setDen(v < tu ? tu : v)} />
          <Sel value={locSdt} onChange={setLocSdt} options={[{ value: '', label: 'Mọi đơn' }, { value: 'co', label: 'Đã có SĐT' }, { value: 'thieu', label: 'Còn thiếu SĐT' }]} />
          {coLoc && <button className="odn-nut-phu" onClick={() => { setTim(''); setLocSdt(''); setLocTt(''); }}>Bỏ lọc</button>}
        </div>
        <div className="tts-nhanh">
          {NHANH.map(([ten, f]) => { const [a, b] = f(); return <button key={ten} className={tu === a && den === b ? 'on' : ''} onClick={() => { setTu(a); setDen(b); }}>{ten}</button>; })}
          <span className="odn-phu">{nKy} ngày · lấy SĐT gần nhất: <b>{tk.lay_cuoi ? ngayGio(tk.lay_cuoi) : 'chưa có'}</b></span>
          {dang && <span className="odn-phu">Đang tải…</span>}
        </div>

        {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

        <div className="odn-kpi ttl-kpi">
          <button className={'odn-k' + (!locSdt ? ' on' : '')} onClick={() => setLocSdt('')}>
            <span>Tổng đơn</span><b>{d ? fmt(tk.tong) : '…'}</b><em>TB {tbN(tk.tong, nKy)} đơn / ngày</em></button>
          <button className={'odn-k' + (locSdt === 'co' ? ' on' : '')} onClick={() => setLocSdt((x) => (x === 'co' ? '' : 'co'))}>
            <span>Đã có SĐT</span><b>{d ? fmt(tk.co_sdt) : '…'}</b><em>{ptSdt}% số đơn · TB {tbN(tk.co_sdt, nKy)} / ngày</em></button>
          <button className={'odn-k do' + (locSdt === 'thieu' ? ' on' : '')} onClick={() => setLocSdt((x) => (x === 'thieu' ? '' : 'thieu'))}>
            <span>Còn thiếu SĐT</span><b>{d ? fmt(tk.thieu_sdt) : '…'}</b><em>bấm "Lấy SĐT khách" để lấy</em></button>
          <div className="odn-k">
            <span>Doanh số</span><b>{d ? tien(tk.tien) : '…'}</b><em>TB {tbTien(tk.tien, nKy)} / ngày · không tính đơn hủy</em></div>
        </div>

        <div className="tts-nhanh ttl-tt">
          <button className={!locTt ? 'on' : ''} onClick={() => setLocTt('')}>Mọi trạng thái <i>{fmt(tk.tong || 0)}</i></button>
          {THU_TU_TT.filter((k) => ttDem[k]).map((k) => (
            <button key={k} className={locTt === k ? 'on' : ''} onClick={() => setLocTt((x) => (x === k ? '' : k))}
              title={`${fmt(ttDem[k].thieu)} đơn còn thiếu SĐT`}>{ttTen(k)} <i>{fmt(ttDem[k].n)}</i></button>
          ))}
        </div>

        <div className="odn-bang-khung">
          <table className="odn-bang ttl-bang">
            <thead><tr>
              {th('tao_luc', 'Ngày đặt')}{th('ma_don', 'Mã đơn')}{th('trang_thai', 'Trạng thái')}{th('ten_khach', 'Khách hàng')}
              {th('sdt', 'Số điện thoại')}{th('sp0', 'Sản phẩm')}{th('sl', 'SL', 'g')}{th('tong_tien', 'Thành tiền', 'g')}{th('dvvc', 'Vận chuyển')}
            </tr></thead>
            <tbody>
              {!rows.length && <tr><td colSpan={9} className="odn-trong">{dang ? 'Đang tải…' : d ? 'Không có đơn nào khớp bộ lọc' : ''}</td></tr>}
              {rows.map((o) => (
                <tr key={o.ma_don} onClick={() => setMoDon(o)} title="Bấm xem đủ thông tin đơn">
                  <td><b>{ngayVN(o.ngay).slice(0, 5)}</b><small className="ttl-phu">{gioPhut(o.tao_luc)}</small></td>
                  <td><span className="ttl-ma">{o.ma_don}</span></td>
                  <td><span className={'odn-chip ' + ttCls(o.trang_thai)}>{ttTen(o.trang_thai)}</span></td>
                  <td><b className="ttl-ten">{o.ten_khach || '—'}</b><small className="ttl-phu">{[o.phuong, o.tinh].filter(Boolean).join(', ')}</small></td>
                  <td>{o.sdt
                    ? <a className="ttl-sdt" href={`tel:${soGoi(o.sdt)}`} onClick={(e) => e.stopPropagation()}>{soDep(o.sdt)}</a>
                    : <span className="odn-chip do">Thiếu</span>}</td>
                  <td className="ttl-sp">{o.sp0 || '—'}{(o.sp || []).length > 1 && <small className="ttl-phu">+{o.sp.length - 1} sản phẩm khác</small>}</td>
                  <td className="g">{fmt(o.sl)}</td>
                  <td className="g"><b>{fmt(o.tong_tien)}</b></td>
                  <td>{o.dvvc || '—'}<small className="ttl-phu">{o.van_don || ''}</small></td>
                </tr>
              ))}
            </tbody>
            {d && <tfoot><tr>
              <td colSpan={4}><b>Tổng {fmt(locN)} đơn</b> · {fmt(d.loc?.co_sdt)} có SĐT · TB {tbN(locN, nKy)} đơn / ngày</td>
              <td colSpan={3} />
              <td className="g"><b>{tien(d.loc?.tien)}</b></td>
              <td>TB {tbTien(d.loc?.tien, nKy)} / ngày</td>
            </tr></tfoot>}
          </table>
          {ds.length < locN && (
            <div className="odn-chan-bang tts-hien-them">
              <span>Đang hiện {fmt(ds.length)} / {fmt(locN)} đơn mới nhất — tổng ở dòng cuối tính trên đủ {fmt(locN)} đơn; bấm tiêu đề cột chỉ sắp xếp trong các đơn đang hiện</span>
              <button className="tts-link" disabled={them} onClick={taiThem}>{them ? 'Đang tải…' : `Hiện thêm ${fmt(Math.min(TRANG, locN - ds.length))} đơn`}</button>
            </div>
          )}
        </div>
      </div>

      {moDon && <ChiTietDon o={moDon} dong={() => setMoDon(null)} baoToast={baoToast} />}
      {moLay && <LaySdt dong={() => setMoLay(false)} user={user} tu={tu} den={den} locTt={locTt} tk={tk} ttDem={ttDem}
        baoToast={baoToast} xong={() => setLan((x) => x + 1)} />}
    </>
  );
}

function ChiTietDon({ o, dong, baoToast }) {
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  const so = soGoi(o.sdt);
  const chep = (t, ten) => navigator.clipboard?.writeText(t).then(() => baoToast('Đã chép ' + ten));
  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop ttl-hop" role="dialog" aria-label={'Đơn ' + o.ma_don} onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>Đơn {o.ma_don}</b> <span className={'odn-chip ' + ttCls(o.trang_thai)}>{ttTen(o.trang_thai)}</span>
          <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button></div>
        <div className="modal-than">
          <div className="ttl-khach">
            <div><small>Khách hàng</small><b>{o.ten_khach || 'Chưa có tên'}</b></div>
            <div className="ttl-khach-so">
              {o.sdt ? <>
                <b className="ttl-so-lon">{soDep(o.sdt)}</b>
                <div className="ttl-nut">
                  <a className="btn btn-ai" href={`tel:${so}`}>Gọi</a>
                  <a className="odn-nut-phu" href={`https://zalo.me/${so}`} target="_blank" rel="noopener noreferrer">Nhắn Zalo</a>
                  <button className="odn-nut-phu" onClick={() => chep(so, 'số điện thoại')}>Chép số</button>
                </div>
              </> : <span className="odn-chip do">Chưa có SĐT — bấm "Lấy SĐT khách" ở đầu màn</span>}
            </div>
          </div>
          <div className="ttl-luoi">
            <div><small>Địa chỉ</small><span>{o.dia_chi_ct || [o.phuong, o.tinh].filter(Boolean).join(', ') || '—'}</span>
              {o.dia_chi_ct && <button className="tts-link" onClick={() => chep(o.dia_chi_ct, 'địa chỉ')}>Chép địa chỉ</button>}</div>
            <div><small>Đặt lúc</small><span>{ngayGio(o.tao_luc)}</span></div>
            <div><small>Thanh toán</small><span>{o.thanh_toan || '—'}</span></div>
            <div><small>Vận chuyển</small><span>{o.dvvc || '—'}{o.kieu_giao ? ' · ' + o.kieu_giao : ''}</span></div>
            <div><small>Mã vận đơn</small><span>{o.van_don || '—'}</span></div>
            <div><small>SĐT lấy lúc</small><span>{o.sdt_luc ? ngayGio(o.sdt_luc) : '—'}</span></div>
          </div>
          <table className="odn-bang ttl-bang-sp">
            <thead><tr><th>Sản phẩm</th><th>SKU</th><th className="g">SL</th><th className="g">Thành tiền</th></tr></thead>
            <tbody>{(o.sp || []).map((s, i) => (
              <tr key={i}><td>{s.ten}{s.pl && <small className="ttl-phu">{s.pl}</small>}</td><td className="ttl-ma">{s.sku || '—'}</td>
                <td className="g">{fmt(s.sl)}</td><td className="g">{fmt(s.gia)}</td></tr>))}</tbody>
            <tfoot><tr><td colSpan={2}><b>Tổng đơn</b></td><td className="g">{fmt((o.sp || []).reduce((s, x) => s + (Number(x.sl) || 0), 0))}</td><td className="g"><b>{fmt(o.tong_tien)}</b></td></tr></tfoot>
          </table>
        </div>
      </div>
    </div>, document.body);
}

function LaySdt({ dong, user, tu, den, locTt, tk, ttDem, baoToast, xong }) {
  const [tt, setTt] = useState(locTt || '');
  const [ds, setDs] = useState(null);
  const [dan, setDan] = useState('');
  const [luu, setLuu] = useState(false);
  useEffect(() => {
    let huy = false; setDs(null);
    sb.rpc('fn_tt_lienhe_can_sdt', { p_token: user.token, p_tu: tu, p_den: den, p_tt: tt, p_max: 3000 })
      .then(({ data, error }) => { if (!huy) setDs(error ? [] : data || []); });
    return () => { huy = true; };
  }, [tt, tu, den, user.token]);
  const chep = () => {
    if (!ds?.length) return;
    navigator.clipboard.writeText(taoScript({ token: user.token, ds }))
      .then(() => baoToast(`Đã chép script cho ${fmt(ds.length)} đơn — dán vào Console trang TikTok Seller Center`))
      .catch(() => baoToast('Máy không cho chép — hãy làm trên máy tính, trình duyệt Chrome'));
  };
  const luuDan = async () => {
    let mang;
    try { mang = JSON.parse(dan.trim()); } catch { baoToast('Nội dung dán không đúng — hãy dán nguyên đoạn script đã chép'); return; }
    if (!Array.isArray(mang) || !mang.length) { baoToast('Không có SĐT nào trong nội dung dán'); return; }
    setLuu(true);
    let cap = 0;
    for (let i = 0; i < mang.length; i += 200) {
      const { data, error } = await sb.rpc('fn_tt_luu_sdt_tk', { p_token: user.token, p_ds: mang.slice(i, i + 200) });
      if (error) { setLuu(false); baoToast('Lỗi lưu: ' + error.message); return; }
      cap += data?.cap_nhat || 0;
    }
    setLuu(false); setDan('');
    baoToast(`Đã lưu SĐT cho ${fmt(cap)} đơn`); xong();
  };
  const phut = ds ? Math.max(1, Math.ceil((ds.length * 0.4) / 60)) : 0;
  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop ttl-hop" role="dialog" aria-label="Lấy SĐT khách" onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>Lấy SĐT khách từ TikTok Seller Center</b><button className="modal-x" onClick={dong} aria-label="Đóng">✕</button></div>
        <div className="modal-than">
          <div className="ttl-pham-vi">
            <span>Đơn thiếu SĐT từ <b>{ngayVN(tu)}</b> đến <b>{ngayVN(den)}</b></span>
            <Sel value={tt} onChange={setTt} options={[{ value: '', label: `Mọi trạng thái · ${fmt(tk.thieu_sdt || 0)} đơn` },
              ...THU_TU_TT.filter((k) => ttDem[k]?.thieu).map((k) => ({ value: k, label: `${ttTen(k)} · ${fmt(ttDem[k].thieu)} đơn` }))]} />
          </div>
          <div className="ttl-dem">{ds == null ? 'Đang lấy danh sách đơn thiếu SĐT…'
            : ds.length ? <>Sẽ lấy SĐT cho <b>{fmt(ds.length)}</b> đơn (mới nhất trước{ds.length >= 3000 ? ', tối đa 3.000 đơn / lần' : ''}) — mất khoảng <b>{phut} phút</b></>
              : 'Không còn đơn nào thiếu SĐT trong phạm vi này'}</div>
          <ol className="ttl-buoc">
            <li>Làm trên <b>máy tính</b>, trình duyệt Chrome: mở <b>seller-vn.tiktok.com</b>, đăng nhập shop Nón Sơn.</li>
            <li>Bấm <b>Chép script</b> bên dưới.</li>
            <li>Trên trang TikTok bấm <b>F12</b> → thẻ <b>Console</b> → dán (Ctrl + V) → <b>Enter</b>. Lần đầu Chrome có thể yêu cầu gõ <i>allow pasting</i> rồi dán lại.</li>
            <li>Giữ nguyên tab đến khi hiện thông báo <b>Xong</b>. SĐT tự lưu về hệ thống — quay lại đây bấm <b>Tải lại</b>.</li>
            <li>Nếu thông báo nói <b>đã chép kết quả</b>: dán vào ô bên dưới rồi bấm <b>Lưu kết quả</b>.</li>
          </ol>
          <div className="xuat-nut-ds">
            <button className="btn btn-ai" disabled={!ds?.length} onClick={chep}>Chép script</button>
            <button className="odn-nut-phu" onClick={() => { xong(); dong(); }}>Tải lại số liệu</button>
          </div>
          <label className="ttl-dan-nhan">Dán kết quả (chỉ khi script báo đã chép kết quả)</label>
          <textarea className="ttl-dan" value={dan} onChange={(e) => setDan(e.target.value)} placeholder='[{"d":"5876…","ten":"…","sdt":"…","dc":"…"}, …]' />
          <div className="xuat-nut-ds">
            <button className="btn btn-ai" disabled={!dan.trim() || luu} onClick={luuDan}>{luu ? 'Đang lưu…' : 'Lưu kết quả'}</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
