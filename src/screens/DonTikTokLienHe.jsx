// NEW - 3.184.0 Đơn TikTok · Liên hệ — xem đơn TikTok Shop + SĐT khách + tên + sản phẩm
// SĐT lấy bằng script chạy trên trình duyệt TikTok Seller Center → gọi fn_tt_luu_sdt → cập nhật DB.
// App gọi fn_tt_don_lienhe → hiện đơn + SĐT.
import { useEffect, useMemo, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { SUPABASE_URL, SUPABASE_ANON } from '../config.js';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { useApp } from '../App.jsx';
import { IcSearch } from '../lib/icons.jsx';
import { useSap, useHienDan } from '../lib/bao-cao/thanhPhan.jsx';
import { fmt, ngayVN, soNgayKy, tbN } from '../lib/bao-cao/hangSo.js';

const TT_TEN = {
  AWAITING_SHIPMENT: 'Chờ gửi', AWAITING_COLLECTION: 'Chờ lấy', PARTIALLY_SHIPPING: 'Gửi 1 phần',
  IN_TRANSIT: 'Đang giao', DELIVERED: 'Đã giao', COMPLETED: 'Hoàn tất',
  UNPAID: 'Chưa TT', ON_HOLD: 'Tạm giữ', CANCELLED: 'Hủy',
};
const ttTen = (s) => TT_TEN[s] || s || '—';
const ttCls = (s) => ({ COMPLETED: 'ok', DELIVERED: 'ok', IN_TRANSIT: 'cam', CANCELLED: 'xam', UNPAID: 'vang', ON_HOLD: 'vang' }[s] || 'do');
const truNgay = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return isoVN(d); };
const NHANH = [
  ['Hôm nay', () => [isoVN(), isoVN()]],
  ['Hôm qua', () => [truNgay(1), truNgay(1)]],
  ['7 ngày', () => [truNgay(6), isoVN()]],
  ['30 ngày', () => [truNgay(29), isoVN()]],
  ['Tháng này', () => { const d = new Date(); return [isoVN(new Date(d.getFullYear(), d.getMonth(), 1)), isoVN()]; }],
];
const gio = (s) => s ? new Date(s).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';

// === Script đồng bộ SĐT (sẽ hiện trong modal) ===
function taoScript(khoa) {
  return `// Đồng bộ SĐT TikTok → Nón Sơn (dán vào Console trình duyệt TikTok Seller Center)
(async()=>{const KHOA='${khoa}',SB='${SUPABASE_URL}',ANON='${SUPABASE_ANON}',SID='7494613715443091929';
const CHO=ms=>new Promise(r=>setTimeout(r,ms));
const p=new URLSearchParams({locale:'vi-VN',language:'vi-VN',oec_seller_id:SID,seller_id:SID,aid:'4068',app_name:'i18n_ecom_shop',device_platform:'web'});
const api='/api/fulfillment/orders/buyer_contact_info/get?'+p;
const ids=new Set();document.querySelectorAll('a[href*="order_no="]').forEach(a=>{const m=a.href.match(/order_no=(\\d{15,})/);if(m)ids.add(m[1])});
if(!ids.size){document.body.innerText.match(/\\b5876\\d{14,}\\b/g)?.forEach(x=>ids.add(x))}
const ds=[...ids];console.log('📋 '+ds.length+' đơn');const kq=[];let lo=0;
for(let i=0;i<ds.length;i++){
 const id=ds[i];
 try{const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({order_id:id})});
  const j=await r.json();if(j.code===0&&j.data){const d=j.data;kq.push({d:id,ten:d.name||d.recipient_name||'',sdt:d.phone||d.phone_number||'',dc:d.full_address||d.address_detail||''});
  console.log('✅ ['+kq.length+'] '+id+' → '+(d.phone||d.phone_number||'?'))}
  else{lo++;console.log('⚠️ '+id+': '+(j.message||j.code))}
 }catch(e){lo++;console.log('❌ '+id+': '+e.message)}
 if(i<ds.length-1)await CHO(350);
 if(kq.length%50===0&&kq.length>0){
  const r2=await fetch(SB+'/rest/v1/rpc/fn_tt_luu_sdt',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+ANON,'Content-Type':'application/json','Content-Profile':'chiahang'},body:JSON.stringify({p_khoa:KHOA,p_ds:kq.splice(0)})});
  const j2=await r2.json();console.log('💾 Gửi DB: '+JSON.stringify(j2));
 }
}
if(kq.length){const r3=await fetch(SB+'/rest/v1/rpc/fn_tt_luu_sdt',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+ANON,'Content-Type':'application/json','Content-Profile':'chiahang'},body:JSON.stringify({p_khoa:KHOA,p_ds:kq})});
 const j3=await r3.json();console.log('💾 Gửi DB: '+JSON.stringify(j3))}
console.log('\\n✅ Xong! '+(ds.length-lo)+' có SĐT, '+lo+' lỗi');alert('Xong! Lấy được '+(ds.length-lo)+'/'+ds.length+' SĐT. Quay lại app bấm Tải lại.')})();`;
}

export default function DonTikTokLienHe() {
  const { user, baoToast } = useApp();
  const [tu, setTu] = useState(truNgay(6));
  const [den, setDen] = useState(isoVN());
  const [d, setD] = useState(null);
  const [dang, setDang] = useState(false);
  const [q, setQ] = useState('');
  const [lan, setLan] = useState(0);
  const [moScript, setMoScript] = useState(false);
  const [khoa, setKhoa] = useState('');
  const [moDon, setMoDon] = useState(null);
  const [locSdt, setLocSdt] = useState('');  // '': tất cả, 'co': có SĐT, 'thieu': thiếu

  useEffect(() => {
    let huy = false;
    setDang(true);
    sb.rpc('fn_tt_don_lienhe', { p_token: user.token, p_tu: tu, p_den: den, p_loc: q || null }).then(({ data, error }) => {
      if (huy) return;
      setDang(false);
      if (error) baoToast('Lỗi: ' + (error.message || ''), 'do');
      else setD(data);
    });
    return () => { huy = true; };
  }, [tu, den, lan, user.token]);

  // Lấy khóa nội bộ cho script (1 lần)
  useEffect(() => {
    sb.rpc('fn_tt_api_cfg', {}).then(({ data }) => { if (data?.khoa_noi_bo) setKhoa(data.khoa_noi_bo); });
  }, []);

  const tk = d?.tk || {};
  const nKy = soNgayKy(d?.tu || tu, d?.den || den);
  const t = q.trim().toUpperCase();

  const dsLoc = useMemo(() => {
    let ds = d?.ds || [];
    if (t) ds = ds.filter((o) => o.ma_don.includes(t) || String(o.ten_khach || '').toUpperCase().includes(t)
      || String(o.sdt || '').includes(t) || String(o.tinh || '').toUpperCase().includes(t)
      || (o.sp || []).some((s) => String(s.sku || '').toUpperCase().includes(t) || String(s.ten || '').toUpperCase().includes(t)));
    if (locSdt === 'co') ds = ds.filter((o) => o.sdt);
    if (locSdt === 'thieu') ds = ds.filter((o) => !o.sdt);
    return ds;
  }, [d, t, locSdt]);

  const [rows, thProps] = useSap(dsLoc, { k: 'tao_luc', d: -1 });
  const [hien, chanHien] = useHienDan(rows, 200);

  const Tong = useMemo(() => dsLoc.reduce((o, r) => ({ sl: o.sl + 1, tien: o.tien + Number(r.tong_tien || 0), sdt: o.sdt + (r.sdt ? 1 : 0) }), { sl: 0, tien: 0, sdt: 0 }), [dsLoc]);

  const copyScript = () => {
    if (!khoa) { baoToast('Chưa lấy được khóa xác thực', 'do'); return; }
    navigator.clipboard.writeText(taoScript(khoa)).then(() => {
      baoToast('Đã sao chép script. Mở Console TikTok Seller Center → dán → Enter', 'ok');
    });
  };

  const xuatExcel = () => {
    const BOM = '﻿';
    const h = 'Mã đơn,Ngày,Trạng thái,Tên khách,SĐT,Tỉnh/TP,Địa chỉ,Sản phẩm,SKU,SL,Thành tiền,Thanh toán,Vận đơn,ĐVVC\n';
    const r = dsLoc.map((o) => {
      const sp0 = (o.sp || [])[0] || {};
      return [o.ma_don, o.ngay, ttTen(o.trang_thai), o.ten_khach, o.sdt, o.tinh, o.dia_chi_ct, sp0.ten, sp0.sku, sp0.sl, o.tong_tien, o.thanh_toan, o.van_don, o.dvvc]
        .map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(',');
    }).join('\n');
    const blob = new Blob([BOM + h + r], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `Don_TikTok_LienHe_${tu}_${den}.csv`; a.click();
  };

  return (
    <>
      {/* Header */}
      <div className="cmdbar dskn-cmd">
        <h2>Đơn TikTok · Liên hệ</h2>
        <p>Danh sách đơn TikTok Shop kèm SĐT khách hàng để liên hệ</p>
        <div className="dskn-cmd-btn">
          <button className="btn-nho" onClick={copyScript} title="Sao chép script lấy SĐT — dán vào Console TikTok Seller Center">📞 Lấy SĐT</button>
          <button className="btn-nho" onClick={xuatExcel}>Xuất Excel</button>
        </div>
      </div>

      <div className="odn tts bo">
        {/* Toolbar */}
        <div className="odn-loc" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="odn-tim"><IcSearch /><input placeholder="Mã đơn, tên, SĐT, SKU, tỉnh..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <DateBox value={tu} onChange={setTu} label="Từ" />
          <DateBox value={den} onChange={setDen} label="Đến" />
          <Sel value={locSdt} onChange={setLocSdt} ds={[{ value: '', label: 'Tất cả' }, { value: 'co', label: '✅ Có SĐT' }, { value: 'thieu', label: '⚠ Thiếu SĐT' }]} />
          <button className="btn-nho" onClick={() => setLan((x) => x + 1)}>{dang ? '...' : 'Tải lại'}</button>
        </div>

        {/* Quick dates */}
        <div className="dskn-ngay">
          {NHANH.map(([ten, fn]) => <button key={ten} className={tu === fn()[0] && den === fn()[1] ? 'on' : ''} onClick={() => { const [a, b] = fn(); setTu(a); setDen(b); }}>{ten}</button>)}
        </div>

        {/* Thống kê */}
        <div className="odn-kpi" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
          <div className="odn-k"><b className="dskn-so">{fmt(tk.tong || 0)}</b><small>Tổng đơn</small><em>TB {tbN(tk.tong, nKy)} đơn/ngày</em></div>
          <div className="odn-k" style={{ cursor: 'pointer' }} onClick={() => setLocSdt('co')}><b className="dskn-so" style={{ color: 'var(--teal-deep)' }}>{fmt(tk.co_sdt || 0)}</b><small>Có SĐT</small></div>
          <div className="odn-k" style={{ cursor: 'pointer' }} onClick={() => setLocSdt('thieu')}><b className="dskn-so" style={{ color: 'var(--magenta)' }}>{fmt(tk.thieu_sdt || 0)}</b><small>Thiếu SĐT</small></div>
          <div className="odn-k"><b className="dskn-so">{fmt(Math.round((tk.tien || 0) / 1000))}K</b><small>Doanh số</small><em>TB {fmt(Math.round((tk.tien || 0) / (nKy || 1) / 1000))}K/ngày</em></div>
        </div>

        {/* Bảng */}
        <div className="odn-bang">
          <table>
            <thead>
              <tr>
                <th {...thProps('ngay')}>Ngày</th>
                <th>Mã đơn</th>
                <th>Trạng thái</th>
                <th>Tên khách</th>
                <th>SĐT</th>
                <th>Tỉnh/TP</th>
                <th>Sản phẩm</th>
                <th {...thProps('tong_tien')} className="num">Thành tiền</th>
                <th>ĐVVC</th>
              </tr>
            </thead>
            <tbody>
              {hien.map((o) => {
                const sp0 = (o.sp || [])[0] || {};
                return (
                  <tr key={o.ma_don} className="bam" onClick={() => setMoDon(o)}>
                    <td><b>{ngayVN(o.ngay)}</b><br /><small style={{ color: 'var(--ink-2)' }}>{gio(o.tao_luc)}</small></td>
                    <td style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>{o.ma_don}</td>
                    <td><span className={`odn-chip ${ttCls(o.trang_thai)}`}>{ttTen(o.trang_thai)}</span></td>
                    <td style={{ maxWidth: 120 }}>{o.ten_khach || <span style={{ color: '#ccc' }}>—</span>}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: o.sdt ? 'var(--teal-deep)' : 'var(--magenta)' }}>
                      {o.sdt ? <a href={`tel:${o.sdt}`} onClick={(e) => e.stopPropagation()} style={{ color: 'inherit', textDecoration: 'none' }}>{o.sdt}</a> : '—'}
                    </td>
                    <td>{o.tinh || ''}</td>
                    <td style={{ maxWidth: 220, fontSize: 12 }}>{sp0.ten ? <>{sp0.ten}<br /><small style={{ color: 'var(--ink-2)' }}>{sp0.sku} · {sp0.pl}</small></> : '—'}</td>
                    <td className="num">{fmt(o.tong_tien)}</td>
                    <td style={{ fontSize: 12 }}>{o.dvvc || ''}<br /><small>{o.van_don || ''}</small></td>
                  </tr>
                );
              })}
              {!hien.length && <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--ink-2)' }}>{dang ? 'Đang tải...' : 'Không có đơn'}</td></tr>}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4}><b>Tổng {fmt(Tong.sl)} đơn</b> · {Tong.sdt} có SĐT</td>
                <td colSpan={3}></td>
                <td className="num"><b>{fmt(Tong.tien)}</b></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
          {chanHien}
        </div>
      </div>

      {/* Modal chi tiết 1 đơn */}
      {moDon && <div className="modal-nen" onClick={() => setMoDon(null)}>
        <div className="modal-hop" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 600 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Đơn {moDon.ma_don}</h3>
            <span className={`odn-chip ${ttCls(moDon.trang_thai)}`}>{ttTen(moDon.trang_thai)}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', fontSize: 13, marginBottom: 16 }}>
            <div><small style={{ color: 'var(--ink-2)' }}>Tên khách</small><br /><b>{moDon.ten_khach || '—'}</b></div>
            <div><small style={{ color: 'var(--ink-2)' }}>SĐT</small><br /><b style={{ color: moDon.sdt ? 'var(--teal-deep)' : 'var(--magenta)', fontSize: 16 }}>{moDon.sdt ? <a href={`tel:${moDon.sdt}`} style={{ color: 'inherit' }}>{moDon.sdt}</a> : 'Chưa có — bấm "Lấy SĐT"'}</b></div>
            <div><small style={{ color: 'var(--ink-2)' }}>Tỉnh/TP</small><br />{moDon.tinh || '—'}</div>
            <div><small style={{ color: 'var(--ink-2)' }}>Địa chỉ</small><br />{moDon.dia_chi_ct || '—'}</div>
            <div><small style={{ color: 'var(--ink-2)' }}>Ngày đặt</small><br />{gio(moDon.tao_luc)}</div>
            <div><small style={{ color: 'var(--ink-2)' }}>Thanh toán</small><br />{moDon.thanh_toan || '—'}</div>
            <div><small style={{ color: 'var(--ink-2)' }}>Vận đơn</small><br />{moDon.van_don || '—'}</div>
            <div><small style={{ color: 'var(--ink-2)' }}>ĐVVC</small><br />{moDon.dvvc || '—'} · {moDon.kieu_giao || ''}</div>
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Sản phẩm</div>
          <table style={{ width: '100%', fontSize: 12 }}>
            <thead><tr style={{ background: '#FBFAF6' }}><th style={{ textAlign: 'left' }}>Tên</th><th>SKU</th><th>SL</th><th className="num">Giá</th></tr></thead>
            <tbody>{(moDon.sp || []).map((s, i) => <tr key={i}><td>{s.ten}<br /><small style={{ color: 'var(--ink-2)' }}>{s.pl}</small></td><td>{s.sku}</td><td style={{ textAlign: 'center' }}>{s.sl}</td><td className="num">{fmt(s.gia)}</td></tr>)}</tbody>
            <tfoot><tr><td colSpan={3}><b>Tổng</b></td><td className="num"><b>{fmt(moDon.tong_tien)}</b></td></tr></tfoot>
          </table>
          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <button className="btn-nho" onClick={() => setMoDon(null)}>Đóng</button>
          </div>
        </div>
      </div>}
    </>
  );
}
