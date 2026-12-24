// NEW - 3.240.x: thẻ "Câu hỏi cửa hàng" — Phân tích khu vực (Điều phối / Admin) · SQL 388 · Edge pt-cau-hoi
//   Mỗi sáng 07:45 hệ thống tạo bộ 3–6 câu hỏi theo LUẬT từ số liệu hôm qua cho từng cửa hàng (AI viết lại nếu khoá còn hạn).
//   Thẻ này: chọn ngày · bảng cửa hàng (trạng thái, số câu, thời gian, mức đầy đủ) · bấm cửa hàng -> câu hỏi + trả lời + nghe ghi âm
//   + báo cáo ngày · khối "Ý quan trọng hôm nay" gộp mọi cửa hàng (theo luật: gom theo tình huống) · Admin: tạo lại bộ hôm nay.
import { useMemo, useState } from 'react';
import { DateBox, Sel } from '../../lib/ui.jsx';
import { useTaiPt, fmt, ngayVN, NHOM_CH, tenGon } from './chung.js';
import { rpc, BO_TEN, gioPhut, dongHo } from './ch/goi.js';
import ChiTiet from './ch/ChiTiet.jsx';
import './ch.css';

const THU_TU = { qua_han: 0, cho: 1, dang: 2, xong: 3, khong: 4 };
const COT = [
  ['stt', '#', 'stt'], ['ten', 'Cửa hàng', 'trai'], ['tt', 'Trạng thái', ''], ['tl', 'Trả lời', ''],
  ['phut', 'Thời gian', ''], ['gui', 'Gửi lúc', ''], ['diem', 'Đầy đủ', ''],
];
const so1 = (v) => (v == null ? '—' : fmt(v, Number(v) % 1 ? 1 : 0));

export default function CauHoi({ ctx }) {
  const { user, kv, homNay, baoToast } = ctx;
  const tenKv = ctx.tenKv || kv;
  const [ngay, setNgay] = useState(homNay);
  const [lan, setLan] = useState(0);
  const [nhom, setNhom] = useState('');
  const [tim, setTim] = useState('');
  const [sx, setSx] = useState({ k: 'tt', t: 1 });
  const [mo, setMo] = useState(null);
  const [taoDang, setTaoDang] = useState(false);
  const s = useTaiPt(true, 'fn_pt_ch_ngay', { p_token: user.token, p_ngay: ngay, p_kv: kv }, `${ngay}|${kv}|${ctx.lan}|${lan}`);
  const d = s.d;
  const tong = d?.tong || {};
  const tb7 = d?.tb7 || {};

  const ds = useMemo(() => {
    const q = tim.trim().toLowerCase();
    const a = (d?.ds || []).filter((c) => (!nhom || c.nhom === nhom) && (!q || `${c.ten} ${c.ma_ch}`.toLowerCase().includes(q)));
    const gt = (c) => {
      switch (sx.k) {
        case 'ten': return c.ten || '';
        case 'tt': return THU_TU[c.trang_thai] ?? 9;
        case 'tl': return c.so_cau ? (c.so_tl || 0) / c.so_cau : -1;
        case 'phut': return c.phut ?? -1;
        case 'gui': return c.gui_luc || '';
        case 'diem': return c.diem ?? -1;
        default: return c.ma_ch;
      }
    };
    return [...a].sort((x, y) => {
      const p = gt(x), q2 = gt(y);
      const r = typeof p === 'string' ? p.localeCompare(q2, 'vi') : p - q2;
      return (r || (x.ten || '').localeCompare(y.ten || '', 'vi')) * sx.t;
    });
  }, [d, nhom, tim, sx]);

  const tongLoc = useMemo(() => {
    const t = { n: ds.length, xong: 0, tl: 0, cau: 0, phut: [], diem: [], giay: 0 };
    ds.forEach((c) => {
      if (c.trang_thai === 'xong') { t.xong += 1; if (c.phut != null) t.phut.push(+c.phut); if (c.diem != null) t.diem.push(+c.diem); }
      t.tl += c.so_tl || 0; t.cau += c.so_cau || 0; t.giay += c.giay || 0;
    });
    const tb = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    return { ...t, phutTb: tb(t.phut), diemTb: tb(t.diem) };
  }, [ds]);

  const nhomCo = [...new Set((d?.ds || []).map((c) => c.nhom).filter(Boolean))];
  const bamCot = (k) => { if (k === 'stt') return; setSx((x) => (x.k === k ? { k, t: -x.t } : { k, t: 1 })); };

  const taoLai = async () => {
    if (!window.confirm('Tạo lại bộ câu hỏi hôm nay?\n- Cửa hàng chưa có bộ câu hỏi: được tạo mới.\n- Cửa hàng chưa mở: nhận bộ câu hỏi mới theo số liệu hiện tại.\n- Cửa hàng đang trả lời hoặc đã gửi: giữ nguyên.')) return;
    setTaoDang(true);
    try {
      const r = await rpc('fn_pt_ch_tao_lai', { p_token: user.token, p_ngay: homNay, p_kv: kv });
      baoToast(`Đã tạo mới ${r?.tao || 0} bộ, làm mới ${r?.lam_moi || 0} bộ, giữ nguyên ${r?.giu || 0} bộ (${r?.so_cau || 0} câu hỏi)`);
      setLan((x) => x + 1);
    } catch (e) { baoToast(e.message); }
    setTaoDang(false);
  };

  const y = d?.y || {};
  const chuaBat = !!d && d.bat === false && !(d.ds || []).some((c) => c.bo_id);   // NEW - SQL 399
  const coY = (y.nhom?.length || 0) + (y.ho_tro?.length || 0) + (y.ho_tro_chu?.length || 0) > 0;

  return (
    <div className="ptch ptch-ql">
      <section className="pt-the">
        <div className="pt-the-dau">
          <h2>Câu hỏi cửa hàng — {ngayVN(ngay)}</h2>
          <span>Bộ câu hỏi tạo lúc 07:45 theo số liệu bán hôm qua · cửa hàng trả lời bằng giọng nói trên điện thoại (menu Báo cáo nhanh)</span>
        </div>
        <div className="ptch-loc">
          <DateBox label="Ngày" value={ngay} max={homNay} onChange={(v) => v && setNgay(v > homNay ? homNay : v)} />
          {!chuaBat && <Sel value={nhom} onChange={setNhom}
            options={[{ value: '', label: 'Tất cả nhóm cửa hàng', sub: `${(d?.ds || []).length} cửa hàng` },
              ...nhomCo.map((k) => ({ value: k, label: NHOM_CH[k] || k, sub: `${(d?.ds || []).filter((c) => c.nhom === k).length} cửa hàng` }))]} />}
          {!chuaBat && <div className="sc5-tim"><input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm cửa hàng (tên hoặc mã)" aria-label="Tìm cửa hàng" /></div>}
          <div className="ptch-day">
            {ngay !== homNay && <button className="sc5-nut phu" onClick={() => setNgay(homNay)}>Hôm nay</button>}
            {d?.admin && d?.bat !== false && ngay === homNay && <button className="sc5-nut" onClick={taoLai} disabled={taoDang}>{taoDang ? 'Đang tạo…' : 'Tạo lại bộ câu hỏi hôm nay'}</button>}
          </div>
        </div>
      </section>

      {s.loi && <div className="pt-trong">Không tải được: {s.loi}</div>}
      {!d && !s.loi && <div className="pt-dang">Đang tải…</div>}
      {/* NEW - SQL 399: khu vực chưa bật bộ câu hỏi hằng ngày (lịch pt_ch_tao hiện chạy cho TP.HCM) */}
      {chuaBat && (
        <div className="pt-chua" role="status">
          <b>Chưa bật bộ câu hỏi hằng ngày cho khu vực {tenKv}.</b>
          <span>Bộ câu hỏi hiện được tạo mỗi sáng cho các cửa hàng TP.HCM. Khi bật cho khu vực này, {fmt((d.ds || []).length)} cửa hàng sẽ nhận câu hỏi trong menu Báo cáo nhanh và kết quả hiện tại đây.</span>
        </div>)}
      {d && !chuaBat && (
        <>
          <div className="pt-kpi">
            <div className="pt-k"><b>{fmt(tong.xong)}/{fmt(tong.co_bo)}</b><div><span>Cửa hàng đã gửi</span>
              <small>TB 7 ngày: {tb7.xong_ngay != null ? `${so1(tb7.xong_ngay)}/ngày (${so1(tb7.ty_le_gui)}%)` : 'chưa có dữ liệu'}</small></div></div>
            <div className="pt-k"><b>{fmt(tong.dang)}</b><div><span>Đang trả lời</span>
              <small>Chưa mở: {fmt(tong.cho)} · Quá hạn: {fmt(tong.qua_han)}</small></div></div>
            <div className="pt-k"><b>{tong.diem_tb != null ? `${so1(tong.diem_tb)}%` : '—'}</b><div><span>Mức đầy đủ TB</span>
              <small>TB 7 ngày: {tb7.diem_tb != null ? `${so1(tb7.diem_tb)}%` : 'chưa có dữ liệu'}</small></div></div>
            <div className="pt-k"><b>{tong.phut_tb != null ? `${so1(tong.phut_tb)} phút` : '—'}</b><div><span>Thời gian TB</span>
              <small>Nói TB {tong.giay_tb != null ? dongHo(tong.giay_tb) : '—'} · TB 7 ngày {tb7.phut_tb != null ? `${so1(tb7.phut_tb)} phút` : '—'}</small></div></div>
            <div className="pt-k"><b>{fmt(tong.so_canh)}</b><div><span>Ý cần chú ý</span>
              <small>{fmt(tong.so_tl)}/{fmt(tong.so_cau)} câu đã trả lời · TB {tong.co_bo ? fmt(tong.so_cau / tong.co_bo, 1) : '—'} câu/cửa hàng</small></div></div>
          </div>

          <div className="ptch-luoi">
            <section className="pt-the">
              <div className="pt-the-dau"><h2>Cửa hàng</h2><span>Bấm vào cửa hàng để xem câu hỏi, câu trả lời và nghe ghi âm</span></div>
              <div className="ptch-bang-khung">
                <table className="ptch-bang">
                  <colgroup><col style={{ width: 34 }} /><col /><col style={{ width: 136 }} /><col style={{ width: 108 }} /><col style={{ width: 78 }} /><col style={{ width: 70 }} /><col style={{ width: 104 }} /></colgroup>
                  <thead><tr>
                    {COT.map(([k, t, l]) => (
                      <th key={k} className={l} onClick={() => bamCot(k)} aria-sort={sx.k === k ? (sx.t > 0 ? 'ascending' : 'descending') : undefined}>
                        {t}{sx.k === k && <span className="mui">{sx.t > 0 ? '▲' : '▼'}</span>}
                      </th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {ds.map((c, k) => (
                      <tr key={c.ma_ch} className={mo === c.bo_id ? 'on' : ''} onClick={() => c.bo_id && setMo(c.bo_id)}>
                        <td className="stt">{k + 1}</td>
                        <td className="trai"><span className="ten" title={c.ten}>{tenGon(c.ten)}</span><span className="phu">{c.ma_ch} · {NHOM_CH[c.nhom] || c.nhom || ''}</span></td>
                        <td className="nw"><span className={'ptch-bo ' + c.trang_thai}>{BO_TEN[c.trang_thai] || c.trang_thai}</span>{c.so_canh > 0 && <span className="ptch-canh-so" title="Số ý cần chú ý">{c.so_canh}</span>}</td>
                        <td>{c.so_cau ? <><b>{c.so_tl || 0}/{c.so_cau}</b><span className="phu">{c.so_tep ? `${c.so_tep} ghi âm · ${dongHo(c.giay)}` : 'chưa ghi âm'}</span></> : '—'}</td>
                        <td>{c.phut != null ? `${so1(c.phut)} phút` : '—'}</td>
                        <td>{c.gui_luc ? gioPhut(c.gui_luc) : '—'}</td>
                        <td>{c.diem != null
                          ? <span className="ptch-thanh"><i><b style={{ width: `${Math.min(100, c.diem)}%` }} /></i>{Math.round(c.diem)}%</span> : '—'}</td>
                      </tr>
                    ))}
                    {!ds.length && <tr><td colSpan={7} style={{ padding: 28, color: '#8C9BAB' }}>Không có cửa hàng phù hợp.</td></tr>}
                  </tbody>
                  {ds.length > 0 && (
                    <tfoot><tr>
                      <td className="stt" />
                      <td className="trai">Tổng {fmt(tongLoc.n)} cửa hàng</td>
                      <td>Đã gửi {fmt(tongLoc.xong)}/{fmt(tongLoc.n)}</td>
                      <td>{fmt(tongLoc.tl)}/{fmt(tongLoc.cau)}</td>
                      <td>{tongLoc.phutTb != null ? `TB ${so1(Math.round(tongLoc.phutTb * 10) / 10)}` : '—'}</td>
                      <td />
                      <td>{tongLoc.diemTb != null ? `TB ${Math.round(tongLoc.diemTb)}%` : '—'}</td>
                    </tr></tfoot>
                  )}
                </table>
              </div>
            </section>

            <section className="pt-the">
              <div className="pt-the-dau"><h2>Ý quan trọng hôm nay</h2><span className="ptch-nguon">Gom theo tình huống từ mọi cửa hàng (theo luật)</span></div>
              {!coY && <div className="ptch-y-ch">Chưa có câu trả lời nào trong ngày {ngayVN(ngay)}.</div>}
              <div className="ptch-y">
                {(y.ho_tro?.length > 0 || y.ho_tro_chu?.length > 0) && (
                  <div className="ptch-y-nhom ht">
                    <div className="ptch-y-dau"><b>Việc cần hỗ trợ</b><span>{fmt(new Set([...(y.ho_tro || []).flatMap((h) => h.ch.map((c) => c.ma_ch)), ...(y.ho_tro_chu || []).map((c) => c.ma_ch)]).size)} cửa hàng đề nghị</span></div>
                    {(y.ho_tro || []).map((h) => (
                      <div key={h.t} className="ptch-y-ch">
                        <span className="ptch-y-chip"><span className="canh">{h.t} <em>{h.n}</em></span></span>{' '}
                        {h.ch.map((c, k) => <span key={c.ma_ch}>{k ? ', ' : ''}<button onClick={() => setMo(c.bo_id)}>{tenGon(c.ten)}</button></span>)}
                      </div>
                    ))}
                    {y.ho_tro_chu?.length > 0 && (
                      <ul className="ptch-y-ds">
                        {y.ho_tro_chu.map((c) => <li key={c.ma_ch} className="canh"><button onClick={() => setMo(c.bo_id)}><b>{tenGon(c.ten)}</b> — {c.t}</button></li>)}
                      </ul>
                    )}
                  </div>
                )}
                {(y.nhom || []).map((n) => (
                  <div key={n.tinh_huong} className="ptch-y-nhom">
                    <div className="ptch-y-dau"><b>{n.nhan}</b><span>{fmt(n.so_tl)}/{fmt(n.so_ch)} cửa hàng đã trả lời{n.so_canh ? ` · ${n.so_canh} ý cần chú ý` : ''}</span></div>
                    {n.chips?.length > 0 && (
                      <div className="ptch-y-chip">{n.chips.map((c) => <span key={c.t} className={c.c ? 'canh' : ''}>{c.t} <em>{c.n}</em></span>)}</div>
                    )}
                    <ul className="ptch-y-ds">
                      {(n.trich || []).map((t, k) => (
                        <li key={k} className={t.canh ? 'canh' : ''}><button onClick={() => setMo(t.bo_id)}><b>{tenGon(t.ten)}</b> — {t.t}</button></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
      {mo && <ChiTiet token={user.token} boId={mo} onDong={() => setMo(null)} />}
    </div>
  );
}
