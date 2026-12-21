import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { sb } from '../lib/supabase.js';
import { SUPABASE_URL, SUPABASE_ANON } from '../config.js';
import { useApp } from '../App.jsx';
import { Sel, DateBox } from '../lib/ui.jsx';
import { fmt, TZ, dd, ddGio, LopPhu, BongTin, DuongMini, BieuDo, Gat } from '../lib/cbUi.jsx';
import { IcRefresh, IcSearch, IcAlert, IcCheck, IcShield, IcClock, IcChat2, IcFlash, IcIn, IcTep, IcCong, IcMoRa, IcGear } from '../lib/icons.jsx';

// NEW - 3.221.0 PHIẾU HỖ TRỢ 247 (SQL 365) — thay form Google Sites + Apps Script.
//   Cửa hàng tạo phiếu ngay trong app → máy chủ gửi 3 tin Telegram (Phòng ban · Cửa hàng · Hệ thống) như bản cũ.
//   Nút "HOÀN TẤT XỬ LÝ" trên Telegram do Edge Function tg-webhook xử lý; thao tác trong app dùng chung máy trạng thái.
//   Quản trị / Điều phối: bảng chỉ số (luôn kèm trung bình / ngày), danh sách, chi tiết, cấu hình, in báo cáo giấy.

const TT = {
  MOI: ['Chờ xử lý', 'ht-tt-moi'], PB_XONG: ['Chờ cửa hàng xác nhận', 'ht-tt-cho'],
  HOAN_TAT: ['Hoàn tất', 'ht-tt-ok'], HUY: ['Đã hủy', 'ht-tt-huy'],
};
const MAU_MD = { 1: '#D6006C', 2: '#C77D16', 3: '#1E5F63' };
const TEN_VAI = { PB: 'Nhóm phòng ban', CH: 'Nhóm cửa hàng', HT: 'Nhóm hệ thống' };
const TEN_SK = {
  TAO: 'Tạo phiếu', GUI: 'Gửi Telegram', PB_XONG: 'Phòng ban báo xong', CH_XONG: 'Cửa hàng xác nhận hoàn tất',
  GAP: 'Yêu cầu xử lý gấp', HUY: 'Hủy phiếu', GHI_CHU: 'Cập nhật ghi chú xử lý', LOI_GUI: 'Lỗi gửi Telegram',
};
const homNay = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ });
const truNgay = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const thoiLuong = (p) => p == null ? '—' : p < 1 ? 'dưới 1 phút' : p < 60 ? fmt(p) + ' phút'
  : p < 1440 ? `${Math.floor(p / 60)} giờ ${Math.round(p % 60) ? Math.round(p % 60) + ' phút' : ''}`.trim()
  : `${Math.floor(p / 1440)} ngày ${Math.floor((p % 1440) / 60)} giờ`;
const hanText = (sla) => sla == null ? '—' : sla < 60 ? sla + ' phút' : sla < 1440 ? fmt(sla / 60, sla % 60 ? 1 : 0) + ' giờ' : fmt(sla / 1440, sla % 1440 ? 1 : 0) + ' ngày';
const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const taoKhoa = () => (crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

// Nén ảnh trước khi tải (cạnh dài 1600px, JPEG 82%) — máy cửa hàng mạng yếu vẫn gửi nhanh
async function nenAnh(f) {
  if (!f.type.startsWith('image/') || /heic|heif|gif/.test(f.type) || f.size < 350 * 1024) return f;
  try {
    const bmp = await createImageBitmap(f);
    const tl = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * tl); c.height = Math.round(bmp.height * tl);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82));
    if (!b || b.size >= f.size) return f;
    return new File([b], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { return f; }
}

// Dựng trước nội dung tin gửi phòng ban (giống mẫu máy chủ) để cửa hàng xem trước
function tinXemTruoc({ stt = 1, pb, ma = 'NS-…', ch, kv, ten, sdt, hm, md, mo, soTep }) {
  const s = '-----------------';
  const l = [`PHIẾU HỖ TRỢ #${stt} - ${pb || '…'}`, `Mã phiếu: ${ma}`, s, `Thời gian: ${new Date().toLocaleString('vi-VN', { timeZone: TZ, hourCycle: 'h23' }).replace(',', '')}`,
    `Cửa hàng: ${ch || '…'}${kv ? ` (${kv})` : ''}`, `Nhân viên: ${ten || '…'}`, `SĐT: ${sdt || ''}`, s, `Hạng mục: ${hm || '…'}`, `Mức độ: ${md || '…'}`, s, `Mô tả: ${mo || '…'}`];
  if (soTep) l.push(s + '\nFile: (' + soTep + ' tệp đính kèm)');
  return l.join('\n');
}

// =====================================================================================
export default function HoTro247() {
  const { user, baoToast } = useApp();
  const [dm, setDm] = useState(null);
  const [loi, setLoi] = useState(null);
  const [tab, setTab] = useState(null);
  const [mo, setMo] = useState(null);          // mã phiếu đang mở chi tiết
  const [demMo, setDemMo] = useState(null);

  const goi = useCallback(async (fn, args = {}) => {
    const { data, error } = await sb.rpc(fn, { p_token: user.token, ...args });
    if (error) throw new Error(error.message);
    return data;
  }, [user.token]);

  const taiDm = useCallback(async () => {
    try { setDm(await goi('fn_ht_danh_muc')); setLoi(null); } catch (e) { setLoi(e.message); }
  }, [goi]);
  useEffect(() => { taiDm(); }, [taiDm]);

  const toi = dm?.toi || {};
  const xemHet = !!toi.xem_het;
  useEffect(() => {
    if (!dm || tab) return;
    setTab(xemHet ? 'tong' : 'tao');
    // mở thẳng phiếu từ nút "Mở phiếu trong app" trên Telegram
    const p = window.__nsMoPhieu;
    if (p) { window.__nsMoPhieu = null; setMo(p); if (!xemHet) setTab('ds'); }
  }, [dm, tab, xemHet]);

  // số phiếu đang mở (huy hiệu tab)
  const taiDem = useCallback(async () => {
    try { const ds = await goi('fn_ht_ds', { p: { trang_thai: 'MO', gioi_han: 3000 } }); setDemMo(ds.length); } catch { /* bỏ qua */ }
  }, [goi]);
  useEffect(() => { if (dm) taiDem(); }, [dm, taiDem]);

  if (loi && !dm) return (
    <>
      <div className="cmdbar"><div className="cmd-title"><h2>Phiếu hỗ trợ 247</h2><p>Không tải được dữ liệu</p></div></div>
      <div className="card cb-loi-to"><IcAlert /> {loi}
        <div style={{ marginTop: 12 }}><button className="btn btn-ai" onClick={taiDm}><IcRefresh /> Thử lại</button></div></div>
    </>
  );
  if (!dm || !tab) return (
    <>
      <div className="cmdbar"><div className="cmd-title"><h2>Phiếu hỗ trợ 247</h2><p>Đang tải…</p></div></div>
      <div className="cb-xuong">{[0, 1, 2, 3].map((i) => <div key={i} className="cb-xuong-o" style={{ animationDelay: i * 120 + 'ms' }} />)}</div>
    </>
  );

  const tabs = xemHet
    ? [['tong', 'Bảng điều khiển'], ['ds', 'Danh sách phiếu', demMo], ['tao', 'Tạo phiếu'], ...(toi.quan_tri ? [['cauhinh', 'Cấu hình']] : [])]
    : [['tao', 'Tạo phiếu'], ['ds', 'Phiếu của cửa hàng', demMo]];

  return (
    <div className="ht">
      <div className="cmdbar">
        <div className="cmd-title">
          <h2>Phiếu hỗ trợ 247</h2>
          <p>{xemHet
            ? 'Tiếp nhận yêu cầu hỗ trợ từ cửa hàng — gửi thẳng nhóm Telegram phòng ban, theo dõi thời gian xử lý và mức đạt hạn.'
            : 'Gửi yêu cầu hỗ trợ tới phòng ban — phiếu đến nhóm Telegram xử lý ngay, cửa hàng theo dõi được tiến độ.'}</p>
        </div>
        <div className="cmd-row">
          {toi.ten_ch && <span className="hd-gio">{toi.ten_ch}</span>}
          {demMo != null && <span className="hd-gio">{fmt(demMo)} phiếu đang mở</span>}
        </div>
      </div>

      <div className="nhom-tabs">
        {tabs.map(([id, ten, b]) => (
          <button key={id} className={'nhom-tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>
            {ten}{b > 0 && <span className="nhom-badge">{fmt(b)}</span>}</button>
        ))}
      </div>

      {tab === 'tong' && <BangDieuKhien goi={goi} baoToast={baoToast} denDs={() => setTab('ds')} />}
      {tab === 'ds' && <DanhSach goi={goi} baoToast={baoToast} dm={dm} xemHet={xemHet} moPhieu={setMo} doiDem={taiDem} />}
      {tab === 'tao' && <TaoPhieu goi={goi} baoToast={baoToast} dm={dm} user={user}
        xong={(ma) => { taiDem(); taiDm(); setMo(ma); }} />}
      {tab === 'cauhinh' && toi.quan_tri && <CauHinh goi={goi} baoToast={baoToast} taiDm={taiDm} />}

      {mo && <ChiTiet ma={mo} goi={goi} baoToast={baoToast} dong={() => setMo(null)} doi={taiDem} />}
    </div>
  );
}

// =====================================================================================
// TẠO PHIẾU
function TaoPhieu({ goi, baoToast, dm, user, xong }) {
  const toi = dm.toi || {};
  const pbDs = dm.phong_ban || [];
  const mdDs = dm.muc_do || [];
  const coChonCH = !toi.ma_ch || toi.xem_het;
  const [f, setF] = useState(() => ({
    ma_ch: toi.ma_ch || '', ho_ten: dm.gan_nhat?.ho_ten || '', sdt: dm.gan_nhat?.sdt || '',
    phong_ban: '', hang_muc: '', muc_do: null, mo_ta: '',
  }));
  const [tep, setTep] = useState([]);
  const [gui, setGui] = useState(false);
  const [kq, setKq] = useState(null);
  const khoa = useRef(taoKhoa());
  const inpTep = useRef(null);
  const doi = (x) => setF((s) => ({ ...s, ...x }));

  const ch = (dm.cua_hang || []).find((c) => c.ma === f.ma_ch);
  const tenCH = toi.ma_ch && !coChonCH ? toi.ten_ch : ch?.ten;
  const kvCH = toi.ma_ch && !coChonCH ? toi.khu_vuc : ch?.kv;
  const pb = pbDs.find((p) => p.ma === f.phong_ban);
  const md = mdDs.find((m) => m.ma === f.muc_do);
  const dangTai = tep.some((t) => t.tt === 'DANG');

  const themTep = async (files) => {
    const ds = [...files].slice(0, Math.max(0, 6 - tep.length));
    if (files.length > ds.length) baoToast('Tối đa 6 tệp đính kèm');
    for (const goc of ds) {
      const id = taoKhoa();
      const xemAnh = goc.type.startsWith('image/') && !/heic|heif/.test(goc.type) ? URL.createObjectURL(goc) : null;
      setTep((s) => [...s, { id, ten: goc.name, loai: goc.type, kb: Math.ceil(goc.size / 1024), xem: xemAnh, tt: 'DANG' }]);
      try {
        const fl = await nenAnh(goc);
        if (fl.size > 20 * 1024 * 1024) throw new Error('Tệp lớn hơn 20 MB');
        const r = await fetch(`${SUPABASE_URL}/functions/v1/ht-tep`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON },
          body: JSON.stringify({ token: user.token, ten: fl.name, loai: fl.type || 'application/octet-stream', kb: Math.ceil(fl.size / 1024) }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.loi || 'Không tải được tệp');
        const { error } = await sb.storage.from('hotro247').uploadToSignedUrl(j.path, j.token_tai, fl, { contentType: fl.type });
        if (error) throw new Error(error.message);
        setTep((s) => s.map((t) => t.id === id ? { ...t, tt: 'XONG', url: j.url, kb: Math.ceil(fl.size / 1024), loai: fl.type, ten: fl.name } : t));
      } catch (e) {
        setTep((s) => s.map((t) => t.id === id ? { ...t, tt: 'LOI', loi: e.message } : t));
      }
    }
  };

  const thieu = [
    !f.ma_ch && 'cửa hàng', f.ho_ten.trim().length < 2 && 'họ tên', !f.phong_ban && 'phòng ban',
    !f.hang_muc && 'hạng mục', !f.muc_do && 'mức độ', f.mo_ta.trim().length < 5 && 'mô tả',
  ].filter(Boolean);

  const guiPhieu = async () => {
    if (thieu.length) { baoToast('Còn thiếu: ' + thieu.join(', ')); return; }
    if (dangTai) { baoToast('Đang tải tệp đính kèm — chờ xong rồi gửi'); return; }
    setGui(true);
    try {
      const r = await goi('fn_ht_tao', { p: { ...f, khoa: khoa.current,
        tep: tep.filter((t) => t.tt === 'XONG').map((t) => ({ url: t.url, ten: t.ten, loai: t.loai, kb: t.kb })) } });
      setKq(r);
    } catch (e) { baoToast('Lỗi: ' + e.message); }
    finally { setGui(false); }
  };

  const lamLai = () => {
    khoa.current = taoKhoa();
    setF((s) => ({ ...s, phong_ban: '', hang_muc: '', muc_do: null, mo_ta: '' }));
    setTep([]); setKq(null);
  };

  if (kq) return (
    <div className="card ht-xong">
      <div className="ht-xong-vong"><IcCheck /></div>
      <h3>Đã gửi phiếu hỗ trợ</h3>
      <div className="ht-xong-ma">{kq.ma_phieu}</div>
      <p>Phiếu đã đến {[kq.gui?.pb && 'nhóm phòng ban', kq.gui?.ch && 'nhóm cửa hàng', kq.gui?.ht && 'nhóm hệ thống'].filter(Boolean).join(', ') || 'hàng đợi gửi'} trên Telegram.
        Khi phòng ban xử lý xong, cửa hàng bấm <b>HOÀN TẤT XỬ LÝ</b> trên Telegram hoặc xác nhận ngay trong app.</p>
      <div className="ht-xong-nut">
        <button className="btn btn-ai" onClick={() => xong(kq.ma_phieu)}><IcMoRa /> Xem phiếu</button>
        <button className="btn btn-mini" onClick={lamLai}><IcCong /> Tạo phiếu khác</button>
      </div>
    </div>
  );

  const moTu = toi.mo_tu ? toi.mo_tu.split('-').reverse().join('/') : null;
  return (
    <div className="ht-tao">
      {moTu && <div className="card ht-mo-tu"><IcClock /><div><b>Bắt đầu dùng từ {moTu}</b>
        <span>Hôm nay cửa hàng vẫn gửi phiếu theo link cũ. Từ {moTu} gửi phiếu ngay tại đây — phiếu đến nhóm Telegram như trước.</span></div></div>}
      <div className="card ht-form">
        <div className="ht-buoc"><span>1</span><b>Người gửi</b></div>
        <div className="ht-luoi3">
          <div className="ht-o">
            <label className="lbl">Cửa hàng</label>
            {coChonCH
              ? <Sel value={f.ma_ch} onChange={(v) => doi({ ma_ch: v })} timKiem placeholder="Chọn cửa hàng"
                  options={(dm.cua_hang || []).map((c) => ({ value: c.ma, label: c.ten + (c.kv ? ' · ' + c.kv.replace(/^Khu vực\s*/, '') : '') }))} />
              : <div className="ht-co-dinh"><b>{toi.ten_ch}</b><span>{toi.ma_ch}</span></div>}
          </div>
          <div className="ht-o"><label className="lbl">Họ tên người gửi</label>
            <input className="inp" value={f.ho_ten} onChange={(e) => doi({ ho_ten: e.target.value })} placeholder="Nguyễn Thị A" maxLength={80} /></div>
          <div className="ht-o"><label className="lbl">Số điện thoại</label>
            <input className="inp mono" inputMode="tel" value={f.sdt} onChange={(e) => doi({ sdt: e.target.value })} placeholder="0909 123 456" maxLength={14} /></div>
        </div>

        <div className="ht-buoc"><span>2</span><b>Phòng ban xử lý</b></div>
        <div className="ht-pb-luoi">
          {pbDs.map((p) => (
            <button key={p.ma} type="button" className={'ht-pb' + (f.phong_ban === p.ma ? ' on' : '')} style={{ '--pb': p.mau || '#1E5F63' }}
              onClick={() => doi({ phong_ban: p.ma, hang_muc: '' })}>
              <i /><b>{p.ten}</b><small>{p.hang_muc.length} hạng mục</small></button>
          ))}
        </div>

        {pb && <>
          <div className="ht-buoc"><span>3</span><b>Hạng mục chi tiết</b></div>
          <div className="ht-chips">
            {pb.hang_muc.map((h) => (
              <button key={h} type="button" className={'ht-chip' + (f.hang_muc === h ? ' on' : '')} onClick={() => doi({ hang_muc: h })}>{h}</button>
            ))}
          </div>
        </>}

        <div className="ht-buoc"><span>{pb ? 4 : 3}</span><b>Mức độ ưu tiên</b></div>
        <div className="ht-md-luoi">
          {mdDs.map((m) => (
            <button key={m.ma} type="button" className={'ht-md' + (f.muc_do === m.ma ? ' on' : '')} style={{ '--md': MAU_MD[m.ma] || '#1E5F63' }}
              onClick={() => doi({ muc_do: m.ma })}>
              <span className="ht-md-dau"><b>{m.ten}</b><em>Tiếp nhận trong {hanText(m.sla_phut)}</em></span>
              <small>{m.dien_giai}</small></button>
          ))}
        </div>

        <div className="ht-buoc"><span>{pb ? 5 : 4}</span><b>Mô tả vấn đề</b></div>
        <textarea className="inp ht-mota" rows={5} maxLength={3000} value={f.mo_ta} onChange={(e) => doi({ mo_ta: e.target.value })}
          placeholder="Mô tả rõ vấn đề: hiện tượng, mã hàng / mã phiếu liên quan, đã thử cách nào…" />
        <div className="ht-mota-dem">{fmt(f.mo_ta.length)} / 3.000 ký tự</div>

        <div className="ht-tep-luoi">
          {tep.map((t) => (
            <div key={t.id} className={'ht-tep ' + t.tt.toLowerCase()} title={t.loi || t.ten}>
              {t.xem ? <img src={t.xem} alt="" /> : <span className="ht-tep-loai">{(t.ten.split('.').pop() || '').toUpperCase()}</span>}
              <span className="ht-tep-ten">{t.tt === 'DANG' ? 'Đang tải…' : t.tt === 'LOI' ? 'Lỗi tải' : fmt(t.kb) + ' KB'}</span>
              <button type="button" onClick={() => setTep((s) => s.filter((x) => x.id !== t.id))} aria-label="Bỏ tệp">✕</button>
            </div>
          ))}
          {tep.length < 6 && (
            <button type="button" className="ht-tep-them" onClick={() => inpTep.current?.click()}>
              <IcTep /><span>Đính kèm ảnh / tệp</span><small>Ảnh, PDF, video ngắn · tối đa 6 tệp</small></button>
          )}
          <input ref={inpTep} type="file" multiple hidden accept="image/*,application/pdf,video/mp4,video/quicktime"
            onChange={(e) => { themTep(e.target.files || []); e.target.value = ''; }} />
        </div>

        <div className="ht-gui">
          <span className="ht-gui-ghi">{thieu.length ? 'Còn thiếu: ' + thieu.join(', ') : 'Đã đủ thông tin — bấm gửi để chuyển phiếu tới phòng ban'}</span>
          <button className="btn btn-ai ht-gui-nut" disabled={gui || dangTai || !!moTu} onClick={guiPhieu}>
            {gui ? 'Đang gửi…' : <><IcChat2 /> Gửi phiếu hỗ trợ</>}</button>
        </div>
      </div>

      <div className="ht-xt">
        <div className="card ht-xt-the">
          <div className="ht-xt-dau"><b>Xem trước tin gửi phòng ban</b><span>Nội dung nhóm Telegram nhận được</span></div>
          <BongTin ten={pb ? pb.ten : 'Nhóm phòng ban'} luc={new Date().toISOString()}
            noi_dung={tinXemTruoc({ pb: pb?.ten, ch: tenCH, kv: kvCH, ten: f.ho_ten.trim(), sdt: f.sdt.replace(/\D/g, ''),
              hm: f.hang_muc, md: md?.nhan, mo: f.mo_ta.trim(), soTep: tep.filter((t) => t.tt === 'XONG').length })} />
          <div className="ht-xt-nut"><span>HOÀN TẤT XỬ LÝ</span><span>Mở phiếu trong app</span></div>
        </div>
        <div className="card ht-xt-luong">
          <div className="ht-xt-dau"><b>Phiếu đi đâu sau khi gửi</b></div>
          <ol>
            <li><b>Nhóm phòng ban</b> nhận phiếu, xử lý xong bấm <em>HOÀN TẤT XỬ LÝ</em> → nút chuyển <em>CHỜ XÁC NHẬN</em>.</li>
            <li><b>Nhóm cửa hàng</b> kiểm tra lại, bấm <em>HOÀN TẤT XỬ LÝ</em> → phiếu <em>KẾT THÚC</em> ở cả 3 nhóm.</li>
            <li><b>Nhóm hệ thống</b> theo dõi chung, có thể bấm yêu cầu <em>XỬ LÝ GẤP</em>.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

// =====================================================================================
// DANH SÁCH PHIẾU
const KY = [['0', 'Hôm nay'], ['6', '7 ngày'], ['29', '30 ngày'], ['89', '90 ngày'], ['tuy', 'Tùy chọn']];

function DanhSach({ goi, baoToast, dm, xemHet, moPhieu, doiDem }) {
  const [ky, setKy] = useState('29');
  const [tu, setTu] = useState(truNgay(homNay(), 29));
  const [den, setDen] = useState(homNay());
  const [loc, setLoc] = useState('TAT');
  const [pb, setPb] = useState('');
  const [md, setMd] = useState('');
  const [q, setQ] = useState('');
  const [ds, setDs] = useState(null);
  const [xep, setXep] = useState({ k: 'tao_luc', tang: false });

  const tai = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([
        goi('fn_ht_ds', { p: { tu, den, gioi_han: 3000 } }),
        goi('fn_ht_ds', { p: { trang_thai: 'MO', gioi_han: 3000 } }),
      ]);
      const m = new Map(); [...a, ...b].forEach((x) => m.set(x.id, x));
      setDs([...m.values()]);
    } catch (e) { baoToast('Lỗi: ' + e.message); }
  }, [goi, tu, den, baoToast]);
  useEffect(() => { tai(); }, [tai]);
  useEffect(() => { const t = setInterval(() => { tai(); doiDem(); }, 30000); return () => clearInterval(t); }, [tai, doiDem]);

  const chonKy = (k) => { setKy(k); if (k !== 'tuy') { setTu(truNgay(homNay(), Number(k))); setDen(homNay()); } };

  const trongKy = (x) => { const d = new Date(x.tao_luc).toLocaleDateString('sv-SE', { timeZone: TZ }); return d >= tu && d <= den; };
  const loc1 = useMemo(() => (ds || []).filter((x) => (!pb || x.phong_ban === pb) && (!md || String(x.muc_do) === md)
    && (!q.trim() || boDau([x.ma_phieu, x.ten_ch, x.mo_ta, x.ho_ten, x.hang_muc, x.ten_pb].join(' ')).includes(boDau(q.trim())))), [ds, pb, md, q]);
  const NHOM = {
    TAT: (x) => trongKy(x), MO: (x) => x.trang_thai === 'MOI' || x.trang_thai === 'PB_XONG',
    TRE: (x) => x.trang_thai === 'MOI' && x.qua_han, CHO: (x) => x.trang_thai === 'PB_XONG',
    XONG: (x) => x.trang_thai === 'HOAN_TAT' && trongKy(x), GAP: (x) => x.gap && (x.trang_thai === 'MOI' || x.trang_thai === 'PB_XONG'),
  };
  const dem = Object.fromEntries(Object.entries(NHOM).map(([k, fn]) => [k, loc1.filter(fn).length]));
  const soNgay = Math.max(1, Math.round((Date.parse(den) - Date.parse(tu)) / 864e5) + 1);
  const hien = useMemo(() => {
    const r = loc1.filter(NHOM[loc] || NHOM.TAT);
    const v = (x) => { const g = x[xep.k]; return g == null ? (xep.tang ? Infinity : -Infinity) : g; };
    return r.sort((a, b) => { const A = v(a), B = v(b); return (A > B ? 1 : A < B ? -1 : 0) * (xep.tang ? 1 : -1); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc1, loc, xep, tu, den]);
  const th = (k, t, cls = '') => (
    <th className={'sortable ' + cls} onClick={() => setXep((s) => ({ k, tang: s.k === k ? !s.tang : false }))}>
      {t} <span className={'sort-ar' + (xep.k === k ? '' : ' dim')}>{xep.k === k && xep.tang ? '▲' : '▼'}</span></th>);

  return (
    <>
      <div className="the-hang ht-the-hang">
        {[['TAT', 'Phiếu trong kỳ', `TB ${fmt(dem.TAT / soNgay, 1)} phiếu/ngày`], ['MO', 'Đang mở', 'chưa kết thúc'],
          ['TRE', 'Quá hạn', 'chưa xử lý, quá thời hạn'], ['CHO', 'Chờ cửa hàng xác nhận', 'phòng ban đã báo xong'],
          ['XONG', 'Hoàn tất', 'trong kỳ'], ['GAP', 'Yêu cầu gấp', 'đang mở']].map(([id, t, s]) => (
          <button key={id} className={'the-g' + (loc === id ? ' on' : '') + (id === 'TRE' && dem.TRE ? ' ht-the-do' : '')} onClick={() => setLoc(id)}>
            <span className="the-g-n">{fmt(dem[id] || 0)}</span><span className="the-g-t">{t}<small>{s}</small></span></button>
        ))}
      </div>
      <div className="toolbar ht-loc">
        {KY.map(([k, t]) => <button key={k} className={'pv-seg' + (ky === k ? ' on' : '')} onClick={() => chonKy(k)}>{t}</button>)}
        {ky === 'tuy' && <><DateBox label="Từ ngày" value={tu} onChange={setTu} /><DateBox label="Đến ngày" value={den} onChange={setDen} /></>}
        {xemHet && <div className="ht-sel"><Sel value={pb} onChange={setPb} placeholder="Tất cả phòng ban"
          options={[{ value: '', label: 'Tất cả phòng ban' }, ...(dm.phong_ban || []).map((p) => ({ value: p.ma, label: p.ten }))]} /></div>}
        <div className="ht-sel"><Sel value={md} onChange={setMd} placeholder="Tất cả mức độ"
          options={[{ value: '', label: 'Tất cả mức độ' }, ...(dm.muc_do || []).map((m) => ({ value: String(m.ma), label: m.ten }))]} /></div>
        <div className="cb-tim"><IcSearch /><input className="inp" placeholder="Tìm mã phiếu, cửa hàng, nội dung, người gửi…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn btn-ai" onClick={() => { tai(); doiDem(); }}><IcRefresh /> Làm mới</button>
      </div>

      {!ds ? <div className="card lp-cho"><i /><span>Đang tải danh sách phiếu…</span></div> : xemHet ? (
        <div className="tbl-wrap">
          <table className="tbl cb-bang ht-bang">
            <thead><tr>
              <th className="cb-stt">#</th>{th('tao_luc', 'Phiếu', 'cb-trai')}{th('ten_ch', 'Cửa hàng', 'cb-trai')}{th('ten_pb', 'Phòng ban · hạng mục', 'cb-trai')}
              {th('muc_do', 'Mức độ')}{th('trang_thai', 'Trạng thái')}{th('phut_pb', 'Thời gian xử lý')}{th('qua_han', 'Thời hạn')}
            </tr></thead>
            <tbody>
              {hien.slice(0, 600).map((x, i) => <DongPhieu key={x.id} x={x} i={i} mo={() => moPhieu(x.ma_phieu)} />)}
              {!hien.length && <tr><td colSpan="8" className="cb-trong">Không có phiếu nào khớp bộ lọc</td></tr>}
            </tbody>
          </table>
          {hien.length > 600 && <div className="cb-mo" style={{ padding: 10, textAlign: 'center' }}>Đang hiện 600 / {fmt(hien.length)} phiếu — thu hẹp bộ lọc để xem hết</div>}
        </div>
      ) : (
        <div className="ht-the-ds">
          {hien.map((x) => <ThePhieu key={x.id} x={x} mo={() => moPhieu(x.ma_phieu)} />)}
          {!hien.length && <div className="card cb-trong">Chưa có phiếu nào trong kỳ này</div>}
        </div>
      )}
    </>
  );
}

function NhanTT({ x }) {
  const t = TT[x.trang_thai] || [x.trang_thai, ''];
  return <span className={'ht-tt ' + t[1]}>{t[0]}</span>;
}
function NhanMD({ md, ten }) {
  return <span className="ht-md-nhan" style={{ '--md': MAU_MD[md] || '#1E5F63' }}>{ten || ('Mức ' + md)}</span>;
}
function HanPhieu({ x }) {
  if (x.trang_thai === 'HUY') return <span className="cb-mo">—</span>;
  if (x.trang_thai === 'MOI') {
    const con = (x.sla_phut || 1440) - (x.phut_mo || 0);
    return con < 0 ? <span className="ht-han tre">Trễ {thoiLuong(-con)}</span> : <span className="ht-han con">Còn {thoiLuong(con)}</span>;
  }
  return x.qua_han ? <span className="ht-han tre">Trễ hạn</span> : <span className="ht-han dat">Đạt hạn</span>;
}
const tenMD = (x) => String(x.ten_muc_do || '').replace(/^\d\.\s*/, '').split(':')[0];

function DongPhieu({ x, i, mo }) {
  return (
    <tr className="ht-dong" onClick={mo}>
      <td className="cb-stt">{i + 1}</td>
      <td className="cb-trai"><b className="mono">{x.ma_phieu}</b>{x.gap && <span className="ht-gap">GẤP</span>}
        <div className="cb-mo">{ddGio(x.tao_luc)}{x.so_tep > 0 && ` · ${x.so_tep} tệp`}{x.nguon === 'SHEET' && ' · sheet cũ'}</div></td>
      <td className="cb-trai"><b>{x.ten_ch}</b><div className="cb-mo">{(x.khu_vuc || '').replace(/^Khu vực\s*/, '')}{x.ho_ten && ' · ' + x.ho_ten}</div></td>
      <td className="cb-trai ht-noi"><span className="ht-pb-cham" />{x.ten_pb}<div className="cb-mo" title={x.mo_ta}>{x.hang_muc} — {x.mo_ta}</div></td>
      <td className="center"><NhanMD md={x.muc_do} ten={tenMD(x)} /></td>
      <td className="center"><NhanTT x={x} /></td>
      <td className="center ht-tgxl">{x.phut_pb != null
        ? <><span>Phòng ban <b className="mono">{thoiLuong(x.phut_pb)}</b></span>{x.phut_xong != null && <span>Hoàn tất <b className="mono">{thoiLuong(x.phut_xong)}</b></span>}</>
        : x.phut_mo != null ? <span>Đã chờ <b className="mono">{thoiLuong(x.phut_mo)}</b></span> : '—'}</td>
      <td className="center"><HanPhieu x={x} /></td>
    </tr>
  );
}

function ThePhieu({ x, mo }) {
  return (
    <button type="button" className={'card ht-the ' + (TT[x.trang_thai]?.[1] || '')} onClick={mo}>
      <div className="ht-the-dau"><b className="mono">{x.ma_phieu}</b><NhanTT x={x} /></div>
      <div className="ht-the-pb">{x.ten_pb} · {x.hang_muc}</div>
      <div className="ht-the-mo">{x.mo_ta}</div>
      <div className="ht-the-chan">
        <span>{ddGio(x.tao_luc)}</span><NhanMD md={x.muc_do} ten={tenMD(x)} />
        {x.trang_thai === 'PB_XONG' && <span className="ht-the-goi">Phòng ban đã xong — bấm để xác nhận</span>}
      </div>
    </button>
  );
}

// =====================================================================================
// CHI TIẾT PHIẾU
function ChiTiet({ ma, goi, baoToast, dong, doi }) {
  const [x, setX] = useState(null);
  const [loi, setLoi] = useState(null);
  const [dang, setDang] = useState('');
  const [huy, setHuy] = useState(null);
  const [gc, setGc] = useState(null);
  const [xemTin, setXemTin] = useState(null);

  const tai = useCallback(async () => {
    try { const r = await goi('fn_ht_xem', { p_khoa: String(ma) }); setX(r); setLoi(null);
      setGc((s) => s ?? { nguyen_nhan: r.nguyen_nhan || '', huong_xu_ly: r.huong_xu_ly || '', ghi_chu: r.ghi_chu || '' }); }
    catch (e) { setLoi(e.message); }
  }, [goi, ma]);
  useEffect(() => { tai(); const t = setInterval(tai, 8000); return () => clearInterval(t); }, [tai]);

  const lam = async (hd, lyDo) => {
    setDang(hd);
    try {
      const r = await goi('fn_ht_thao_tac', { p_id: x.id, p_hd: hd, p_ly_do: lyDo || null });
      baoToast(r?.thong_bao || 'Đã cập nhật'); setHuy(null); await tai(); doi();
    } catch (e) { baoToast('Lỗi: ' + e.message); }
    finally { setDang(''); }
  };
  const luuGc = async () => {
    setDang('gc');
    try { await goi('fn_ht_ghi_chu', { p_id: x.id, p: gc }); baoToast('Đã lưu ghi chú xử lý'); await tai(); }
    catch (e) { baoToast('Lỗi: ' + e.message); }
    finally { setDang(''); }
  };

  const q = x?.quyen || {};
  const buoc = x ? [
    { t: 'Gửi phiếu', luc: x.tao_luc, ai: x.ho_ten || x.nguoi_tao, xong: true },
    { t: 'Phòng ban báo xong', luc: x.pb_xong_luc, ai: x.pb_xong_boi, xong: !!x.pb_xong_luc, sau: x.phut_pb },
    { t: 'Cửa hàng xác nhận', luc: x.ch_xong_luc, ai: x.ch_xong_boi, xong: !!x.ch_xong_luc, sau: x.phut_xong },
  ] : [];
  const daQua = x ? (x.trang_thai === 'MOI' ? x.phut_mo : x.phut_pb) : null;
  const pctHan = x && x.sla_phut ? Math.min(100, Math.round(((daQua || 0) * 100) / x.sla_phut)) : 0;
  const tep = x?.tep || [];

  return (
    <LopPhu onClose={dong} rong={900} tieuDe={x ? 'Phiếu ' + x.ma_phieu : 'Phiếu ' + ma}
      phu={x ? `${x.ten_ch} · ${x.ten_pb} · ${ddGio(x.tao_luc)}` : 'Đang tải…'}>
      {loi && <div className="cb-xn"><div className="cb-loi-to"><IcAlert /> {loi}</div></div>}
      {!x && !loi && <div className="lp-cho"><i /><span>Đang tải phiếu…</span></div>}
      {x && (
        <div className="ht-ct">
          <div className="ht-ct-dau">
            <NhanTT x={x} /><NhanMD md={x.muc_do} ten={x.ten_muc_do} />
            {x.gap && <span className="ht-gap">BQL YÊU CẦU XỬ LÝ GẤP · {ddGio(x.gap_luc)}</span>}
            {x.nguon === 'SHEET' && <span className="cb-nhan">Phiếu từ sheet cũ · dòng {x.dong_sheet}</span>}
          </div>

          <div className="ht-buoc-ngang">
            {buoc.map((b, i) => (
              <div key={i} className={'ht-bn' + (b.xong ? ' xong' : '') + (x.trang_thai === 'HUY' && !b.xong ? ' huy' : '')}>
                <span className="ht-bn-cham">{b.xong ? <IcCheck /> : i + 1}</span>
                <b>{b.t}</b>
                <small>{b.luc ? ddGio(b.luc) : x.trang_thai === 'HUY' ? 'Đã hủy' : 'Chưa'}{b.sau != null && ` · sau ${thoiLuong(b.sau)}`}</small>
                {b.ai && <small className="ht-bn-ai">{b.ai}</small>}
              </div>
            ))}
          </div>

          {x.trang_thai !== 'HUY' && (
            <div className="ht-han-khung">
              <div className="kt-info"><span className="kt-nhan">Thời hạn tiếp nhận xử lý · {hanText(x.sla_phut)}</span>
                <span className="kt-so"><b>{thoiLuong(daQua)}</b> {x.trang_thai === 'MOI' ? 'đã chờ' : 'phòng ban xử lý'}</span></div>
              <div className={'kt-bar' + (x.qua_han ? ' ht-bar-tre' : '')}><div className="kt-fill" style={{ width: Math.max(pctHan, 3) + '%' }}>
                {x.trang_thai === 'MOI' && <span className="kt-song" />}{pctHan >= 12 && <span className="kt-pct">{pctHan}%</span>}</div></div>
            </div>
          )}

          <div className="ht-ct-luoi">
            {[['Cửa hàng', x.ten_ch + (x.ma_ch ? ' · ' + x.ma_ch : '')], ['Khu vực', x.khu_vuc], ['Người gửi', x.ho_ten],
              ['Số điện thoại', x.sdt ? <a href={'tel:' + x.sdt} className="mono">{x.sdt}</a> : '—'], ['Phòng ban', x.ten_pb], ['Hạng mục', x.hang_muc]]
              .map(([k, v]) => <div key={k} className="ht-ct-o"><span>{k}</span><b>{v || '—'}</b></div>)}
          </div>
          <div className="ht-ct-mo"><span>Mô tả</span><p>{x.mo_ta}</p></div>

          {tep.length > 0 && (
            <div className="ht-ct-tep">
              {tep.map((t, i) => /^image\//.test(t.loai || '')
                ? <a key={i} href={t.url} target="_blank" rel="noreferrer" className="ht-ct-anh"><img src={t.url} alt={t.ten} loading="lazy" /></a>
                : <a key={i} href={t.url} target="_blank" rel="noreferrer" className="ht-ct-file"><IcTep /> {t.ten || 'Tệp đính kèm'}</a>)}
            </div>
          )}

          {x.khoa_cu && (x.trang_thai === 'MOI' || x.trang_thai === 'PB_XONG') && (
            <div className="ht-ct-nut"><IcAlert /><span className="cb-mo">Phiếu tạo từ form cũ — xác nhận bằng nút HOÀN TẤT XỬ LÝ trên Telegram (sheet cũ đang theo dõi phiếu này).</span></div>
          )}
          {x.trang_thai !== 'HUY' && (q.pb || q.ch || q.gap || q.huy) && (
            <div className="ht-ct-nut">
              {q.ch && <button className="btn btn-ai" disabled={!!dang} onClick={() => lam('CH_XONG')}><IcCheck /> Cửa hàng xác nhận hoàn tất</button>}
              {q.pb && <button className="btn btn-ai" disabled={!!dang} onClick={() => lam('PB_XONG')}><IcCheck /> Phòng ban báo xong</button>}
              {q.gap && <button className="btn btn-mini" disabled={!!dang} onClick={() => lam('GAP')}><IcFlash /> Yêu cầu xử lý gấp</button>}
              {q.huy && <button className="btn btn-mini ht-nut-huy" disabled={!!dang} onClick={() => setHuy('')}>Hủy phiếu</button>}
              <span className="cb-mo">Nút trên Telegram ở cả 3 nhóm tự cập nhật theo thao tác này.</span>
            </div>
          )}

          {x.tin && (
            <div className="ht-ct-khoi">
              <div className="ht-ct-tieu"><IcChat2 /> Tin Telegram</div>
              <div className="ht-ct-tin">
                {['PB', 'CH', 'HT'].map((v) => {
                  const ds = x.tin.filter((t) => t.vai === v);
                  const g = ds.find((t) => t.lenh === 'sendMessage');
                  const loiTin = ds.filter((t) => t.trang_thai === 'LOI');
                  return (
                    <div key={v} className="ht-ct-tin-o">
                      <b>{TEN_VAI[v]}</b>
                      {!g ? <span className="cb-mo">{x.nguon === 'SHEET' ? 'Gửi từ hệ thống cũ' : 'Không có nhóm để gửi'}</span> : <>
                        <span className={'cb-tt ' + (g.trang_thai === 'DA_GUI' ? 'cb-tt-ok' : g.trang_thai === 'LOI' ? 'cb-tt-loi' : 'cb-tt-dang')}>
                          {g.trang_thai === 'DA_GUI' ? `Đã giao · ${g.tre != null ? fmt(g.tre, 1) + ' giây' : ''}` : g.trang_thai === 'LOI' ? 'Lỗi' : 'Đang gửi'}</span>
                        <small>{ds.length - 1 > 0 ? `${ds.length - 1} lần cập nhật nút` : 'Chưa cập nhật nút'}</small>
                        {loiTin.length > 0 && <small className="cb-do">{loiTin[loiTin.length - 1].loi}</small>}
                        <button className="btn btn-mini" onClick={() => setXemTin({ ten: g.ten || TEN_VAI[v], noi_dung: g.noi_dung, luc: g.tao_luc })}>Xem tin</button>
                      </>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {q.ghi_chu && gc && (
            <div className="ht-ct-khoi">
              <div className="ht-ct-tieu"><IcGear /> Ghi chú xử lý (dùng cho báo cáo)</div>
              <div className="ht-luoi3">
                {[['nguyen_nhan', 'Nguyên nhân'], ['huong_xu_ly', 'Hướng xử lý'], ['ghi_chu', 'Ghi chú']].map(([k, t]) => (
                  <div key={k} className="ht-o"><label className="lbl">{t}</label>
                    <textarea className="inp" rows={3} maxLength={1000} value={gc[k]} onChange={(e) => setGc({ ...gc, [k]: e.target.value })} /></div>
                ))}
              </div>
              <div style={{ textAlign: 'right', marginTop: 8 }}><button className="btn btn-ai" disabled={dang === 'gc'} onClick={luuGc}><IcCheck /> Lưu ghi chú</button></div>
            </div>
          )}

          <div className="ht-ct-khoi">
            <div className="ht-ct-tieu"><IcClock /> Nhật ký phiếu</div>
            <div className="ht-nk">
              {(x.su_kien || []).map((s, i) => (
                <div key={i} className={'ht-nk-o ' + String(s.loai).toLowerCase()}>
                  <i />
                  <div><b>{TEN_SK[s.loai] || s.loai}</b>
                    <span>{ddGio(s.luc)}{s.nguoi && ' · ' + s.nguoi}{s.nguon && ` · ${s.nguon === 'TELEGRAM' ? 'Telegram' : s.nguon === 'APP' ? 'App' : 'Hệ thống'}`}</span>
                    {s.chi_tiet?.ly_do && <span>Lý do: {s.chi_tiet.ly_do}</span>}
                    {s.chi_tiet?.loi && <span className="cb-do">{TEN_VAI[s.vai] || ''}: {s.chi_tiet.loi}</span>}
                    {s.loai === 'GUI' && s.chi_tiet && <span>{s.chi_tiet.so_tin} tin · {[s.chi_tiet.pb && 'phòng ban', s.chi_tiet.ch && 'cửa hàng', s.chi_tiet.ht && 'hệ thống'].filter(Boolean).join(', ')}</span>}
                  </div>
                </div>
              ))}
              {!(x.su_kien || []).length && <span className="cb-mo">Phiếu nạp từ sheet cũ — không có nhật ký chi tiết</span>}
            </div>
          </div>
        </div>
      )}
      {huy != null && (
        <LopPhu onClose={() => setHuy(null)} tieuDe="Hủy phiếu" phu={x?.ma_phieu} rong={460}>
          <div className="cb-xn">
            <label className="lbl">Lý do hủy</label>
            <textarea className="inp" rows={3} style={{ width: '100%' }} autoFocus value={huy} onChange={(e) => setHuy(e.target.value)}
              placeholder="Ví dụ: gửi trùng phiếu, cửa hàng tự xử lý được…" />
            <p className="cb-mo" style={{ marginTop: 8 }}>Nút trên Telegram ở cả 3 nhóm sẽ đổi thành ĐÃ HỦY.</p>
            <div className="cb-xn-nut">
              <button className="btn btn-ghost" onClick={() => setHuy(null)}>Quay lại</button>
              <button className="btn btn-ai" disabled={dang === 'HUY' || huy.trim().length < 3} onClick={() => lam('HUY', huy.trim())}>Xác nhận hủy</button>
            </div>
          </div>
        </LopPhu>
      )}
      {xemTin && (
        <LopPhu onClose={() => setXemTin(null)} tieuDe="Nội dung tin Telegram" phu={xemTin.ten} rong={520}>
          <div className="cb-xn"><BongTin {...xemTin} /></div>
        </LopPhu>
      )}
    </LopPhu>
  );
}

// =====================================================================================
// BẢNG ĐIỀU KHIỂN (Quản trị / Điều phối)
function BangDieuKhien({ goi, baoToast, denDs }) {
  const [ky, setKy] = useState('29');
  const [tu, setTu] = useState(truNgay(homNay(), 29));
  const [den, setDen] = useState(homNay());
  const [d, setD] = useState(null);
  const [xepPb, setXepPb] = useState({ k: 'tong', tang: false });

  const tai = useCallback(async () => {
    try { setD(await goi('fn_ht_tong_quan', { p_tu: tu, p_den: den })); } catch (e) { baoToast('Lỗi: ' + e.message); }
  }, [goi, tu, den, baoToast]);
  useEffect(() => { tai(); const t = setInterval(tai, 60000); return () => clearInterval(t); }, [tai]);
  const chonKy = (k) => {
    setKy(k);
    if (k === 'thang') { setTu(homNay().slice(0, 8) + '01'); setDen(homNay()); }
    else if (k !== 'tuy') { setTu(truNgay(homNay(), Number(k))); setDen(homNay()); }
  };

  if (!d) return <div className="cb-xuong">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="cb-xuong-o" style={{ animationDelay: i * 120 + 'ms' }} />)}</div>;
  const k = d.kpi || {}, kt = d.kpi_truoc || {}, m = d.dang_mo || {}, tg = d.telegram || {};
  const chuoi = (d.chuoi || []).map((x) => ({ ...x, chua: Math.max(0, x.tong - x.xong) }));
  const delta = (nay, truoc, nguoc) => {
    if (nay == null || truoc == null || !Number(truoc)) return null;
    const p = ((nay - truoc) / truoc) * 100;
    if (Math.abs(p) < .05) return null;
    const tot = nguoc ? p < 0 : p > 0;
    return <span className={'tq-delta ' + (tot ? 'tang' : 'giam')}>{p > 0 ? '▲' : '▼'} {fmt(Math.abs(p), 1)}% <i>so kỳ trước</i></span>;
  };
  const pbDs = [...(d.phong_ban || [])].sort((a, b) => {
    const A = a[xepPb.k] ?? -1, B = b[xepPb.k] ?? -1; return (A > B ? 1 : A < B ? -1 : 0) * (xepPb.tang ? 1 : -1);
  });
  const maxPb = Math.max(1, ...pbDs.map((x) => x.tong));
  const thPb = (key, t, cls = '') => (
    <th className={'sortable ' + cls} onClick={() => setXepPb((s) => ({ k: key, tang: s.k === key ? !s.tang : false }))}>
      {t} <span className={'sort-ar' + (xepPb.k === key ? '' : ' dim')}>{xepPb.k === key && xepPb.tang ? '▲' : '▼'}</span></th>);
  const wh = tg.webhook || {};
  const whApp = /functions\/v1\/tg-webhook/.test(wh.url || '');

  return (
    <div className="ht-tq">
      <div className="toolbar cb-thanh">
        <span className="cb-thanh-nhan">Kỳ báo cáo</span>
        {[['6', '7 ngày'], ['29', '30 ngày'], ['89', '90 ngày'], ['thang', 'Tháng này'], ['tuy', 'Tùy chọn']].map(([x, t]) =>
          <button key={x} className={'pv-seg' + (ky === x ? ' on' : '')} onClick={() => chonKy(x)}>{t}</button>)}
        {ky === 'tuy' && <><DateBox label="Từ ngày" value={tu} onChange={setTu} /><DateBox label="Đến ngày" value={den} onChange={setDen} /></>}
        <span className="cb-thanh-ghi">{dd(d.tu)} – {dd(d.den)} · {fmt(d.so_ngay)} ngày</span>
        <button className="btn btn-mini" onClick={() => { if (!inBaoCao(d)) baoToast('Trình duyệt chặn cửa sổ in — cho phép mở cửa sổ mới rồi bấm lại'); }}><IcIn /> In báo cáo</button>
        <button className="btn btn-ai" onClick={tai}><IcRefresh /> Làm mới</button>
      </div>

      <div className="cb-kpi-hang">
        <div className="tq-lon cb-kpi">
          <div className="tq-lon-nhan">Phiếu hỗ trợ</div>
          <div className="tq-lon-so">{fmt(k.tb_ngay, 1)}<i>phiếu / ngày</i></div>
          {delta(k.tb_ngay, kt.tb_ngay, true)}
          <DuongMini ds={chuoi.map((x) => x.tong)} mau="#1E5F63" />
          <div className="tq-tach"><span><b>{fmt(k.tong)}</b>tổng phiếu</span><span><b>{fmt(k.so_ch)}</b>cửa hàng gửi</span></div>
        </div>
        <div className={'tq-lon cb-kpi tq-bam' + (m.qua_han ? ' canh-bao' : '')} onClick={denDs}>
          <div className="tq-lon-nhan">Đang mở</div>
          <div className="tq-lon-so">{fmt(m.tong)}<i>phiếu</i></div>
          <div className="cb-phu-mini">{m.lau_nhat != null ? 'Lâu nhất đã chờ ' + thoiLuong(m.lau_nhat) : 'Không còn phiếu tồn'}</div>
          <div className="tq-tach"><span><b>{fmt(m.qua_han)}</b>quá hạn</span><span><b>{fmt(m.cho_xac_nhan)}</b>chờ cửa hàng</span></div>
        </div>
        <div className="tq-lon cb-kpi">
          <div className="tq-lon-nhan">Phòng ban xử lý</div>
          <div className="tq-lon-so">{k.pb_trung_vi != null ? thoiLuong(k.pb_trung_vi) : '—'}<i>trung vị</i></div>
          {delta(k.pb_tb, kt.pb_tb, true)}
          <DuongMini ds={chuoi.map((x) => x.pb_tv)} mau="#CBA45A" />
          <div className="tq-tach"><span><b>{thoiLuong(k.pb_tb)}</b>trung bình</span><span><b>{fmt(k.pb_xong)}</b>phiếu đã xử lý</span></div>
        </div>
        <div className={'tq-lon cb-kpi' + (k.dat_sla != null && k.dat_sla < 80 ? ' canh-bao' : '')}>
          <div className="tq-lon-nhan">Đạt thời hạn</div>
          <div className="tq-lon-so">{k.dat_sla != null ? fmt(k.dat_sla, 1) : '—'}<i>%</i></div>
          {delta(k.dat_sla, kt.dat_sla)}
          <div className="cb-phu-mini">Phòng ban báo xong trong thời hạn của mức độ ưu tiên</div>
          <div className="tq-tach"><span><b>{fmt(k.khan)}</b>phiếu khẩn cấp</span><span><b>{fmt(k.gap)}</b>yêu cầu gấp</span></div>
        </div>
        <div className="tq-lon cb-kpi">
          <div className="tq-lon-nhan">Hoàn tất</div>
          <div className="tq-lon-so">{k.ty_le_xong != null ? fmt(k.ty_le_xong, 1) : '—'}<i>%</i></div>
          <div className="cb-phu-mini">Cửa hàng xác nhận sau {thoiLuong(k.xong_trung_vi)} (trung vị)</div>
          <div className="tq-tach"><span><b>{fmt(k.hoan_tat)}</b>phiếu hoàn tất</span><span><b>{fmt(k.co_tep)}</b>có tệp đính kèm</span></div>
        </div>
      </div>

      <div className="cb-bd-luoi">
        <div className="card"><BieuDo ds={chuoi} tieuDe="Phiếu theo ngày" donVi="phiếu"
          cot={[{ k: 'xong', ten: 'Hoàn tất', mau: '#3FB6A8' }, { k: 'chua', ten: 'Chưa kết thúc', mau: '#D6006C' }]} /></div>
        <div className="card"><BieuDo ds={chuoi} tieuDe="Thời gian phòng ban xử lý theo ngày (phút, trung vị)"
          duong={[{ k: 'pb_tv', ten: 'Phút xử lý', mau: '#CBA45A' }]} /></div>
      </div>

      <div className="card ht-khoi">
        <div className="ht-khoi-dau"><b>Theo phòng ban</b><span>Bấm tiêu đề cột để sắp xếp</span></div>
        <div className="tbl-wrap">
          <table className="tbl cb-bang">
            <thead><tr>
              <th className="cb-stt">#</th>{thPb('ten', 'Phòng ban', 'cb-trai')}{thPb('tong', 'Tổng phiếu')}{thPb('tb_ngay', 'TB / ngày')}
              {thPb('khan', 'Khẩn cấp')}{thPb('mo', 'Đang mở')}{thPb('qua_han', 'Quá hạn')}{thPb('pb_trung_vi', 'Xử lý trung vị')}{thPb('pb_tb', 'Xử lý TB')}{thPb('dat_sla', 'Đạt thời hạn')}
            </tr></thead>
            <tbody>
              {pbDs.map((x, i) => (
                <tr key={x.ma}>
                  <td className="cb-stt">{i + 1}</td>
                  <td className="cb-trai"><span className="ht-pb-cham" style={{ background: x.mau }} /><b>{x.ten}</b>
                    <div className="ht-thanh-nho"><i style={{ width: (x.tong * 100) / maxPb + '%', background: x.mau }} /></div></td>
                  <td className="center mono"><b>{fmt(x.tong)}</b></td>
                  <td className="center mono">{fmt(x.tb_ngay, 1)}</td>
                  <td className="center mono">{fmt(x.khan)}</td>
                  <td className="center mono">{fmt(x.mo)}</td>
                  <td className={'center mono' + (x.qua_han ? ' cb-do' : '')}>{fmt(x.qua_han)}</td>
                  <td className="center mono">{thoiLuong(x.pb_trung_vi)}</td>
                  <td className="center mono">{thoiLuong(x.pb_tb)}</td>
                  <td className="center">{x.dat_sla != null ? <span className={'ht-han ' + (x.dat_sla >= 80 ? 'dat' : 'tre')}>{fmt(x.dat_sla, 1)}%</span> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ht-hai">
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Theo mức độ ưu tiên</b></div>
          <div className="ht-md-tk">
            {(d.muc_do || []).map((x) => (
              <div key={x.ma} className="ht-md-tk-o" style={{ '--md': MAU_MD[x.ma] }}>
                <b>{x.ten}</b><small>Thời hạn {hanText(x.sla_phut)}</small>
                <div className="ht-md-tk-so"><span><em>{fmt(x.tong)}</em>phiếu</span><span><em>{fmt(x.tb_ngay, 1)}</em>/ ngày</span>
                  <span><em>{x.dat_sla != null ? fmt(x.dat_sla, 0) + '%' : '—'}</em>đạt hạn</span></div>
                <small>Xử lý trung bình {thoiLuong(x.pb_tb)}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Giờ gửi phiếu trong tuần</b><span>Màu đậm = nhiều phiếu</span></div>
          <BanDoNhiet gio={d.gio || []} />
        </div>
      </div>

      <div className="ht-hai">
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Hạng mục phát sinh nhiều nhất</b></div>
          <div className="ht-top">
            {(d.hang_muc || []).slice(0, 10).map((x, i) => {
              const max = d.hang_muc[0]?.tong || 1;
              return (
                <div key={i} className="ht-top-o"><span className="ht-top-ten"><b>{x.ten}</b><small>{x.pb}</small></span>
                  <div className="kt-bar cb-loi-bar"><div className="kt-fill" style={{ width: (x.tong * 100) / max + '%' }} /></div>
                  <span className="ht-top-so mono"><b>{fmt(x.tong)}</b><small>{fmt(x.tb_ngay, 2)}/ngày</small></span></div>
              );
            })}
            {!(d.hang_muc || []).length && <span className="cb-mo">Chưa có phiếu trong kỳ</span>}
          </div>
        </div>
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Cửa hàng gửi nhiều phiếu</b></div>
          <div className="tbl-wrap">
            <table className="tbl cb-bang">
              <thead><tr><th className="cb-stt">#</th><th className="cb-trai">Cửa hàng</th><th>Phiếu</th><th>TB / ngày</th><th>Khẩn cấp</th><th className="cb-trai">Vấn đề hay gặp</th></tr></thead>
              <tbody>{(d.cua_hang || []).slice(0, 10).map((x, i) => (
                <tr key={x.ma || x.ten}><td className="cb-stt">{i + 1}</td>
                  <td className="cb-trai"><b>{x.ten}</b><div className="cb-mo">{(x.kv || '').replace(/^Khu vực\s*/, '')}</div></td>
                  <td className="center mono"><b>{fmt(x.tong)}</b></td><td className="center mono">{fmt(x.tb_ngay, 2)}</td>
                  <td className="center mono">{fmt(x.khan)}</td><td className="cb-trai">{x.top_hm}</td></tr>))}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="ht-hai">
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Theo khu vực</b></div>
          <div className="tbl-wrap">
            <table className="tbl cb-bang">
              <thead><tr><th className="cb-stt">#</th><th className="cb-trai">Khu vực</th><th>Phiếu</th><th>TB / ngày</th><th>Cửa hàng gửi</th><th>Xử lý TB</th></tr></thead>
              <tbody>{(d.khu_vuc || []).map((x, i) => (
                <tr key={x.ten}><td className="cb-stt">{i + 1}</td><td className="cb-trai"><b>{x.ten.replace(/^Khu vực\s*/, '')}</b></td>
                  <td className="center mono"><b>{fmt(x.tong)}</b></td><td className="center mono">{fmt(x.tb_ngay, 1)}</td>
                  <td className="center mono">{fmt(x.so_ch)}</td><td className="center mono">{thoiLuong(x.pb_tb)}</td></tr>))}</tbody>
            </table>
          </div>
        </div>
        <div className="card ht-khoi ht-tg">
          <div className="ht-khoi-dau"><b>Kênh Telegram</b><span>Sức khỏe đường truyền phiếu</span></div>
          <div className="ht-tg-luoi">
            <div className="ht-tg-o"><span>Tin phiếu đã giao</span>
              <b>{tg.tin?.tong ? fmt((tg.tin.ok * 100) / tg.tin.tong, 1) + '%' : '—'}</b>
              <small>{fmt(tg.tin?.ok)} / {fmt(tg.tin?.tong)} tin · {fmt(tg.tin?.loi)} lỗi · trễ TB {tg.tin?.tre_tb != null ? fmt(tg.tin.tre_tb, 1) + ' giây' : '—'}</small></div>
            <div className="ht-tg-o"><span>Phản hồi nút bấm</span>
              <b>{tg.nut?.ms_tb != null ? fmt(tg.nut.ms_tb) + ' ms' : '—'}</b>
              <small>{fmt(tg.nut?.lan)} lượt bấm · P95 {tg.nut?.ms_p95 != null ? fmt(tg.nut.ms_p95) + ' ms' : '—'} · {fmt(tg.nut?.loi)} lỗi</small></div>
            <div className="ht-tg-o"><span>Nút bấm đang chạy qua</span>
              <b className={whApp ? 'ht-xanh' : ''}>{wh.url ? (whApp ? 'Máy chủ app' : 'Apps Script cũ') : 'Chưa kiểm tra'}</b>
              <small>{wh.luc ? 'Kiểm tra ' + ddGio(wh.luc) : ''}{wh.cho ? ` · ${wh.cho} cập nhật đang chờ` : ''}</small></div>
            <div className="ht-tg-o"><span>Chuyển về Apps Script</span>
              <b>{fmt(tg.chuyen_cu)}</b><small>lượt bấm nút phiếu cũ trong kỳ</small></div>
          </div>
          {wh.loi_cuoi && <div className="cb-loi-nho">Lỗi gần nhất của webhook: {wh.loi_cuoi}</div>}
        </div>
      </div>
      <div className="cb-mo ht-chu-thich">Số liệu không tính phiếu đã hủy. Phiếu trước ngày chuyển hệ thống được nạp từ sheet "PHIẾU HỖ TRỢ CỬA HÀNG 247".</div>
    </div>
  );
}

function BanDoNhiet({ gio }) {
  const o = {}; let max = 1;
  gio.forEach(([d, h, n]) => { o[d + '-' + h] = n; max = Math.max(max, n); });
  const THU = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const H = Array.from({ length: 17 }, (_, i) => i + 6);   // 6h → 22h
  return (
    <div className="ht-nhiet">
      <div className="ht-nhiet-hang ht-nhiet-gio"><span />{H.map((h) => <em key={h}>{h % 2 === 0 ? h : ''}</em>)}</div>
      {THU.map((t, i) => (
        <div key={t} className="ht-nhiet-hang"><span>{t}</span>
          {H.map((h) => { const n = o[(i + 1) + '-' + h] || 0;
            return <i key={h} title={`${t} ${h}:00 — ${n} phiếu`} style={{ background: n ? `rgba(30,95,99,${0.12 + (0.88 * n) / max})` : '#F1F3F2' }} />; })}
        </div>
      ))}
    </div>
  );
}

// In báo cáo giấy A4 (anh xem báo cáo trên giấy) — mở cửa sổ riêng, chữ đen trắng rõ ràng
function inBaoCao(d) {
  const k = d.kpi || {}, m = d.dang_mo || {};
  const e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tl = (p) => e(thoiLuong(p));
  const bang = (dau, dong) => `<table><thead><tr>${dau.map((h, i) => `<th${i === 1 ? ' class="t"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${dong.join('')}</tbody></table>`;
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Báo cáo phiếu hỗ trợ 247</title><style>
    @page { size: A4; margin: 14mm 12mm; }
    body { font-family: 'Be Vietnam Pro', Arial, sans-serif; color: #111; font-size: 11pt; margin: 0; }
    h1 { font-size: 17pt; margin: 0 0 2px; } .phu { color: #444; font-size: 10pt; margin-bottom: 12px; }
    h2 { font-size: 12pt; margin: 16px 0 6px; border-bottom: 1.5px solid #111; padding-bottom: 3px; }
    .kpi { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
    .kpi div { border: 1px solid #999; border-radius: 6px; padding: 6px 8px; } .kpi b { display: block; font-size: 15pt; } .kpi span { font-size: 9pt; color: #333; }
    table { width: 100%; border-collapse: collapse; font-size: 10pt; page-break-inside: auto; } tr { page-break-inside: avoid; }
    th, td { border: 1px solid #999; padding: 4px 6px; text-align: center; vertical-align: middle; } th { background: #eee; } .t { text-align: left; }
    .chan { margin-top: 14px; font-size: 9pt; color: #444; }
  </style></head><body>
  <h1>BÁO CÁO PHIẾU HỖ TRỢ 247</h1>
  <div class="phu">Kỳ báo cáo: ${dd(d.tu)} – ${dd(d.den)} (${d.so_ngay} ngày) · In lúc ${e(ddGio(new Date().toISOString()))}</div>
  <div class="kpi">
    <div><span>Phiếu / ngày (TB)</span><b>${fmt(k.tb_ngay, 1)}</b><span>Tổng ${fmt(k.tong)} phiếu · ${fmt(k.so_ch)} cửa hàng</span></div>
    <div><span>Đang mở</span><b>${fmt(m.tong)}</b><span>${fmt(m.qua_han)} quá hạn · ${fmt(m.cho_xac_nhan)} chờ cửa hàng</span></div>
    <div><span>Phòng ban xử lý (trung vị)</span><b>${tl(k.pb_trung_vi)}</b><span>Trung bình ${tl(k.pb_tb)}</span></div>
    <div><span>Đạt thời hạn</span><b>${k.dat_sla != null ? fmt(k.dat_sla, 1) + '%' : '—'}</b><span>${fmt(k.khan)} phiếu khẩn cấp</span></div>
    <div><span>Hoàn tất</span><b>${k.ty_le_xong != null ? fmt(k.ty_le_xong, 1) + '%' : '—'}</b><span>${fmt(k.hoan_tat)} phiếu</span></div>
  </div>
  <h2>Theo phòng ban</h2>
  ${bang(['#', 'Phòng ban', 'Tổng phiếu', 'TB / ngày', 'Khẩn cấp', 'Đang mở', 'Quá hạn', 'Xử lý trung vị', 'Xử lý TB', 'Đạt thời hạn'],
    (d.phong_ban || []).filter((x) => x.tong || x.mo).map((x, i) => `<tr><td>${i + 1}</td><td class="t">${e(x.ten)}</td><td><b>${fmt(x.tong)}</b></td><td>${fmt(x.tb_ngay, 1)}</td><td>${fmt(x.khan)}</td><td>${fmt(x.mo)}</td><td>${fmt(x.qua_han)}</td><td>${tl(x.pb_trung_vi)}</td><td>${tl(x.pb_tb)}</td><td>${x.dat_sla != null ? fmt(x.dat_sla, 1) + '%' : '—'}</td></tr>`))}
  <h2>Theo mức độ ưu tiên</h2>
  ${bang(['#', 'Mức độ', 'Thời hạn', 'Phiếu', 'TB / ngày', 'Xử lý TB', 'Đạt thời hạn'],
    (d.muc_do || []).map((x, i) => `<tr><td>${i + 1}</td><td class="t">${e(x.ten)}</td><td>${e(hanText(x.sla_phut))}</td><td><b>${fmt(x.tong)}</b></td><td>${fmt(x.tb_ngay, 1)}</td><td>${tl(x.pb_tb)}</td><td>${x.dat_sla != null ? fmt(x.dat_sla, 1) + '%' : '—'}</td></tr>`))}
  <h2>Hạng mục phát sinh nhiều nhất</h2>
  ${bang(['#', 'Hạng mục', 'Phòng ban', 'Phiếu', 'TB / ngày', 'Xử lý TB'],
    (d.hang_muc || []).map((x, i) => `<tr><td>${i + 1}</td><td class="t">${e(x.ten)}</td><td>${e(x.pb)}</td><td><b>${fmt(x.tong)}</b></td><td>${fmt(x.tb_ngay, 2)}</td><td>${tl(x.pb_tb)}</td></tr>`))}
  <h2>Cửa hàng gửi nhiều phiếu</h2>
  ${bang(['#', 'Cửa hàng', 'Khu vực', 'Phiếu', 'TB / ngày', 'Khẩn cấp', 'Vấn đề hay gặp'],
    (d.cua_hang || []).map((x, i) => `<tr><td>${i + 1}</td><td class="t">${e(x.ten)}</td><td>${e((x.kv || '').replace(/^Khu vực\s*/, ''))}</td><td><b>${fmt(x.tong)}</b></td><td>${fmt(x.tb_ngay, 2)}</td><td>${fmt(x.khan)}</td><td>${e(x.top_hm)}</td></tr>`))}
  <h2>Theo khu vực</h2>
  ${bang(['#', 'Khu vực', 'Phiếu', 'TB / ngày', 'Cửa hàng gửi', 'Xử lý TB'],
    (d.khu_vuc || []).map((x, i) => `<tr><td>${i + 1}</td><td class="t">${e(x.ten.replace(/^Khu vực\s*/, ''))}</td><td><b>${fmt(x.tong)}</b></td><td>${fmt(x.tb_ngay, 1)}</td><td>${fmt(x.so_ch)}</td><td>${tl(x.pb_tb)}</td></tr>`))}
  <h2>Theo ngày</h2>
  ${bang(['#', 'Ngày', 'Phiếu', 'Hoàn tất', 'Khẩn cấp', 'Xử lý TB'],
    (d.chuoi || []).map((x, i) => `<tr><td>${i + 1}</td><td class="t">${x.ngay.split('-').reverse().join('/')}</td><td><b>${fmt(x.tong)}</b></td><td>${fmt(x.xong)}</td><td>${fmt(x.khan)}</td><td>${x.pb_tb != null ? tl(x.pb_tb) : '—'}</td></tr>`)
      .concat([`<tr><td></td><td class="t"><b>Trung bình / ngày</b></td><td><b>${fmt(k.tb_ngay, 1)}</b></td><td>${fmt((k.hoan_tat || 0) / (d.so_ngay || 1), 1)}</td><td>${fmt((k.khan || 0) / (d.so_ngay || 1), 1)}</td><td>${tl(k.pb_tb)}</td></tr>`]))}
  <div class="chan">Không tính phiếu đã hủy. "Đạt thời hạn" = phòng ban báo xong trong thời hạn của mức độ ưu tiên. Nguồn: app Điều phối hàng hóa · Phiếu hỗ trợ 247.</div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 300); };<\/script>
  </body></html>`;
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open(); w.document.write(html); w.document.close();
  return true;
}

// =====================================================================================
// CẤU HÌNH (Quản trị)
const MAU_PB = ['#2f5fd0', '#0f8a6b', '#c2410c', '#0e7490', '#db2777', '#64748b', '#1E5F63', '#CBA45A'];

function CauHinh({ goi, baoToast, taiDm }) {
  const [c, setC] = useState(null);
  const [dang, setDang] = useState('');
  const [suaPb, setSuaPb] = useState(null);
  const [pbHm, setPbHm] = useState('IT');
  const [hmMoi, setHmMoi] = useState('');
  const [suaHm, setSuaHm] = useState(null);
  const [mdSua, setMdSua] = useState({});
  const [chatHt, setChatHt] = useState('');
  const [xnWh, setXnWh] = useState(null);

  const tai = useCallback(async () => {
    try { const r = await goi('fn_ht_cau_hinh'); setC(r); setChatHt((s) => s || r.chat_he_thong || ''); } catch (e) { baoToast('Lỗi: ' + e.message); }
  }, [goi, baoToast]);
  useEffect(() => { tai(); }, [tai]);
  const dangKiem = c?.webhook?.dang_kiem || (c?.phong_ban || []).some((p) => p.trang_thai === 'CHUA_KIEM' && p.chat_id);
  useEffect(() => { const t = setInterval(tai, dangKiem ? 3000 : 20000); return () => clearInterval(t); }, [tai, dangKiem]);

  const luu = async (key, p, tb) => {
    setDang(key);
    try { await goi('fn_ht_cau_hinh_luu', { p }); if (tb) baoToast(tb); await tai(); taiDm(); return true; }
    catch (e) { baoToast('Lỗi: ' + e.message); return false; }
    finally { setDang(''); }
  };
  const wh = async (hd) => {
    setDang('wh' + hd);
    try { await goi('fn_ht_webhook', { p_hd: hd }); baoToast(hd === 'XEM' ? 'Đang đọc webhook hiện tại của bot…' : hd === 'BAT' ? 'Đang chuyển nút bấm về máy chủ app…' : 'Đang trả nút bấm về Apps Script…'); setXnWh(null); await tai(); }
    catch (e) { baoToast('Lỗi: ' + e.message); }
    finally { setDang(''); }
  };

  if (!c) return <div className="card lp-cho"><i /><span>Đang tải cấu hình…</span></div>;
  const w = c.webhook || {};
  const info = w.info || {};
  const pbChon = (c.phong_ban || []).find((p) => p.ma === pbHm) || (c.phong_ban || [])[0];
  const ttPb = { OK: ['Bot gửi được', 'cb-tt-ok'], LOI: ['Lỗi', 'cb-tt-loi'], CHUA_KIEM: ['Đang kiểm tra', 'cb-tt-cho'] };

  return (
    <div className="ht-ch">
      <div className="card ht-khoi">
        <div className="ht-khoi-dau"><b>Kết nối Telegram</b><span>Bot dùng chung với Trung tâm cảnh báo</span></div>
        <div className="ht-ket-noi">
          <div className="ht-kn-o"><span>Bot</span>
            <b>{c.bot?.username ? '@' + c.bot.username : c.co_token ? 'Đang kiểm tra' : 'Chưa có bot token'}</b>
            <small>{c.bot?.ok === false ? 'Lỗi: ' + c.bot.loi : c.token_rieng ? 'Token đã nạp ở Trung tâm cảnh báo' : 'Nạp bot token ở Cấu hình › Trung tâm cảnh báo'}</small></div>
          <div className="ht-kn-o"><span>Nút bấm Telegram đang chạy qua</span>
            <b className={w.dang_dung_app ? 'ht-xanh' : ''}>{!info.url ? (info.luc ? 'Chưa đặt webhook' : 'Chưa kiểm tra') : w.dang_dung_app ? 'Máy chủ app (Edge Function)' : 'Apps Script cũ'}</b>
            <small className="mono" title={info.url || ''}>{info.url ? info.url.replace(/^https:\/\//, '').slice(0, 58) + (info.url.length > 66 ? '…' : '') : '—'}</small>
            {info.luc && <small>Kiểm tra {ddGio(info.luc)}{info.cho ? ` · ${info.cho} cập nhật đang chờ` : ''}</small>}
            {info.loi_cuoi && <small className="cb-do">Lỗi gần nhất: {info.loi_cuoi}</small>}</div>
          <div className="ht-kn-o"><span>Webhook cũ (Apps Script) đã lưu</span>
            <b>{w.url_cu ? 'Đã lưu' : 'Chưa có'}</b>
            <small className="mono" title={w.url_cu || ''}>{w.url_cu ? w.url_cu.replace(/^https:\/\//, '').slice(0, 58) + '…' : 'Lưu tự động khi chuyển nút bấm về app'}</small></div>
        </div>
        <div className="ht-kn-nut">
          <button className="btn btn-mini" disabled={!!dang || !c.co_token} onClick={() => wh('XEM')}><IcShield /> Kiểm tra webhook</button>
          {!w.dang_dung_app && <button className="btn btn-ai" disabled={!!dang || !c.co_token || !info.ok} onClick={() => setXnWh('BAT')}><IcFlash /> Chuyển nút bấm về app</button>}
          {w.dang_dung_app && w.url_cu && <button className="btn btn-mini" disabled={!!dang} onClick={() => setXnWh('TAT')}>Trả về Apps Script cũ</button>}
          {w.dang_kiem && <span className="cb-mo">Đang chờ Telegram trả lời…</span>}
        </div>
        <div className="ht-kn-phu">
          <span className="cb-thanh-nhan">Nút trên phiếu tạo từ form cũ</span>
          {[['CHUYEN', 'Chuyển về Apps Script cũ'], ['TU_XU_LY', 'Xử lý ngay trong app']].map(([v, t]) => (
            <button key={v} className={'pv-seg' + (c.phieu_cu === v ? ' on' : '')} disabled={!!dang}
              onClick={() => luu('cu', { phieu_cu: v }, 'Đã đổi cách xử lý nút phiếu cũ')}>{t}</button>))}
          <span className="cb-mo">{c.phieu_cu === 'CHUYEN' ? 'Phiếu cũ vẫn cập nhật sheet như trước.' : 'Phiếu cũ cập nhật trong app (sheet không ghi thêm).'}</span>
        </div>
      </div>

      <div className="ht-hai">
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Nhóm hệ thống (Ban quản lý)</b><span>Nhận mọi phiếu, có nút yêu cầu xử lý gấp</span></div>
          <div className="ht-dong-nhap">
            <input className="inp mono" value={chatHt} onChange={(e) => setChatHt(e.target.value.trim())} placeholder="-5269638108" />
            <button className="btn btn-ai" disabled={dang === 'ht'} onClick={() => luu('ht', { chat_he_thong: chatHt }, 'Đã lưu nhóm hệ thống')}><IcCheck /> Lưu</button>
          </div>
          <p className="cb-mo">Lấy chat id: thêm bot vào nhóm, gõ <b className="mono">/chatid</b> — bot trả lời ngay (khi nút bấm đã chạy qua app).</p>
        </div>
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Nút "Mở phiếu trong app" trên tin Telegram</b><span>Bấm là mở đúng phiếu trên dphh.nonson.vn</span></div>
          {['PB', 'CH', 'HT'].map((v) => (
            <div key={v} className="ht-gat-dong"><span>{TEN_VAI[v]}</span>
              <Gat bat={!!c.nut_app?.[v]} onChange={(b) => luu('nut', { nut_app: { ...(c.nut_app || {}), [v]: b } }, b ? 'Đã bật nút mở app' : 'Đã tắt nút mở app')} /></div>
          ))}
        </div>
      </div>

      <div className="card ht-khoi">
        <div className="ht-khoi-dau"><b>Phòng ban xử lý</b><span>Mỗi phòng ban 1 nhóm Telegram — bot phải có trong nhóm</span>
          <button className="btn btn-mini" disabled={!!dang} onClick={() => luu('kiem', { kiem_phong_ban: true }, 'Đang kiểm tra các nhóm phòng ban')}><IcShield /> Kiểm tra tất cả</button>
          <button className="btn btn-ai" onClick={() => setSuaPb({ moi: true, ma: '', ten: '', chat_id: '', thu_tu: (c.phong_ban || []).length + 1, mau: MAU_PB[0], bat: true })}><IcCong /> Thêm phòng ban</button></div>
        <div className="tbl-wrap">
          <table className="tbl cb-bang">
            <thead><tr><th className="cb-stt">#</th><th className="cb-trai">Phòng ban</th><th className="cb-trai">Nhóm Telegram</th><th>Trạng thái</th><th>Hạng mục</th><th>Bật</th><th>Thao tác</th></tr></thead>
            <tbody>{(c.phong_ban || []).map((p, i) => {
              const tt = ttPb[p.trang_thai] || [p.trang_thai, ''];
              return (
                <tr key={p.ma}><td className="cb-stt">{i + 1}</td>
                  <td className="cb-trai"><span className="ht-pb-cham" style={{ background: p.mau }} /><b>{p.ten}</b><div className="cb-mo mono">{p.ma}</div></td>
                  <td className="cb-trai">{p.chat_id ? <>{p.ten_nhom || <span className="cb-mo">chưa đọc tên nhóm</span>}<div className="cb-mo mono">{p.chat_id}</div></> : <span className="cb-mo">Chưa có nhóm</span>}</td>
                  <td className="center"><span className={'cb-tt ' + tt[1]} title={p.loi || ''}>{tt[0]}</span>{p.loi && <div className="cb-loi-nho">{p.loi}</div>}</td>
                  <td className="center mono">{fmt((p.hang_muc || []).filter((h) => h.bat).length)}</td>
                  <td className="center"><Gat nho bat={p.bat} onChange={(b) => luu('b' + p.ma, { phong_ban: { ma: p.ma, ten: p.ten, bat: b } }, b ? 'Đã bật ' + p.ten : 'Đã ẩn ' + p.ten + ' khỏi form')} /></td>
                  <td className="center"><button className="btn btn-mini" onClick={() => setSuaPb({ ...p })}>Sửa</button></td></tr>);
            })}</tbody>
          </table>
        </div>
      </div>

      <div className="ht-hai">
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Hạng mục chi tiết</b><span>Số trong ngoặc = phiếu 30 ngày</span></div>
          <div className="ht-sel" style={{ maxWidth: 320, marginBottom: 10 }}>
            <Sel value={pbChon?.ma || ''} onChange={setPbHm} options={(c.phong_ban || []).map((p) => ({ value: p.ma, label: p.ten }))} /></div>
          <div className="ht-hm-ds">
            {(pbChon?.hang_muc || []).map((h) => (
              <div key={h.id} className={'ht-hm' + (h.bat ? '' : ' tat')}>
                <Gat nho bat={h.bat} onChange={(b) => luu('h' + h.id, { hang_muc: { id: h.id, bat: b } })} />
                <span>{h.ten} <em>({fmt(h.dung_30)})</em></span>
                <button className="btn btn-mini" onClick={() => setSuaHm({ ...h })}>Sửa</button>
              </div>
            ))}
          </div>
          <div className="ht-dong-nhap">
            <input className="inp" value={hmMoi} onChange={(e) => setHmMoi(e.target.value)} placeholder="Tên hạng mục mới" maxLength={80} />
            <button className="btn btn-ai" disabled={!hmMoi.trim() || dang === 'hm'} onClick={async () => {
              if (await luu('hm', { hang_muc: { phong_ban: pbChon.ma, ten: hmMoi.trim() } }, 'Đã thêm hạng mục')) setHmMoi(''); }}><IcCong /> Thêm</button>
          </div>
        </div>
        <div className="card ht-khoi">
          <div className="ht-khoi-dau"><b>Mức độ ưu tiên &amp; thời hạn</b><span>Thời hạn dùng để tính "Đạt thời hạn"</span></div>
          {(c.muc_do || []).map((m) => {
            const v = mdSua[m.ma] || m;
            const doi = (x) => setMdSua((s) => ({ ...s, [m.ma]: { ...v, ...x } }));
            return (
              <div key={m.ma} className="ht-md-sua" style={{ '--md': MAU_MD[m.ma] }}>
                <div className="ht-luoi3">
                  <div className="ht-o"><label className="lbl">Tên</label><input className="inp" value={v.ten} onChange={(e) => doi({ ten: e.target.value })} /></div>
                  <div className="ht-o"><label className="lbl">Thời hạn (phút)</label><input className="inp mono" inputMode="numeric" value={v.sla_phut} onChange={(e) => doi({ sla_phut: e.target.value.replace(/\D/g, '') })} /></div>
                  <div className="ht-o"><label className="lbl">Diễn giải</label><input className="inp" value={v.dien_giai || ''} onChange={(e) => doi({ dien_giai: e.target.value })} /></div>
                </div>
                <div className="ht-dong-nhap">
                  <input className="inp" value={v.nhan} onChange={(e) => doi({ nhan: e.target.value })} title="Dòng hiển thị trên tin Telegram" />
                  <button className="btn btn-mini" disabled={!mdSua[m.ma] || dang === 'md' + m.ma} onClick={async () => {
                    if (await luu('md' + m.ma, { muc_do: { ...v, sla_phut: Number(v.sla_phut) } }, 'Đã lưu mức độ ' + v.ten)) setMdSua((s) => { const n = { ...s }; delete n[m.ma]; return n; }); }}>Lưu</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card ht-khoi">
        <div className="ht-khoi-dau"><b>Nhật ký máy chủ nút bấm</b><span>40 lượt gần nhất · đo thời gian phản hồi từng lượt bấm</span>
          <span className="cb-mo">{fmt(c.so_lieu?.phieu)} phiếu · {fmt(c.so_lieu?.tu_app)} tạo trong app · {fmt(c.so_lieu?.tu_sheet)} nạp từ sheet cũ</span></div>
        <div className="tbl-wrap">
          <table className="tbl cb-bang">
            <thead><tr><th className="cb-stt">#</th><th>Thời gian</th><th>Loại</th><th>Nhóm</th><th>Phản hồi</th><th>Kết quả</th></tr></thead>
            <tbody>{(c.nhat_ky || []).map((l, i) => (
              <tr key={i}><td className="cb-stt">{i + 1}</td><td className="center">{ddGio(l.luc)}</td>
                <td className="center">{{ NUT: 'Bấm nút phiếu', NUT_CU: 'Bấm nút phiếu cũ', CHUYEN_CU: 'Chuyển về Apps Script', LENH: 'Lệnh /chatid', LOI: 'Lỗi máy chủ' }[l.loai] || l.loai}</td>
                <td className="center">{TEN_VAI[l.vai] || '—'}</td>
                <td className="center mono">{l.ms != null ? fmt(l.ms) + ' ms' : '—'}</td>
                <td className="center">{l.ok ? <span className="cb-tt cb-tt-ok">Thành công</span> : <span className="cb-tt cb-tt-loi" title={l.loi || ''}>Lỗi</span>}
                  {l.loi && <div className="cb-loi-nho">{l.loi}</div>}</td></tr>))}
              {!(c.nhat_ky || []).length && <tr><td colSpan="6" className="cb-trong">Chưa có lượt bấm nào qua máy chủ app</td></tr>}</tbody>
          </table>
        </div>
      </div>

      {suaPb && (
        <LopPhu onClose={() => setSuaPb(null)} tieuDe={suaPb.moi ? 'Thêm phòng ban' : 'Sửa phòng ban'} phu={suaPb.moi ? '' : suaPb.ma} rong={520}>
          <div className="cb-xn">
            <div className="ht-luoi2">
              <div className="ht-o"><label className="lbl">Mã (chữ không dấu)</label>
                <input className="inp mono" disabled={!suaPb.moi} value={suaPb.ma} onChange={(e) => setSuaPb({ ...suaPb, ma: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} placeholder="MARKETING" /></div>
              <div className="ht-o"><label className="lbl">Thứ tự</label>
                <input className="inp mono" inputMode="numeric" value={suaPb.thu_tu} onChange={(e) => setSuaPb({ ...suaPb, thu_tu: e.target.value.replace(/\D/g, '') })} /></div>
            </div>
            <div className="ht-o"><label className="lbl">Tên phòng ban (hiện trên form và tin Telegram)</label>
              <input className="inp" value={suaPb.ten} onChange={(e) => setSuaPb({ ...suaPb, ten: e.target.value })} /></div>
            <div className="ht-o"><label className="lbl">Chat id nhóm Telegram (nhóm bắt đầu bằng dấu -)</label>
              <input className="inp mono" value={suaPb.chat_id || ''} onChange={(e) => setSuaPb({ ...suaPb, chat_id: e.target.value.trim() })} placeholder="-5243035683" /></div>
            <div className="ht-o"><label className="lbl">Màu nhận diện</label>
              <div className="ht-mau">{MAU_PB.map((m) => <button key={m} type="button" className={suaPb.mau === m ? 'on' : ''} style={{ background: m }} onClick={() => setSuaPb({ ...suaPb, mau: m })} aria-label={m} />)}</div></div>
            <p className="cb-mo">Sau khi lưu, hệ thống tự kiểm tra bot có trong nhóm. Phòng ban mới có sẵn hạng mục "Khác".</p>
            <div className="cb-xn-nut">
              <button className="btn btn-ghost" onClick={() => setSuaPb(null)}>Hủy</button>
              <button className="btn btn-ai" disabled={dang === 'pb'} onClick={async () => {
                if (await luu('pb', { phong_ban: { ma: suaPb.ma, ten: suaPb.ten, chat_id: suaPb.chat_id || '', thu_tu: Number(suaPb.thu_tu) || 9, mau: suaPb.mau } }, 'Đã lưu phòng ban')) setSuaPb(null); }}><IcCheck /> Lưu</button>
            </div>
          </div>
        </LopPhu>
      )}
      {suaHm && (
        <LopPhu onClose={() => setSuaHm(null)} tieuDe="Sửa hạng mục" phu={pbChon?.ten} rong={460}>
          <div className="cb-xn">
            <div className="ht-o"><label className="lbl">Tên hạng mục</label>
              <input className="inp" value={suaHm.ten} onChange={(e) => setSuaHm({ ...suaHm, ten: e.target.value })} /></div>
            <div className="ht-o"><label className="lbl">Thứ tự hiển thị</label>
              <input className="inp mono" inputMode="numeric" value={suaHm.thu_tu} onChange={(e) => setSuaHm({ ...suaHm, thu_tu: e.target.value.replace(/\D/g, '') })} /></div>
            <p className="cb-mo">Đổi tên không làm đổi các phiếu cũ (phiếu cũ giữ tên lúc gửi). Hạng mục đã có phiếu khi xóa sẽ chỉ bị ẩn khỏi form.</p>
            <div className="cb-xn-nut">
              <button className="btn btn-ghost ht-nut-huy" onClick={async () => { if (await luu('hmx', { hang_muc: { id: suaHm.id, xoa: true } }, 'Đã xóa / ẩn hạng mục')) setSuaHm(null); }}>Xóa</button>
              <button className="btn btn-ai" onClick={async () => { if (await luu('hms', { hang_muc: { id: suaHm.id, ten: suaHm.ten, thu_tu: Number(suaHm.thu_tu) || 50 } }, 'Đã lưu hạng mục')) setSuaHm(null); }}><IcCheck /> Lưu</button>
            </div>
          </div>
        </LopPhu>
      )}
      {xnWh && (
        <LopPhu onClose={() => setXnWh(null)} tieuDe={xnWh === 'BAT' ? 'Chuyển nút bấm Telegram về app' : 'Trả nút bấm về Apps Script cũ'} rong={560}>
          <div className="cb-xn">
            {xnWh === 'BAT' ? <>
              <p>Sau khi chuyển, mọi lượt bấm nút của bot sẽ đến máy chủ app trước:</p>
              <ul className="ht-ds-y">
                <li>Phiếu tạo trong app: xử lý ngay, nút đổi ở cả 3 nhóm trong khoảng nửa giây.</li>
                <li>Phiếu tạo từ form cũ: tự chuyển nguyên gói về Apps Script cũ — sheet vẫn cập nhật như trước.</li>
                <li>Địa chỉ Apps Script hiện tại được lưu lại để trả về bất cứ lúc nào.</li>
              </ul>
            </> : <p>Nút bấm sẽ quay về Apps Script cũ. Phiếu tạo trong app sẽ không đổi nút được khi bấm trên Telegram cho tới khi chuyển lại.</p>}
            <div className="cb-xn-nut">
              <button className="btn btn-ghost" onClick={() => setXnWh(null)}>Quay lại</button>
              <button className="btn btn-ai" disabled={!!dang} onClick={() => wh(xnWh)}><IcCheck /> {xnWh === 'BAT' ? 'Chuyển về app' : 'Trả về Apps Script'}</button>
            </div>
          </div>
        </LopPhu>
      )}
    </div>
  );
}
