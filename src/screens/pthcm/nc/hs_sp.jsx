// NEW - 3.243.0: hàng hóa trong hồ sơ cửa hàng: lưới MỌI sản phẩm bán trong ngày (có hình), mã đang hết hàng, ngăn chi tiết sản phẩm
import { useEffect, useMemo, useRef, useState } from 'react';
import { ddmm, fmt, n0, ngayVN, useLui, useTaiPt } from '../chung.js';
import { Dang, Loi, Nhom } from './bo.jsx';
import { AnhSp, NGAY_THAT, tenDoi, tenGon, tenLoai, tenSp, tr } from './hs_chung.jsx';

const LOC = [['', 'Tất cả'], ['C', 'Hàng chính'], ['S', 'Hàng sale'], ['BH', 'Mũ bảo hiểm'], ['NV', 'Nón vải']];

export function LuoiSp({ d, mo }) {
  const coDoi = (d.sp_doi || []).length > 0;
  const [nguon, setNguon] = useState((d.sp || []).length || !coDoi ? 'Q' : 'D');
  const [loc, setLoc] = useState('');
  const [sap, setSap] = useState('dt');
  const [het, setHet] = useState(false);
  useEffect(() => { setNguon((d.sp || []).length || !coDoi ? 'Q' : 'D'); setLoc(''); setHet(false); }, [d]);   // eslint-disable-line react-hooks/exhaustive-deps
  const goc = (nguon === 'Q' ? d.sp : d.sp_doi) || [];
  const co = LOC.filter(([k]) => !k || goc.some((s) => s.cs === k || s.ng === k));
  const ds = useMemo(() => goc.filter((s) => !loc || s.cs === loc || s.ng === loc).sort((a, b) => n0(b[sap]) - n0(a[sap]) || n0(b.dt) - n0(a.dt)), [goc, loc, sap]);
  const tong = ds.reduce((s, x) => ({ sl: s.sl + n0(x.sl), dt: s.dt + n0(x.dt) }), { sl: 0, dt: 0 });
  const TOI = typeof window !== 'undefined' && window.innerWidth <= 760 ? 6 : 24, hien = het || ds.length <= TOI + 4 ? ds : ds.slice(0, TOI);
  if (!goc.length && !coDoi) return <p className="nchs-khong">Không có sản phẩm nào bán ra {d.tam_tinh ? 'tính đến lúc này' : 'trong ngày'}.</p>;
  return (
    <div className="nchs-luoi-khoi">
      <div className="nchs-luoi-loc">
        {coDoi && <Nhom nhan="Nguồn bán" v={nguon} chon={(k) => { setNguon(k); setLoc(''); setHet(false); }} ds={[['Q', `Cửa hàng (${(d.sp || []).length})`], ['D', `${tenDoi(d.tong.doi)} (${d.sp_doi.length})`]]} />}
        {co.length > 2 && <Nhom nhan="Loại hàng" v={loc} chon={setLoc} ds={co} />}
        <Nhom nhan="Sắp xếp" v={sap} chon={setSap} ds={[['dt', 'Theo doanh thu'], ['sl', 'Theo số lượng']]} />
      </div>
      {!goc.length ? <p className="nchs-khong">Cửa hàng không bán được sản phẩm nào.</p> : (
        <div className="nchs-luoi">
          {hien.map((s, i) => (
            <button key={s.g + s.cs} type="button" className="nchs-the" onClick={() => mo(s.g)}>
              <span className="nchs-the-anh"><AnhSp s={s} />
                {s.cs === 'S' && <em className="sale">Sale</em>}
                {nguon === 'Q' && s.ton != null && d.co_ton && n0(s.ton) <= 2 && <em className={'ton' + (n0(s.ton) <= 0 ? ' het' : '')}>{n0(s.ton) <= 0 ? 'Hết hàng' : `Còn ${fmt(s.ton)}`}</em>}
              </span>
              <b>{tenSp(s)}</b>
              <small>{tenLoai(s.nganh2, s.ng)}</small>
              <span className="nchs-the-so"><strong>{n0(s.sl) > 0 ? <>{fmt(s.sl)}<i> sản phẩm</i></> : <i>{n0(s.sl) < 0 ? `Khách trả ${fmt(-s.sl)}` : 'Đổi hàng'}</i>}</strong><strong>{n0(s.dt) === 0 && n0(s.sl) > 0 ? <i>không thu tiền</i> : tr(s.dt)}</strong></span>
              <small className="sz">{(s.sizes || []).some((z) => z.s) ? (s.sizes || []).map((z) => `${z.s || 'không size'}${n0(z.sl) > 1 ? ' ×' + fmt(z.sl) : ''}`).join(' · ') : ' '}</small>
              {i < 3 && sap === 'sl' && <span className="hang">{i + 1}</span>}
            </button>))}
        </div>)}
      {goc.length > 0 && (
        <div className="nchs-luoi-tong">
          <span>Tổng {loc ? co.find(([k]) => k === loc)?.[1].toLowerCase() : nguon === 'Q' ? 'cửa hàng' : tenDoi(d.tong.doi)}</span>
          <b>{fmt(ds.length)} mã</b><b>{fmt(tong.sl)} sản phẩm</b><b>{fmt(Math.round(tong.dt))} đ</b>
          {hien.length < ds.length && <button type="button" className="sc5-nut" onClick={() => setHet(true)}>Xem đủ {ds.length} mã</button>}
        </div>)}
    </div>);
}

export function HetHang({ d, mo }) {
  const [het, setHet] = useState(false);
  const ds = d.het_hang || [], hien = het ? ds : ds.slice(0, 8);
  if (!d.co_ton) return <p className="nchs-khong">Chưa có số tồn của cửa hàng này.</p>;
  if (!ds.length) return <p className="nchs-khong tot">Mọi mã bán được trong 28 ngày qua đều còn hàng.</p>;
  return (
    <>
      <div className="nchs-het">
        {hien.map((s) => { const roi = !d.hom_nay && n0(s.ton) > 0; return (
          <button key={s.bc} type="button" onClick={() => mo(s.g)} title="Xem cửa hàng gần còn hàng">
            <AnhSp s={s} />
            <span><b>{s.g}{s.s ? <i> size {s.s}</i> : null}</b>
              <small>Bán {fmt(s.sl28)} trong 28 ngày, hết {fmt(s.so_ngay_het)} ngày</small>
              <small className={roi ? 'ok' : n0(s.ve) > 0 ? 've' : 'con'}>{roi ? `Nay đã có lại ${fmt(s.ton)}` : n0(s.ve) > 0 ? `Đang về ${fmt(s.ve)}` : 'Chưa có hàng về'}</small></span>
          </button>); })}
      </div>
      {ds.length > hien.length && <button type="button" className="sc5-nut nchs-them" onClick={() => setHet(true)}>Xem đủ {ds.length} mã</button>}
    </>);
}

// Ngăn chi tiết: mở bên phải (máy tính) hoặc từ dưới lên (điện thoại)
export function NganSp({ d, g, token, dong, moCh }) {
  const s = useTaiPt(true, 'fn_nc_hs_sp', { p_token: token, p_ma: d.ma, p_ngay: d.ngay, p_g: g }, d.ma + d.ngay + g);
  const ref = useRef(null);
  useLui(dong);
  useEffect(() => { ref.current?.focus(); }, [g]);
  const cu = [...(d.sp || []), ...(d.sp_doi || []), ...(d.het_hang || [])].find((x) => x.g === g) || { g };
  const ban = [...(d.sp || [])].filter((x) => x.g === g), v = s.d?.g === g ? s.d : null;
  const sp = { ...cu, hinh: cu.hinh || v?.hinh, ng: cu.ng || v?.ng };
  const maxN = Math.max(1, ...(v?.ngay28 || []).map((x) => n0(x.sl)));
  const thieu = new Set((v?.sizes || []).filter((z) => n0(z.ton) <= 0).map((z) => z.s));
  const giaBan = ban[0]?.gia ?? cu.gia;
  return (
    <div className="nchs-ngan-nen" onClick={(e) => { if (e.target === e.currentTarget) dong(); }}>
      <aside className="nchs-ngan" role="dialog" aria-label={'Sản phẩm ' + g} tabIndex={-1} ref={ref}>
        <button type="button" className="nchs-dong" aria-label="Đóng chi tiết" onClick={dong}><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
        <AnhSp s={sp} lop="lon" />
        <h3>{tenSp(sp)}</h3>
        <p className="nchs-ngan-phu">{[tenLoai(v?.nganh2 || cu.nganh2, sp.ng), g].join(' · ')}</p>
        <dl className="nchs-ngan-so">
          <div><dt>Giá niêm yết</dt><dd>{v || cu.gia_ny ? fmt(v?.gia_ny ?? cu.gia_ny) + ' đ' : '—'}</dd></div>
          <div><dt>{d.ngay < NGAY_THAT ? 'Giá bán ước tính' : 'Giá bán trong ngày'}</dt><dd>{giaBan ? fmt(giaBan) + ' đ' : '—'}</dd></div>
          <div><dt>Bán trong ngày</dt><dd>{fmt(ban.reduce((t, x) => t + n0(x.sl), 0))}</dd></div>
        </dl>
        {s.loi && <Loi chu={s.loi} />}
        {!v && !s.loi && <Dang />}
        {v && <>
          <section>
            <h4>Tồn và số bán theo size</h4>
            <table className="nchs-bang nho"><thead><tr><th className="trai">Size</th><th>Tồn nay</th><th>Bán 14 ngày</th><th>Bán 28 ngày</th><th>Số ngày hết</th></tr></thead>
              <tbody>{(v.sizes || []).map((z) => <tr key={z.bc}><td className="trai"><b>{z.s || 'Không size'}</b></td><td className={n0(z.ton) <= 0 ? 'het' : ''}>{n0(z.ton) <= 0 ? 'Hết' : fmt(z.ton)}</td><td>{fmt(z.sl14)}</td><td>{fmt(z.sl28)}</td><td>{fmt(z.het)}</td></tr>)}
                <tr className="tong"><td className="trai">Tổng</td><td>{fmt((v.sizes || []).reduce((t, z) => t + n0(z.ton), 0))}</td><td>{fmt((v.sizes || []).reduce((t, z) => t + n0(z.sl14), 0))}</td><td>{fmt((v.sizes || []).reduce((t, z) => t + n0(z.sl28), 0))}</td><td /></tr></tbody></table>
          </section>
          <section>
            <h4>Cửa hàng bán 28 ngày qua</h4>
            <div className="nchs-cot28" role="img" aria-label="Số bán từng ngày trong 28 ngày">
              {(v.ngay28 || []).map((x) => <i key={x.ngay} title={`${ngayVN(x.ngay)}: ${fmt(x.sl)}`} className={x.ngay === d.ngay ? 'nay' : ''} style={{ height: n0(x.sl) > 0 ? 6 + (n0(x.sl) / maxN) * 38 : 2 }} />)}
            </div>
            <div className="nchs-cot28-truc"><span>{ddmm(v.ngay28?.[0]?.ngay)}</span><span>{ddmm(d.ngay)}</span></div>
          </section>
          <section>
            <h4>Cửa hàng gần còn hàng</h4>
            <p className="nchs-ngan-phu">{n0(v.kv?.so_con) ? `${fmt(v.kv.so_con)} cửa hàng khác trong khu vực còn mã này; cả khu vực bán ${fmt(v.kv.sl14)} trong 14 ngày.` : 'Không cửa hàng nào khác trong khu vực còn mã này.'}</p>
            <ul className="nchs-gan">{(v.gan || []).map((c) => (
              <li key={c.ma}><button type="button" onClick={() => moCh(c.ma)}>{tenGon(c.ten)}</button><span>{c.km != null ? fmt(c.km, 1) + ' km' : ''}</span>
                <span className="sz">{(c.sz || []).map(([z, n]) => <em key={z} className={thieu.has(z || null) || thieu.has(z) ? 'can' : ''}>{z || 'Tồn'} <b>{fmt(n)}</b></em>)}</span></li>))}</ul>
            {thieu.size > 0 && (v.gan || []).length > 0 && <p className="nchs-ngan-phu">Ô xanh là size cửa hàng đang hết.</p>}
          </section>
        </>}
      </aside>
    </div>);
}
