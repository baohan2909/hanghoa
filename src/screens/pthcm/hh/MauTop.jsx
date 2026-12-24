// NEW - Hàng hóa và thị hiếu · cấp "Mẫu (gộp size)" và "Chi tiết (đủ size)"
import { useMemo, useState } from 'react';
import { fmt, n0, tyLe, tienNgan, ddmm, congNgay } from '../chung.js';
import { Lech, moiNgay, pt, giaK, OMau, Th, sapXep, Anh, tenGon, useHep } from './chungHh.jsx';

const XU = { len: ['Đang lên', 'pthh-xu-len'], chung: ['Đi ngang', 'pthh-xu-chung'], xuong: ['Đang giảm', 'pthh-xu-xuong'] };

// ---------- mẫu đang lên theo tuần ----------
export function DangLen({ d, onMo, xem }) {
  const ds = d.dang_len || [];
  if (!ds.length) return null;
  return (
    <section className="pt-the">
      <div className="pt-the-dau"><h2>Mẫu đang lên theo tuần</h2>
        <span>7 ngày {ddmm(d.w1)}–{ddmm(d.den)} so với 7 ngày {ddmm(d.w0)}–{d.w1 ? ddmm(congNgay(d.w1, -1)) : ''} · tăng từ 30% và 3 cái trở lên</span></div>
      <div className="pthh-len">
        {ds.map((x) => (
          <button type="button" key={x.ma_gop} className="pthh-len-the" onClick={() => onMo(x.ma_gop)}>
            <Anh src={x.hinh} ten={x.ten} cls="nho" xem={xem} />
            <span className="pthh-len-chu"><b>{x.ma_gop}</b><small>{tenGon(x.ten, x.ma_gop) || x.nganh2 || ''} · {fmt(x.so_ch)} cửa hàng</small>
              <span className="pthh-len-so">{fmt(x.w0)} → <strong>{fmt(x.w1)}</strong> cái/tuần <span className="pt-chip tang">+{fmt(n0(x.w1) - n0(x.w0))}</span></span>
              <small>TB {fmt(n0(x.w1) / 7, 1)} cái/ngày tuần này</small></span>
          </button>))}
      </div>
    </section>);
}

// ---------- top mẫu: lưới thẻ hình lớn ----------
export function LuoiTop({ d, onMo, xem }) {
  const n = d.so_ngay, T = d.tong;
  const [sx, setSx] = useState('sl');
  const [tim, setTim] = useState('');
  const [du, setDu] = useState(false);
  const ds = useMemo(() => {
    const q = tim.trim().toLowerCase();
    const a = (d.mau_top || []).filter((x) => !q || (x.ma_gop + ' ' + (x.ten || '')).toLowerCase().includes(q));
    if (sx === 'tang') return [...a].sort((p, q2) => (n0(q2.w1) - n0(q2.w0)) - (n0(p.w1) - n0(p.w0)));
    if (sx === 'dt') return [...a].sort((p, q2) => n0(q2.dt) - n0(p.dt));
    return a;
  }, [d, sx, tim]);
  return (
    <section className="pt-the">
      <div className="pt-the-dau">
        <h2>Top {fmt((d.mau_top || []).length)} mẫu bán chạy</h2>
        <div className="pthh-cong">
          <div className="sc5-seg" role="group" aria-label="Xếp theo">
            {[['sl', 'Số lượng'], ['tang', 'Tăng theo tuần'], ['dt', 'Doanh thu']].map(([k, t]) => <button key={k} type="button" className={sx === k ? 'on' : ''} onClick={() => setSx(k)}>{t}</button>)}
          </div>
          <label className="sc5-tim"><input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm mã hoặc tên mẫu" aria-label="Tìm mẫu" />{tim && <button type="button" onClick={() => setTim('')} aria-label="Xoá">×</button>}</label>
        </div>
      </div>
      <div className="pthh-luoi">
        {(du || tim ? ds : ds.slice(0, 18)).map((x) => {
          const xu = XU[x.xu] || XU.chung;
          const hang = (d.mau_top || []).indexOf(x) + 1;
          return (
            <button type="button" key={x.ma_gop} className="pthh-the" onClick={() => onMo(x.ma_gop)}>
              <span className="pthh-the-hinh">
                <Anh src={x.hinh} ten={x.ten} cls="lon" xem={xem} />
                <em className="pthh-hang">{hang}</em>
                <em className={'pthh-xu ' + xu[1]}>{xu[0]}</em>
              </span>
              <span className="pthh-the-chu">
                <b title={x.ten}>{x.ma_gop}</b>
                <small>{tenGon(x.ten, x.ma_gop) || x.nganh3 || ''}</small>
                <span className="pthh-the-dong"><OMau hex={x.hex} />{x.mau_ten || x.mau || '—'} · {(x.nganh2 || '').replace(/^MBH /, '')} · {giaK(x.gia)}</span>
                <span className="pthh-the-so"><strong>{moiNgay(x.sl, n)}</strong><i>cái / ngày</i><Lech a={x.sl} b={x.sl0} chip /></span>
                <span className="pthh-the-phu">{fmt(x.sl)} cái · {pt(x.sl, T.sl)} · {fmt(x.so_ch)} cửa hàng</span>
                <span className="pthh-the-phu">Tuần: {fmt(x.w0)} → {fmt(x.w1)} · DT {tienNgan(n0(x.dt) / n)}/ngày</span>
              </span>
            </button>);
        })}
        {!ds.length && <div className="pt-trong">Không có mẫu phù hợp.</div>}
      </div>
      {!tim && ds.length > 18 && <div className="sc5-them"><button type="button" className="sc5-nut phu" onClick={() => setDu((v) => !v)}>{du ? 'Thu gọn' : `Xem đủ ${ds.length} mẫu`}</button></div>}
    </section>);
}

// ---------- bảng toàn bộ mẫu (gộp size) / toàn bộ mã (đủ size) — cộng khớp tổng ----------
export function BangDu({ m, d, cap, onMo, xem }) {
  const hep = useHep();
  const n = d.so_ngay, T = d.tong;
  const [sx, setSx] = useState({ k: 'sl', tang: false });
  const [tim, setTim] = useState('');
  const ds = useMemo(() => {
    if (!m?.ds) return [];
    const gop = m.gop || {};
    let a;
    if (cap === 'mau') {
      const g = {};
      m.ds.forEach(([bc, , ma_gop, , sl, dt, sl_s, sl0]) => {
        const k = ma_gop || bc;
        const x = g[k] || (g[k] = { k, ma: k, sl: 0, dt: 0, sl_s: 0, sl0: 0, so_ch: 0, so_size: 0 });
        x.sl += n0(sl); x.dt += n0(dt); x.sl_s += n0(sl_s); x.sl0 += n0(sl0); x.so_size += 1;
      });
      a = Object.values(g);
    } else {
      a = m.ds.map(([bc, ma_tc, ma_gop, size, sl, dt, sl_s, sl0, so_ch, gia]) => ({ k: bc, ma: ma_tc || bc, gop: ma_gop || bc, size, sl: n0(sl), dt: n0(dt), sl_s: n0(sl_s), sl0: n0(sl0), so_ch: n0(so_ch), gia }));
    }
    a.forEach((x) => { const g = gop[x.gop || x.k] || []; x.ten = g[0]; x.hinh = g[1]; x.n2 = g[2]; x.mau = g[4]; if (cap === 'mau') x.so_ch = n0(g[5]); x.lech = tyLe(x.sl, x.sl0); x.gtb = x.sl > 0 ? x.dt / x.sl : null; });
    const q = tim.trim().toLowerCase();
    return sapXep(a.filter((x) => !q || (x.ma + ' ' + (x.ten || '')).toLowerCase().includes(q)), sx, { ma: (x) => x.ma });
  }, [m, cap, sx, tim]);
  if (!m) return <div className="pt-dang">Đang tải toàn bộ {cap === 'mau' ? 'mẫu' : 'mã'}…</div>;
  const tSl = ds.reduce((s, x) => s + x.sl, 0), tDt = ds.reduce((s, x) => s + x.dt, 0), tS = ds.reduce((s, x) => s + x.sl_s, 0), t0 = ds.reduce((s, x) => s + x.sl0, 0);
  const khop = Math.round(tSl) === Math.round(n0(T.sl));
  return (
    <section className="pt-the">
      <div className="pt-the-dau">
        <h2>{cap === 'mau' ? 'Toàn bộ mẫu đã bán (gộp size)' : 'Toàn bộ mã đã bán (đủ size)'}</h2>
        <div className="pthh-cong">
          <span className="pthh-dem"><b>{fmt(ds.length)}</b> {cap === 'mau' ? 'mẫu' : 'mã'}{!tim && (khop ? ' · khớp tổng' : ' · lệch tổng')}</span>
          <label className="sc5-tim"><input value={tim} onChange={(e) => setTim(e.target.value)} placeholder={cap === 'mau' ? 'Tìm mẫu' : 'Tìm mã'} aria-label="Tìm" />{tim && <button type="button" onClick={() => setTim('')} aria-label="Xoá">×</button>}</label>
        </div>
      </div>
      <div className="sc5-bang-o keo pthh-cuon">
        <table className="sc5-bang pthh-bang">
          <colgroup>
            <col style={{ width: 40 }} /><col style={{ width: 52 }} /><col />
            {cap === 'ma' && <col style={{ width: 60 }} />}
            <col style={{ width: '9%' }} /><col style={{ width: '8%' }} /><col style={{ width: '8%' }} /><col style={{ width: '9%' }} />
            {!hep && <col style={{ width: '8%' }} />}{!hep && <col style={{ width: '8%' }} />}{!hep && <col style={{ width: '10%' }} />}<col style={{ width: '10%' }} />
          </colgroup>
          <thead><tr>
            <th>#</th><th>Hình</th>
            <Th k="ma" sx={sx} onSx={setSx} trai>{cap === 'mau' ? 'Mẫu' : 'Mã'}</Th>
            {cap === 'ma' && <th>Size</th>}
            <Th k="sl" sx={sx} onSx={setSx}>Số lượng</Th>
            <th>TB / ngày</th>
            <th>Tỷ trọng</th>
            <Th k="lech" sx={sx} onSx={setSx}>So kỳ trước</Th>
            <th className="pthh-an-hep" title="Tỷ lệ số lượng hàng sale">Hàng sale</th>
            <Th k="so_ch" sx={sx} onSx={setSx} cls="pthh-an-hep" title="Số cửa hàng có bán">Cửa hàng</Th>
            <Th k="dt" sx={sx} onSx={setSx} cls="pthh-an-hep pthh-phai">DT / ngày</Th>
            <Th k="gtb" sx={sx} onSx={setSx} cls="pthh-phai">Giá bán TB</Th>
          </tr></thead>
          <tbody>
            <tr className="tong">
              <td /><td /><td className="trai"><b>Tổng{tim ? ' (đang lọc)' : ''}</b></td>{cap === 'ma' && <td />}
              <td className="so"><b>{fmt(tSl)}</b></td><td className="so">{moiNgay(tSl, n)}</td><td className="so">{pt(tSl, T.sl)}</td>
              <td><Lech a={tSl} b={tim ? t0 : T.sl0} /></td><td className="so pthh-an-hep">{pt(tS, tSl, 0)}</td><td className="pthh-an-hep" />
              <td className="so pthh-phai pthh-an-hep">{tienNgan(tDt / n)}</td><td className="so pthh-phai">{tSl > 0 ? tienNgan(tDt / tSl) : '—'}</td>
            </tr>
            {ds.map((x, i) => (
              <tr key={x.k} onClick={() => onMo(cap === 'mau' ? x.k : x.gop)}>
                <td className="hang">{i + 1}</td>
                <td className="pthh-o-anh"><Anh src={x.hinh} ten={x.ten} cls="mini" xem={xem} /></td>
                <td className="trai ten"><b>{x.ma}</b><small>{[tenGon(x.ten, x.gop || x.k), x.n2].filter(Boolean).join(' · ')}</small></td>
                {cap === 'ma' && <td className="so">{x.size || '—'}</td>}
                <td className="so"><b>{fmt(x.sl)}</b></td><td className="so">{moiNgay(x.sl, n)}</td><td className="so">{pt(x.sl, T.sl)}</td>
                <td><Lech a={x.sl} b={x.sl0} /></td><td className="so pthh-an-hep">{pt(x.sl_s, x.sl, 0)}</td>
                <td className="so pthh-an-hep">{fmt(x.so_ch)}</td>
                <td className="so pthh-phai pthh-an-hep">{tienNgan(x.dt / n)}</td><td className="so pthh-phai">{x.gtb != null ? tienNgan(x.gtb) : '—'}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
      <p className="pthh-ghi">Dòng Tổng cộng đủ mọi {cap === 'mau' ? 'mẫu' : 'mã'} trong bảng, khớp với thẻ số phía trên. Bấm một dòng để mở chi tiết mẫu.</p>
    </section>);
}
