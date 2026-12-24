// NEW - Hàng hóa và thị hiếu · TỪ ĐIỂN MÀU: sửa tên, mã màu (hex), đánh dấu đã duyệt — lưu bằng fn_pt_hh_mau_luu (không xoá)
import { useEffect, useMemo, useState } from 'react';
import { goiPt, useTaiPt, fmt, n0, ngayVN } from '../chung.js';
import { mauHex, sangQua, useHep } from './chungHh.jsx';

export default function TuDienMau({ ctx, onDong, onDaLuu }) {
  const hep = useHep();
  const r = useTaiPt(true, 'fn_pt_hh_mau_ds', { p_token: ctx.user.token }, 'mau');
  const [sua, setSua] = useState({});       // ma -> { ten, hex, da_duyet }
  const [loc, setLoc] = useState('cho');
  const [tim, setTim] = useState('');
  const [dang, setDang] = useState(false);
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onDong(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onDong]);
  const goc = useMemo(() => Object.fromEntries((r.d || []).map((m) => [m.ma, m])), [r.d]);
  const lay = (m) => ({ ...m, ...(sua[m.ma] || {}) });
  const ds = useMemo(() => {
    const q = tim.trim().toLowerCase();
    return (r.d || []).filter((m) => (loc === 'tat' || (loc === 'cho' ? !m.da_duyet : m.da_duyet))
      && (!q || (m.ma + ' ' + (m.ten || '')).toLowerCase().includes(q)));
  }, [r.d, loc, tim]);
  const doi = Object.keys(sua).filter((k) => {
    const a = goc[k], b = lay(goc[k] || {});
    return a && (a.ten !== b.ten || (a.hex || '') !== (b.hex || '') || !!a.da_duyet !== !!b.da_duyet);
  });
  const dat = (ma, k, v) => setSua((s) => ({ ...s, [ma]: { ...(s[ma] || {}), [k]: v } }));
  const luu = async () => {
    if (!doi.length || dang) return;
    setDang(true);
    try {
      const p_ds = doi.map((k) => { const m = lay(goc[k]); return { ma: m.ma, ten: (m.ten || '').trim() || m.ma, hex: m.hex || null, da_duyet: !!m.da_duyet }; });
      const kq = await goiPt('fn_pt_hh_mau_luu', { p_token: ctx.user.token, p_ds });
      ctx.baoToast(`Đã lưu ${fmt(kq?.luu ?? p_ds.length)} màu`);
      onDaLuu();
    } catch (e) {
      ctx.baoToast('Không lưu được: ' + (e?.message || e));
      setDang(false);
    }
  };
  const soCho = (r.d || []).filter((m) => !m.da_duyet).length;
  return (
    <div className="modal-nen" onMouseDown={(e) => { if (e.target === e.currentTarget) onDong(); }}>
      <div className="modal-hop pthh-tdm" role="dialog" aria-modal="true" aria-label="Từ điển màu">
        <div className="modal-dau">
          <div className="pthh-tdm-dau"><b>Từ điển màu</b><small>Tên và mã màu dùng để vẽ biểu đồ màu sắc · {fmt(soCho)} màu chờ duyệt</small></div>
          <button type="button" className="modal-x" onClick={onDong} aria-label="Đóng">✕</button>
        </div>
        <div className="pthh-tdm-cong">
          <div className="sc5-seg" role="group" aria-label="Lọc">
            {[['cho', 'Chờ duyệt'], ['da', 'Đã duyệt'], ['tat', 'Tất cả']].map(([k, t]) => <button key={k} type="button" className={loc === k ? 'on' : ''} onClick={() => setLoc(k)}>{t}</button>)}
          </div>
          <label className="sc5-tim"><input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm mã hoặc tên màu" aria-label="Tìm màu" />{tim && <button type="button" onClick={() => setTim('')} aria-label="Xoá">×</button>}</label>
          <button type="button" className="sc5-nut phu" disabled={!ds.length} onClick={() => ds.forEach((m) => dat(m.ma, 'da_duyet', true))}>Duyệt {fmt(ds.length)} màu đang hiện</button>
        </div>
        <div className="modal-than pthh-tdm-than">
          {r.loi && <div className="odn-bao do">{r.loi}</div>}
          {!r.d && !r.loi && <div className="pt-dang">Đang tải từ điển màu…</div>}
          {r.d && (
            <div className="sc5-bang-o">
              <table className="sc5-bang pthh-bang">
                <colgroup><col style={{ width: '12%' }} /><col style={{ width: '22%' }} /><col /><col style={{ width: '11%' }} /><col style={{ width: '10%' }} />{!hep && <col style={{ width: '12%' }} />}{!hep && <col style={{ width: '16%' }} />}</colgroup>
                <thead><tr><th className="trai">Mã</th><th>Màu</th><th className="trai">Tên hiển thị</th><th>Đã duyệt</th><th title="Số mã hàng dùng màu này">Số mã</th><th className="pthh-an-hep" title="Số lượng bán 30 ngày toàn hệ thống">Bán 30 ngày</th><th className="pthh-an-hep">Người sửa</th></tr></thead>
                <tbody>
                  {ds.map((m0) => {
                    const m = lay(m0); const coDoi = doi.includes(m.ma);
                    return (
                      <tr key={m.ma} className={'khong-bam' + (coDoi ? ' pthh-tr-doi' : '')}>
                        <td className="trai"><b>{m.ma}</b></td>
                        <td>
                          <span className="pthh-tdm-mau">
                            <input type="color" value={mauHex(m.hex)} onChange={(e) => dat(m.ma, 'hex', e.target.value.toUpperCase())} aria-label={'Chọn màu ' + m.ma}
                              className={sangQua(m.hex) ? 'pthh-omau-vien' : ''} />
                            <input type="text" value={m.hex || ''} maxLength={7} placeholder="#RRGGBB" aria-label={'Mã màu ' + m.ma}
                              onChange={(e) => { const v = e.target.value.trim().toUpperCase(); dat(m.ma, 'hex', v ? (v.startsWith('#') ? v : '#' + v) : null); }}
                              className={m.hex && !/^#[0-9A-F]{6}$/.test(m.hex) ? 'pthh-sai' : ''} />
                          </span>
                        </td>
                        <td className="trai"><input className="pthh-tdm-ten" value={m.ten || ''} onChange={(e) => dat(m.ma, 'ten', e.target.value)} aria-label={'Tên màu ' + m.ma} /></td>
                        <td><label className="pthh-hop"><input type="checkbox" checked={!!m.da_duyet} onChange={(e) => dat(m.ma, 'da_duyet', e.target.checked)} /><span /></label></td>
                        <td className="so">{fmt(m.so_ma)}</td>
                        <td className="so pthh-an-hep">{fmt(n0(m.sl30))}</td>
                        <td className="pthh-an-hep pthh-mo">{m0.nguoi ? `${m0.nguoi} · ${ngayVN(m0.cap_nhat)}` : '—'}</td>
                      </tr>);
                  })}
                  {!ds.length && <tr className="khong-bam"><td colSpan={hep ? 5 : 7} className="pthh-mo">Không có màu phù hợp.</td></tr>}
                </tbody>
              </table>
            </div>)}
        </div>
        <div className="pthh-tdm-chan">
          <span>{doi.length ? `${fmt(doi.length)} màu đã sửa, chưa lưu` : 'Chưa có thay đổi'}</span>
          <button type="button" className="sc5-nut phu" onClick={onDong}>Đóng</button>
          <button type="button" className="btn btn-ai pthh-nut-luu" disabled={!doi.length || dang || doi.some((k) => { const h = lay(goc[k]).hex; return h && !/^#[0-9A-F]{6}$/i.test(h); })} onClick={luu}>
            {dang ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </div>
      </div>
    </div>);
}
