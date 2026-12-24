// NEW - Phân tích khu vực · thẻ "Hàng hóa và thị hiếu" (SQL 385: fn_pt_hh, fn_pt_hh_ma, fn_pt_hh_ct, fn_pt_hh_pb, fn_pt_hh_mau_ds/_luu)
//   Hiểu thị hiếu khách qua hàng bán ra · so sánh cửa hàng · đối chiếu phân bổ với sức bán.
//   3 cấp xem: Dòng sản phẩm · Mẫu (gộp size) · Chi tiết (đủ size); khối Phân bổ so với sức bán luôn ở cuối.
//   Túi / bao bì đi kèm KHÔNG tính ở bất kỳ đâu (máy chủ bỏ theo pt_sp.bao_bi); phụ kiện chỉ thống kê riêng.
import { useCallback, useEffect, useState } from 'react';
import { useTaiPt, fmt, n0, tienNgan, ddmm } from './chung.js';
import { NG_TEN, Lech, moiNgay, pt, useXemAnh } from './hh/chungHh.jsx';
import DongSP from './hh/DongSP.jsx';
import MaTran from './hh/MaTran.jsx';
import { DangLen, LuoiTop, BangDu } from './hh/MauTop.jsx';
import NganKeo from './hh/NganKeo.jsx';
import PhanBo from './hh/PhanBo.jsx';
import TuDienMau from './hh/TuDienMau.jsx';
import './hh.css';

const LS = 'ns_pthh';
const CAP = [['dong', 'Dòng sản phẩm'], ['mau', 'Mẫu (gộp size)'], ['ct', 'Chi tiết (đủ size)']];

function The({ so, nhan, dong1, dong2 }) {
  return <div className="pt-k"><b>{so}</b><div><span>{nhan}</span>{dong1 != null && <small>{dong1}</small>}{dong2 != null && <small>{dong2}</small>}</div></div>;
}

export default function HangHoa({ ctx }) {
  const luu = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } })();
  const [ng, setNg] = useState(luu.ng === 'NV' ? 'NV' : 'BH');
  const [cap, setCap] = useState(CAP.some(([k]) => k === luu.cap) ? luu.cap : 'dong');
  const [mo, setMo] = useState(null);
  const [tdm, setTdm] = useState(false);
  const [lanMau, setLanMau] = useState(0);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ ng, cap })); } catch { /* */ } }, [ng, cap]);
  const xem = useXemAnh();
  const dongKeo = useCallback(() => setMo(null), []);
  const dongTdm = useCallback(() => setTdm(false), []);

  const coCh = ctx.dsMa.length > 0;
  const args = { p_token: ctx.user.token, p_kv: ctx.kv, p_tu: ctx.tu, p_den: ctx.den, p_ch: ctx.dsMa, p_ng: ng };
  const khoa = [ng, ctx.kv, ctx.tu, ctx.den, ctx.dsMa.join(','), ctx.lan, lanMau].join('|');
  const r = useTaiPt(coCh, 'fn_pt_hh', args, khoa);
  const rm = useTaiPt(coCh && cap !== 'dong', 'fn_pt_hh_ma', args, khoa);
  const d = r.d && !r.d.loi && r.d.ng === ng ? r.d : null;
  const m = rm.d && !rm.d.loi && !rm.dang ? rm.d : null;
  const T = d?.tong || {};
  const n = d?.so_ngay || 1;
  const N = d?.nganh || {};
  const tongBhNv = n0(N.BH?.sl) + n0(N.NV?.sl);
  const soCho = (d?.mau || []).filter((x) => !x.da_duyet).length;
  const slC = n0(T.sl) - n0(T.sl_s), slC0 = n0(T.sl0) - n0(T.sl_s0);

  return (
    <div className="pthh">
      <div className="pthh-dau">
        <div className="sc5-ky" role="group" aria-label="Ngành hàng">
          {['BH', 'NV'].map((k) => <button key={k} type="button" className={ng === k ? 'on' : ''} onClick={() => setNg(k)}>{NG_TEN[k]}</button>)}
        </div>
        <div className="sc5-ky" role="group" aria-label="Cấp xem">
          {CAP.map(([k, t]) => <button key={k} type="button" className={cap === k ? 'on' : ''} onClick={() => setCap(k)}>{t}</button>)}
        </div>
        <span className="pthh-dau-phai">
          {(r.dang || (cap !== 'dong' && rm.dang)) && d && <span className="pthh-cap-nhat">Đang cập nhật…</span>}
          {ctx.ql && <button type="button" className="sc5-nut phu" onClick={() => setTdm(true)}>Từ điển màu{soCho ? <em className="pthh-dem-cho" title="Màu chờ duyệt tên">{soCho}</em> : null}</button>}   {/* NEW - SQL 399: sửa từ điển màu: Điều phối / Quản trị */}
        </span>
      </div>

      {!coCh && <div className="pt-trong">Không có cửa hàng trong bộ lọc.</div>}
      {r.loi && <div className="odn-bao do">Không tải được số liệu hàng hóa: {r.loi}</div>}
      {r.d?.loi && <div className="odn-bao vang">{r.d.loi}</div>}
      {coCh && !d && !r.loi && <div className="pt-dang">Đang phân tích hàng bán ra…</div>}

      {d && (
        <div className={'pthh-than' + (r.dang ? ' sc5-mo-dan' : '')}>
          <div className="pt-kpi pthh-kpi">
            <The so={moiNgay(T.sl, n)} nhan={`${NG_TEN[ng]} bán TB / ngày`} dong1={`Tổng ${fmt(T.sl)} cái / ${fmt(n)} ngày`} dong2={<><Lech a={T.sl} b={T.sl0} /> so kỳ trước</>} />
            <The so={moiNgay(slC, n)} nhan="Hàng chính TB / ngày" dong1={`${fmt(slC)} cái · ${pt(slC, T.sl, 0)} số lượng`} dong2={<><Lech a={slC} b={slC0} /> so kỳ trước</>} />
            <The so={moiNgay(T.sl_s, n)} nhan="Hàng sale TB / ngày" dong1={`${fmt(T.sl_s)} cái · ${pt(T.sl_s, T.sl, 0)} số lượng`} dong2={<><Lech a={T.sl_s} b={T.sl_s0} /> so kỳ trước</>} />
            <The so={tienNgan(n0(T.dt) / n)} nhan="Doanh thu TB / ngày" dong1={`Chính ${tienNgan((n0(T.dt) - n0(T.dt_s)) / n)} · sale ${tienNgan(n0(T.dt_s) / n)}`} dong2={<><Lech a={T.dt} b={T.dt0} /> so kỳ trước</>} />
            <The so={n0(T.sl) > 0 ? tienNgan(n0(T.dt) / n0(T.sl)) : '—'} nhan="Giá bán TB / sản phẩm" dong1={T.gny && n0(T.sl) > 0 ? `Niêm yết TB ${tienNgan(T.gny)} · thấp hơn ${fmt((1 - n0(T.dt) / n0(T.sl) / n0(T.gny)) * 100, 0)}%` : null}
              dong2={`Kỳ trước ${n0(T.sl0) > 0 ? tienNgan(n0(T.dt0) / n0(T.sl0)) : '—'}`} />
            <The so={fmt(T.so_ma)} nhan="Mẫu có bán" dong1={`Kỳ trước ${fmt(T.so_ma0)} mẫu`} dong2={`${fmt(T.so_ch)} / ${fmt(d.so_ch_loc)} cửa hàng có bán`} />
          </div>
          <p className="pthh-ghi">
            Cơ cấu số lượng: Mũ bảo hiểm {pt(N.BH?.sl, tongBhNv, 0)} ({moiNgay(N.BH?.sl, n)} / ngày) · Nón vải {pt(N.NV?.sl, tongBhNv, 0)} ({moiNgay(N.NV?.sl, n)} / ngày)
            {N.PK ? <> · Phụ kiện tính riêng: {fmt(N.PK.sl)} cái, doanh thu {tienNgan(n0(N.PK.dt) / n)} / ngày</> : null}
            {' '}· Kỳ trước {ddmm(d.tu0)} – {ddmm(d.den0)} · không tính túi, bao bì.
          </p>

          {!n0(T.sl) && <div className="pt-trong">Không có số bán {NG_TEN[ng].toLowerCase()} trong khoảng ngày đang chọn.</div>}

          {n0(T.sl) !== 0 && cap === 'dong' && (
            <>
              <DongSP d={d} onMo={setMo} xem={xem} onTuDien={ctx.ql ? () => setTdm(true) : null} />
              <MaTran d={d} ctx={ctx} />
            </>)}
          {n0(T.sl) !== 0 && cap === 'mau' && (
            <>
              <DangLen d={d} onMo={setMo} xem={xem} />
              <LuoiTop d={d} onMo={setMo} xem={xem} />
              {rm.loi ? <div className="odn-bao do">{rm.loi}</div> : <BangDu m={m} d={d} cap="mau" onMo={setMo} xem={xem} />}
            </>)}
          {n0(T.sl) !== 0 && cap === 'ct' && (rm.loi ? <div className="odn-bao do">{rm.loi}</div> : <BangDu m={m} d={d} cap="ma" onMo={setMo} xem={xem} />)}
        </div>)}

      {coCh && <PhanBo ctx={ctx} ng={ng} onMo={setMo} xem={xem} />}

      {mo && <NganKeo ctx={ctx} ma={mo} onDong={dongKeo} xem={xem} />}
      {tdm && <TuDienMau ctx={ctx} onDong={dongTdm} onDaLuu={() => { setTdm(false); setLanMau((x) => x + 1); }} />}
      {xem.phan}
    </div>);
}
