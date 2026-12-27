// ============================================================================
// NEW - 3.261.0 (SQL 469): DANH SÁCH MÃ HÀNG CHÍNH — hộp mở từ tab Hàng chính của màn Chia hàng sale + chính
//   Mỗi dòng là 1 mẫu (không màu / size); máy chủ tự lấy mọi màu, size của mẫu đó. Thêm: dán nhiều mã cùng lúc. Bỏ: tắt mẫu, giữ lại dòng để bật lại.
//   Máy chủ: fn_hang_chinh_ql (ds · them · tat · bat)
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../../lib/supabase.js';
import { useApp } from '../../App.jsx';

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const NHOM = ['Nón bảo hiểm', 'Nón kết hoặc snapback', 'Nón vành'];

export default function DsHangChinh({ dong }) {
  const { user, baoToast } = useApp();
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState('');
  const [q, setQ] = useState('');
  const [dan, setDan] = useState('');
  const [ban, setBan] = useState('');       // mã đang xử lý, '+' = đang thêm
  const daSua = useRef(false);
  const goi = async (viec, dl) => {
    const { data, error } = await sb.rpc('fn_hang_chinh_ql', { p_token: user.token, p_viec: viec, p_dl: dl || {} });
    if (error) { setLoi(error.message); return null; }
    setLoi(''); setDs((data?.ds || []).map(([ma, nganh, nhom, bat, n, ton, gia]) => ({ ma, nganh, nhom, bat, n, ton, gia }))); return data;
  };
  useEffect(() => { goi('ds'); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const ve = () => dong(daSua.current);
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') ve(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); });
  const doi = async (x) => { setBan(x.ma); const r = await goi(x.bat ? 'tat' : 'bat', { ma: x.ma }); setBan(''); if (r) { daSua.current = true; baoToast(x.bat ? `Đã bỏ ${x.ma} khỏi danh sách hàng chính` : `Đã dùng lại ${x.ma}`); } };
  const maDan = useMemo(() => [...new Set(dan.split(/[\s,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean))], [dan]);
  const them = async () => {
    setBan('+'); const r = await goi('them', { ma: maDan }); setBan('');
    if (!r) return;
    if (r.them?.length) daSua.current = true;
    const t = [r.them?.length ? `Đã thêm ${r.them.length} mã` : '', r.co?.length ? `${r.co.length} mã đã có sẵn` : '', r.khong?.length ? `Không tìm thấy: ${r.khong.slice(0, 6).join(', ')}` : ''].filter(Boolean).join(' · ');
    baoToast(t || 'Không có mã nào để thêm'); setDan((r.khong || []).join('\n'));
  };
  const k = q.trim().toUpperCase(); const hien = (ds || []).filter((x) => !k || x.ma.includes(k)); const dung = (ds || []).filter((x) => x.bat);
  return createPortal(
    <div className="modal-nen" onClick={ve}>
      <div className="modal-hop hc-hop" role="dialog" aria-label="Danh sách mã hàng chính" onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>Danh sách mã hàng chính{ds ? ` · ${fmt(dung.length)} mẫu` : ''}</b><button className="modal-x" onClick={ve} aria-label="Đóng">✕</button></div>
        <div className="modal-than">
          <div className="hc-them">
            <textarea value={dan} onChange={(e) => setDan(e.target.value)} rows={2} placeholder="Thêm mã: gõ hoặc dán nhiều mã, ví dụ BTG-XM151, MC037A" aria-label="Mã cần thêm" />
            <button className="btn btn-ai" onClick={them} disabled={!maDan.length || ban === '+'}>{ban === '+' ? 'Đang thêm…' : maDan.length ? `Thêm ${maDan.length} mã` : 'Thêm mã'}</button>
          </div>
          <label className="odn-tim hc-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã trong danh sách…" /></label>
          {loi && <div className="odn-bao do">Không tải được: {loi} <button onClick={() => goi('ds')}>Thử lại</button></div>}
          {!ds && !loi && <div className="odn-trong">Đang tải danh sách…</div>}
          <div className="hc-ds">
            {NHOM.map((n) => { const v = hien.filter((x) => x.nhom === n); if (!v.length) return null; return (
              <section key={n}>
                <h4>{n} <small>{fmt(v.filter((x) => x.bat).length)} mẫu · tồn kho chính {fmt(v.reduce((s, x) => s + (x.bat ? x.ton : 0), 0))}</small></h4>
                <div className="hc-o">{v.map((x) => (
                  <div key={x.ma} className={'hc-m' + (x.bat ? '' : ' tat')}>
                    <span><b>{x.ma}</b><small>{x.bat ? `${fmt(x.n)} màu, size · tồn ${fmt(x.ton)}${x.gia ? ' · ' + fmt(x.gia) + 'đ' : ''}` : 'đã bỏ, không chia'}</small></span>
                    <button onClick={() => doi(x)} disabled={ban === x.ma} aria-label={(x.bat ? 'Bỏ ' : 'Dùng lại ') + x.ma}>{x.bat ? 'Bỏ' : 'Dùng lại'}</button>
                  </div>))}</div>
              </section>); })}
            {ds && !hien.length && <div className="odn-trong">Không có mã nào khớp "{q}".</div>}
          </div>
        </div>
      </div>
    </div>, document.body);
}
