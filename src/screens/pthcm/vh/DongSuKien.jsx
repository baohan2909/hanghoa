// NEW - Phân tích khu vực · thẻ VẬN HÀNH — danh sách DÒNG THỜI GIAN sự việc của 1 cửa hàng (gộp theo ngày, mới nhất trước)
import { useMemo, useState } from 'react';
import { fmt, trieu, ddmm, thuCua, n0 } from '../chung.js';
import { LOAI_SK, TEN_SV, MUC_DO, TT_SV, TEN_AI, MUC_AI, gioVN, ngayCua, luc, khoangGio } from './chung.js';
import { AnhNho } from './Phu.jsx';

const TRANG = 60;

function tenOdoo(e, tenKho) {
  const so = e.so || '';
  if (e.k === 'DN') return e.kc ? 'Đơn đề nghị khẩn cấp' : 'Đơn đề nghị định kỳ';
  if (e.k === 'DC') return `Điều chuyển đến từ ${tenKho(e.tu)}`;
  if (e.k === 'DI') return `Điều chuyển đi tới ${tenKho(e.den)}`;
  if (so.startsWith('HM')) return 'Chia hàng mới';
  if (so.startsWith('HS')) return 'Chia hàng sale';
  return 'Phiếu nhận hàng';
}

function MotSuKien({ e, tenKho }) {
  const L = LOAI_SK[e.k] || LOAI_SK.DN;
  const nay = Date.now();
  let tieuDe = '', moTa = '', chips = [], meta = [];
  if (e.k === 'SV') {
    tieuDe = e.t || TEN_SV[e.loai] || 'Sự vụ';
    moTa = e.c;
    chips = [TEN_SV[e.loai] || e.loai, MUC_DO[e.md], TT_SV[e.s] || e.s];
    if (e.dong) meta.push(`Đóng ${luc(e.dong)} · xử lý trong ${khoangGio((new Date(e.dong) - new Date(e.luc)) / 36e5)}`);
    else if (e.han) meta.push(new Date(e.han) < nay ? `Quá hạn ${khoangGio((nay - new Date(e.han)) / 36e5)} (hạn ${luc(e.han)})` : `Hạn xử lý ${luc(e.han)}`);
    if (n0(e.bl) > 1) meta.push(`Báo lại ${e.bl} lần`);
    if (e.nguoi) meta.push(`Người báo: ${e.nguoi}`);
    if (e.xl) meta.push(`Phụ trách: ${e.xl}`);
  } else if (e.k === 'HT') {
    tieuDe = e.t || 'Phiếu hỗ trợ';
    moTa = e.c;
    chips = [e.loai, MUC_DO[e.md], TT_SV[e.s] || e.s];
    if (e.dong) meta.push(`Phòng ban xử lý xong ${luc(e.dong)} · sau ${khoangGio((new Date(e.dong) - new Date(e.luc)) / 36e5)}`);
    else if (e.han) meta.push(new Date(e.han) < nay ? `Quá hạn tiếp nhận ${khoangGio((nay - new Date(e.han)) / 36e5)}` : `Hạn tiếp nhận ${luc(e.han)}`);
    if (e.so) meta.push(`Mã phiếu ${e.so}`);
    if (e.ph) meta.push(`Hướng xử lý: ${e.ph}`);
  } else if (e.k === 'AI') {
    tieuDe = e.t || TEN_AI[e.loai] || 'Tín hiệu AI';
    moTa = [e.c, e.dx && `Đề xuất: ${e.dx}`].filter(Boolean).join(' · ');
    chips = [TEN_AI[e.loai] || e.loai, MUC_AI[e.s] || e.s];
    if (n0(e.bl) > 1) meta.push(`Lặp lại ${e.bl} lần trong ngày`);
    if (e.dong) meta.push(`Đã xử lý ${luc(e.dong)}`);
  } else {
    tieuDe = tenOdoo(e, tenKho);
    const thieu = e.k === 'DN' && e.xk && n0(e.xuat) < n0(e.nc);
    moTa = `${e.k === 'DN' ? 'Đề nghị' : 'Chuyển'} ${fmt(e.nc)} sản phẩm · ${e.xk ? `kho xuất ${fmt(e.xuat)}` : 'kho chưa xuất'} · ${e.nk ? `cửa hàng nhận ${fmt(e.nhan)}` : e.k === 'DI' ? 'nơi nhận chưa nhận' : 'chưa nhận'}${thieu ? ` · cấp thiếu ${fmt(n0(e.nc) - n0(e.xuat))}` : ''}`;
    chips = [e.s, thieu ? 'Cấp thiếu' : null];
    if (e.xk) meta.push(`Kho xuất ${luc(e.xk)}`);
    if (e.nk) meta.push(`Nhận ${luc(e.nk)} · sau ${khoangGio((new Date(e.nk) - new Date(e.luc)) / 36e5)}`);
    if (e.k === 'DN' && e.tu) meta.push(`Từ ${tenKho(e.tu)}`);
    meta.push(e.so);
  }
  const anh = e.k === 'SV' ? [...(e.anh || []), ...(e.aph || [])] : [];
  const tep = e.k === 'HT' ? (e.tep || []).filter((t) => t?.url) : [];
  return (
    <li className="ptvh-sk" style={{ '--mau': L.mau }}>
      <time>{gioVN(e.luc)}</time>
      <div className="ptvh-sk-noi">
        <div className="ptvh-sk-dau">
          <span className="ptvh-sk-loai" style={{ background: L.nen, color: L.mau === '#CBA45A' ? '#8A6A22' : L.mau }}>{L.ten}</span>
          <b>{tieuDe}</b>
        </div>
        {moTa && <p>{moTa}</p>}
        {(chips.filter(Boolean).length > 0 || meta.length > 0) && (
          <div className="ptvh-sk-meta">
            {chips.filter(Boolean).map((c) => <span key={c} className={`pt-chip ${/Quá hạn|Khẩn|Cấp thiếu/.test(c) ? 'giam' : 'xam'}`}>{c}</span>)}
            {meta.filter(Boolean).map((m) => <small key={m} className={/^Quá hạn/.test(m) ? 'ptvh-do' : ''}>{m}</small>)}
          </div>)}
        {anh.length > 0 && <AnhNho ds={anh} toi={5} co={56} />}
        {tep.length > 0 && <div className="ptvh-tep">{tep.map((t, i) => <a key={t.url + i} href={t.url} target="_blank" rel="noreferrer">{t.ten || `Tệp ${i + 1}`}</a>)}</div>}
      </div>
    </li>
  );
}

export default function DongSuKien({ suKien, ngay, ch, chonNgay, setChonNgay, tenKho }) {
  const [loai, setLoai] = useState('');
  const [so, setSo] = useState(TRANG);
  const tat = useMemo(() => (suKien || []).filter((e) => !e.huy), [suKien]);
  const dem = useMemo(() => { const o = {}; tat.forEach((e) => { o[e.k] = (o[e.k] || 0) + 1; }); return o; }, [tat]);
  const loc = useMemo(() => tat.filter((e) => (!loai || e.k === loai) && (!chonNgay || ngayCua(e.luc) === chonNgay)), [tat, loai, chonNgay]);
  const nhom = useMemo(() => {
    const m = new Map();
    loc.slice(0, so).forEach((e) => { const d = ngayCua(e.luc); if (!m.has(d)) m.set(d, []); m.get(d).push(e); });
    return [...m.entries()];
  }, [loc, so]);
  const iNgay = Object.fromEntries((ngay || []).map((d, i) => [d, i]));
  const dtNgay = (d) => { const a = ch?.dt?.[iNgay[d]]; return a ? a.slice(0, 4).reduce((s, v) => s + n0(v), 0) : null; };

  return (
    <div className="ptvh-dsk">
      <div className="ptvh-dsk-loc" role="group" aria-label="Lọc loại sự việc">
        <button type="button" className={!loai ? 'on' : ''} onClick={() => setLoai('')}>Tất cả <b>{tat.length}</b></button>
        {Object.keys(LOAI_SK).filter((k) => dem[k]).map((k) => (
          <button key={k} type="button" className={loai === k ? 'on' : ''} onClick={() => setLoai(loai === k ? '' : k)}>
            <i style={{ background: LOAI_SK[k].mau }} />{LOAI_SK[k].ten} <b>{dem[k]}</b>
          </button>))}
        {chonNgay && <button type="button" className="on ptvh-bo-ngay" onClick={() => setChonNgay('')}>Ngày {ddmm(chonNgay)} — bỏ lọc ngày</button>}
      </div>
      {!loc.length && <div className="pt-trong">Không có sự việc nào{chonNgay ? ` trong ngày ${ddmm(chonNgay)}` : ' trong khoảng thời gian này'}.</div>}
      {nhom.map(([d, ds]) => {
        const i = iNgay[d], dt = dtNgay(d), tb = ch?.tb4?.[i];
        return (
          <div key={d} className="ptvh-dsk-ngay">
            <h4>
              <span>{thuCua(d)}, {ddmm(d)}</span>
              {dt != null && <small>Doanh thu {trieu(dt, 1)} tr{tb != null ? ` · TB 4 tuần cùng thứ ${trieu(tb, 1)} tr` : ''}{n0(ch?.het?.[i]) > 0 ? ` · ${ch.het[i]} mã bán chạy hết` : ''}</small>}
            </h4>
            <ul>{ds.map((e, j) => <MotSuKien key={(e.so || e.t || '') + e.luc + j} e={e} tenKho={tenKho} />)}</ul>
          </div>);
      })}
      {loc.length > so && <button type="button" className="sc5-nut phu ptvh-them" onClick={() => setSo(so + TRANG)}>Xem thêm {Math.min(TRANG, loc.length - so)} sự việc (còn {loc.length - so})</button>}
    </div>
  );
}
