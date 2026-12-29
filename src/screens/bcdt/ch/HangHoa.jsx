// NEW - 3.242.x: PHẦN 2 · THẺ HÀNG HÓA (chế độ Toàn bộ cửa hàng) — fn_bc_ch_hh2 (SQL 395, 461)
//   3.258.0: nón vải gom theo mẫu (bỏ màu, bỏ size; bấm dòng để xem từng màu) · bộ lọc LocHang ở đầu thẻ áp cho mọi ô số và mọi bảng của thẻ.
//   Bán = bán tại cửa hàng (SQL 442: không gồm đội sale, TikTok; Mũ bảo hiểm + Nón vải; túi / bao bì và phụ kiện không tính). Tồn = tồn hiện tại tại cửa hàng.
//   Top mẫu (80 mẫu + dòng Còn lại, cộng khớp tổng) · màu · size · mẫu bán chạy đang hết · tồn đứng · phân bổ so với sức bán.
import { Fragment, useMemo, useState } from 'react';
import { n0, fmt, ngayVN, ddmm, MAU, KV_MAU, KV_TEN } from '../chung.js';
import { useSx, DauSx } from '../../pthcm/bd/Bang.jsx';
import { AnhSp } from '../../../lib/bao-cao/thanhPhan.jsx';
import { TEN, ngh, moiNgay, tenSo } from '../ten.js';
import { chia, pt, ptChu, lech, lop, lechChu, sapXep } from './tienIch.js';
import LocHang, { coLoc } from '../LocHang.jsx';
import TyTrong, { BonDong, nhomN3, nhomGia, nhomSize } from '../TyTrong.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';   // 3.266.0: nút Cột · In · Xuất của mọi bảng

const Doi = ({ moi, cu }) => { const v = lech(moi, cu); return <span className={'sc5-doi nho ' + lop(v)}>{lechChu(v)}</span>; };
const Kpi = ({ ten, so, phu, lop: l }) => <div className={'sc5-k' + (l ? ' ' + l : '')}><span>{ten}</span><b>{so}</b><em>{phu}</em></div>;
const NG_TEN = { BH: TEN.bh, NV: TEN.nv };
const sl1 = (v) => fmt(v, v < 100 && !Number.isInteger(v) ? 1 : 0);
const gioVN = (s) => { if (!s) return ''; const x = new Date(new Date(s).getTime() + 7 * 3600000).toISOString(); return `${x.slice(11, 16)} ngày ${x.slice(8, 10)}/${x.slice(5, 7)}`; };
// đủ bán (ngày) = tồn ÷ số bán trung bình ngày của 30 ngày
const ngayDu = (ton, b30) => (n0(b30) > 0 ? n0(ton) / (n0(b30) / 30) : null);
const danhGia = (nd, ton, b30) => {
  if (!n0(ton) && n0(b30) > 0) return ['het', 'Hết hàng'];
  if (nd == null) return n0(ton) ? ['dung', 'Không bán'] : ['', '—'];
  if (nd < 7) return ['thieu', 'Thiếu'];
  if (nd > 45) return ['thua', 'Thừa'];
  return ['vua', 'Vừa'];
};

export default function HangHoa({ h, chMap, moHoSo, loc, datLoc, dang }) {
  const n = n0(h?.n) || 1, mot = n === 1;
  const t = h?.tong || {};
  const ng = loc.ng;   // đang xem riêng một loại hàng thì bỏ phần tách Mũ bảo hiểm / Nón vải ở các ô số
  const cc = h?.co_cau || [], dt0 = cc.reduce((s, r) => s + n0(r.dt0), 0);
  const locN3 = (k) => datLoc({ ...loc, n3: loc.n3.includes(k) ? loc.n3.filter((x) => x !== k) : [...loc.n3, k] });
  const locDang = coLoc(loc);
  return (
    <div className="bcch-than">
      <LocHang loc={loc} dat={datLoc} n3={h?.n3} donVi="số lượng bán"
        ket={locDang ? <>{dang ? 'Đang lọc…' : <>Đang xem <b>{fmt(t.so_mau)}</b> mẫu có bán, <b>{fmt(t.so_mau_ton)}</b> mẫu có tồn. Mọi ô số và mọi bảng bên dưới đều theo bộ lọc này.</>}</> : null} />
      <div className={dang ? 'sc5-mo-dan bcch-than' : 'bcch-than'}>
      {/* 3.266.0: hàng đầu tách mũ bảo hiểm chính, sale và nón vải chính, sale */}
      <div className="sc5-kpi bon bcch-kpi">
        <Kpi lop="chinh" ten={moiNgay(TEN.dt, mot)} so={ngh(n0(t.dt) / n)} phu={<>{!mot && <>Cả kỳ {ngh(t.dt)} </>}<Doi moi={t.dt} cu={dt0} /> {tenSo(n).toLowerCase()}<BonDong cc={cc} so={(r) => ngh(n0(r.dt) / n)} v={(r) => r.dt} /></>} />
        <Kpi ten={moiNgay(TEN.sl, mot)} so={sl1(n0(t.sl) / n)} phu={<>{!mot && <>Cả kỳ {fmt(t.sl)} </>}<Doi moi={t.sl} cu={t.sl0} /> {tenSo(n).toLowerCase()}<BonDong cc={cc} so={(r) => sl1(n0(r.sl) / n)} v={(r) => r.sl} /></>} />
        <Kpi ten={TEN.ton} so={fmt(t.ton)} phu={<>{TEN.gtt} (giá niêm yết) {ngh(t.gt)}<BonDong cc={cc} so={(r) => fmt(r.ton)} v={(r) => r.ton} /></>} />
        <Kpi ten={TEN.duBan} so={(() => { const v = ngayDu(t.ton, (h?.pb || []).reduce((s, r) => s + n0(r[3]) + n0(r[4]), 0)); return v == null ? '—' : fmt(v, 0); })()}
          phu={<>Tồn ÷ số bán trung bình ngày của 30 ngày tới {ddmm(h?.den)}<BonDong cc={cc} so={(r) => { const v = ngayDu(r.ton, r.b30); return v == null ? '—' : fmt(v, 0) + ' ngày'; }} /></>} />
        <Kpi ten="Số mẫu đã bán" so={fmt(t.so_mau)} phu={<>{fmt(t.so_mau_ton)} mẫu đang có tồn tại cửa hàng<br />Hàng sale {ptChu(pt(t.sl_s, t.sl))} số lượng, {ptChu(pt(t.dt_s, t.dt))} doanh thu</>} />
        <Kpi lop="am" ten="Mẫu bán chạy đang hết" so={fmt(t.mau_het)} phu={<>{fmt(t.n_het)} lượt cửa hàng × mẫu: đã bán ≥ 2 cái / 30 ngày, nay tồn 0</>} />
        <Kpi ten={TEN.tonDung} so={fmt(t.sl_dung)} phu={<>{fmt(t.n_dung)} lượt cửa hàng × mẫu · {TEN.gtt.toLowerCase()} {ngh(t.gt_dung)}</>} />
        <Kpi ten="Cửa hàng trong phạm vi" so={fmt(h?.so_ch)} phu={<>Tồn chụp lúc {gioVN(h?.luc_ton) || '—'}</>} />
      </div>

      <TopMau h={h} n={n} ng={ng} />
      <div className="tyt-hai">
        <TyTrong id="ch_n3" tieu="Theo ngành hàng cấp 3" moTa="bấm một dòng để lọc cả trang" dau="ngành hàng" n={n} coSo nhom={nhomN3(h?.nhom3)} bam={locN3} dangChon={loc.n3} an={['TB 1 sản phẩm', 'So kỳ trước']} />
        <TyTrong id="ch_gia" tieu="Theo giá bán" moTa="giá trên tem, tách giá sale và giá chính" dau="giá bán" n={n} nhom={nhomGia(h?.gia)} sxDau="xep" sxTang
          ghi="Giá bán là giá trên tem: hàng sale lấy giá sale, hàng chính lấy giá niêm yết. TB 1 sản phẩm là tiền thật thu chia số lượng, gồm cả hàng tặng và khuyến mãi." />
      </div>
      <div className="tyt-hai">
        <TyTrong id="ch_size" tieu="Theo size" moTa="số bán tại cửa hàng và tồn hiện tại" dau="size" n={n} nhom={nhomSize(h?.size)} an={['TB 1 sản phẩm']}
          ghi="Lệch = % tồn trừ % số lượng bán. Lệch dương lớn (đỏ): đang tồn nhiều hơn sức bán. Lệch âm lớn (xanh): bán tốt hơn lượng tồn." />
        <MauSac h={h} />
      </div>
      <HangHet h={h} chMap={chMap} moHoSo={moHoSo} />
      <TonDung h={h} />
      <PhanBo h={h} chMap={chMap} moHoSo={moHoSo} ng={ng} />
      </div>
    </div>
  );
}

/* ---------- top mẫu bán chạy (80 mẫu + Còn lại) ---------- */
function TopMau({ h, n, ng }) {
  const [sx, doi] = useSx('sl');
  const [mo, setMo] = useState(null);   // mẫu nón vải đang mở xem từng màu
  const bx = useBangXem('ch_mau', 'Mẫu bán chạy', { an: ['Doanh thu / ngày', '% số lượng', '% doanh thu', 'Số lượng sale', 'Bán 30 ngày', 'Cửa hàng còn tồn'] });
  const t = h?.tong || {};
  const tat = h?.mau || [];
  const ds = sapXep(tat, sx.k, sx.tang, (r, k) => ({ ten: r.mm, tbn: r.sl / n, lech: lech(r.sl, r.sl0), gia: chia(r.dt, r.sl), sale: pt(r.sl_s, r.sl), nd: ngayDu(r.ton, r.sl30), dtn: r.dt / n }[k] ?? r[k]));
  // Tổng theo bộ lọc (từ máy chủ) — Còn lại = Tổng − các dòng đang hiện → bảng luôn cộng khớp
  const T = { sl: n0(t.sl), dt: n0(t.dt), ton: n0(t.ton) };
  const S = tat.reduce((a, r) => ({ sl: a.sl + n0(r.sl), dt: a.dt + n0(r.dt), ton: a.ton + n0(r.ton), so: a.so + 1 }), { sl: 0, dt: 0, ton: 0, so: 0 });
  const con = { sl: T.sl - S.sl, dt: T.dt - S.dt, ton: T.ton - S.ton };
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Mẫu bán chạy <small>{S.so} mẫu bán nhiều nhất + dòng Còn lại · tồn hiện tại ở các cửa hàng trong phạm vi{ng !== 'BH' ? ' · nón vải gom mọi màu, mọi size của một mẫu, bấm dòng để xem từng màu' : ''}</small></h2>
        <NutBang b={bx} />
      </div>
      <div className="sc5-bang-o keo" ref={bx.ref}>
        <table className="sc5-bang bcch-mau">
          <colgroup><col className="c-so" /><col className="c-anh" /><col className="c-ten" />{Array.from({ length: 16 }, (_, i) => <col key={i} />)}</colgroup>
          <thead><tr><th className="dinh d1">#</th><th>Ảnh</th><DauSx k="ten" sx={sx} doi={doi} cls="trai" tang>{TEN.mau}</DauSx>
            <DauSx k="sl" sx={sx} doi={doi}>{TEN.sl}</DauSx><DauSx k="tbn" sx={sx} doi={doi}>{moiNgay(TEN.sl, false)}</DauSx><DauSx k="sl" sx={{}} doi={doi}>% số lượng</DauSx><DauSx k="lech" sx={sx} doi={doi}>{tenSo(n)}</DauSx>
            <DauSx k="dt" sx={sx} doi={doi}>{TEN.dt}</DauSx><DauSx k="dtn" sx={sx} doi={doi}>{moiNgay(TEN.dt, false)}</DauSx><DauSx k="dt" sx={{}} doi={doi}>% doanh thu</DauSx><DauSx k="gia" sx={sx} doi={doi}>{TEN.gsp}</DauSx>
            <DauSx k="sl_s" sx={sx} doi={doi}>Số lượng sale</DauSx><DauSx k="sale" sx={sx} doi={doi}>Tỷ lệ số lượng sale</DauSx><DauSx k="so_ban" sx={sx} doi={doi}>Số cửa hàng bán</DauSx><DauSx k="sl30" sx={sx} doi={doi}>{TEN.b30}</DauSx><DauSx k="ton" sx={sx} doi={doi}>{TEN.ton}</DauSx><DauSx k="so_ton" sx={sx} doi={doi}>Cửa hàng còn tồn</DauSx>
            <DauSx k="nd" sx={sx} doi={doi}>{TEN.duBan}</DauSx><DauSx k="so_het" sx={sx} doi={doi}>Cửa hàng đang hết</DauSx></tr></thead>
          <tbody>
            <tr className="tong khong-bam"><td className="dinh d1" /><td /><td className="trai">Tổng {ng ? NG_TEN[ng].toLowerCase() : 'mọi mẫu'}</td><td className="so">{fmt(T.sl)}</td><td className="so tb">{fmt(T.sl / n, 1)}</td><td className="so">100%</td><td className="so"><Doi moi={t.sl} cu={t.sl0} /></td>
              <td className="so gia">{ngh(T.dt)}</td><td className="so gia">{ngh(T.dt / n)}</td><td className="so">100%</td><td className="so gia">{T.sl ? ngh(T.dt / T.sl) : '—'}</td><td className="so">{fmt(t.sl_s)}</td><td className="so">{ptChu(pt(t.sl_s, T.sl), 0)}</td><td className="so" /><td className="so" /><td className="so">{fmt(T.ton)}</td><td className="so" /><td className="so" /><td className="so" /></tr>
            {ds.map((r, i) => { const nd = ngayDu(r.ton, r.sl30), ct = r.ct || [], on = mo === r.mm; return (<Fragment key={r.mm}>
              <tr className={ct.length ? (on ? 'bcch-mo' : '') : 'khong-bam'} onClick={ct.length ? () => setMo(on ? null : r.mm) : undefined}>
                <td className="so mo dinh d1">{i + 1}</td>
                <td className="bcch-anh"><AnhSp url={r.hinh} ma={r.mm} ten={r.ten} co={34} /></td>
                <td className="trai ten"><b>{r.mm}</b><small>{r.n3 || NG_TEN[r.ng] || ''}</small>{ct.length > 0 && <small className={'lh-mau-nut' + (on ? ' mo' : '')}>{fmt(ct.length)} màu<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></small>}</td>
                <td className="so dam">{fmt(r.sl)}</td><td className="so tb">{fmt(r.sl / n, 1)}</td><td className="so">{ptChu(pt(r.sl, T.sl))}</td><td className="so"><Doi moi={r.sl} cu={r.sl0} /></td>
                <td className="so gia">{ngh(r.dt)}</td><td className="so gia">{ngh(r.dt / n)}</td><td className="so">{ptChu(pt(r.dt, T.dt))}</td><td className="so gia">{ngh(chia(r.dt, r.sl))}</td><td className="so">{fmt(r.sl_s)}</td><td className="so">{ptChu(pt(r.sl_s, r.sl), 0)}</td>
                <td className="so">{fmt(r.so_ban)}</td><td className="so">{fmt(r.sl30)}</td><td className="so">{fmt(r.ton)}</td><td className="so">{fmt(r.so_ton)}</td>
                <td className={'so' + (nd != null && nd < 7 ? ' do' : '')}>{nd == null ? '—' : fmt(nd, 0)}</td>
                <td className={'so' + (r.so_het ? ' do' : ' mo')}>{r.so_het ? fmt(r.so_het) : '—'}</td>
              </tr>
              {on && <tr className="khong-bam bcch-mau-con" data-bx="bo"><td colSpan={19}><CacMau r={r} /></td></tr>}
            </Fragment>); })}
            {!ds.length && <tr className="khong-bam"><td className="dinh d1" /><td /><td className="trai" colSpan={17}>Không có mẫu nào bán được trong kỳ khớp bộ lọc.</td></tr>}
            {(con.sl || con.ton) ? (
              <tr className="khong-bam bcch-con-lai"><td className="dinh d1" /><td /><td className="trai ten"><b>Còn lại</b><small>các mẫu khác (gồm mẫu còn tồn mà chưa bán trong kỳ)</small></td>
                <td className="so">{fmt(con.sl)}</td><td className="so tb">{fmt(con.sl / n, 1)}</td><td className="so">{ptChu(pt(con.sl, T.sl))}</td><td className="so" /><td className="so gia">{ngh(con.dt)}</td><td className="so gia">{ngh(con.dt / n)}</td><td className="so">{ptChu(pt(con.dt, T.dt))}</td>
                <td className="so gia">{con.sl ? ngh(con.dt / con.sl) : '—'}</td><td className="so" /><td className="so" /><td className="so" /><td className="so" /><td className="so">{fmt(con.ton)}</td><td className="so" /><td className="so" /><td className="so" /></tr>) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// các màu của một mẫu nón vải: [mã đủ, số lượng bán, tồn, bán 30 ngày, hình, tên màu]
function CacMau({ r }) {
  return (
    <div className="lh-mau-luoi">
      {(r.ct || []).map(([mm, sl, ton, b30, hinh, mau]) => { const nd = ngayDu(ton, b30); return (
        <div key={mm} className="lh-mau-o">
          <AnhSp url={hinh} ma={mm} ten={mm} co={36} />
          <span>{String(mm).slice(String(r.mm).length + 1) || mm}{mau ? ` · ${mau}` : ''}
            <small>bán <b>{fmt(sl)}</b> · tồn <b>{fmt(ton)}</b></small>
            <small>{!n0(ton) && n0(b30) ? 'Hết hàng' : nd == null ? 'Không bán 30 ngày' : `Đủ bán ${fmt(nd, 0)} ngày`}</small></span>
        </div>); })}
    </div>);
}

/* ---------- màu ---------- */
function MauSac({ h }) {
  const ds = h?.mau_sac || [];
  const con = h?.mau_sac_con || {};
  const tSl = n0(h?.tong?.sl), tTon = n0(h?.tong?.ton);
  const max = Math.max(1, ...ds.map((r) => n0(r.sl)));
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Theo màu <small>tỷ trọng số lượng bán so với tỷ trọng tồn</small></h2></div>
      <ul className="bcch-mau-ds">
        {ds.map((r) => (
          <li key={r.ma}>
            <i className="bcch-o-mau" style={{ background: r.hex || '#D9DDE2' }} />
            <span className="ten">{r.ma === '?' ? 'Không xác định màu' : r.ten}<small>{r.ma === '?' ? 'mã mẫu không có màu' : r.ma} · {fmt(r.so_mau)} mẫu</small></span>
            <span className="vach"><i style={{ width: (n0(r.sl) / max) * 100 + '%' }} /></span>
            <b>{fmt(r.sl)}</b><em>{ptChu(pt(r.sl, tSl))}</em><em className="ton">tồn {ptChu(pt(r.ton, tTon))}</em>
          </li>))}
        {n0(con.so) > 0 && <li className="con"><i className="bcch-o-mau" style={{ background: '#EEF0F2' }} /><span className="ten">Còn lại<small>{fmt(con.so)} màu</small></span><span className="vach" /><b>{fmt(con.sl)}</b><em>{ptChu(pt(con.sl, tSl))}</em><em className="ton">tồn {ptChu(pt(con.ton, tTon))}</em></li>}
      </ul>
    </section>
  );
}

/* ---------- mẫu bán chạy đang hết ---------- */
function HangHet({ h, chMap, moHoSo }) {
  const ds = h?.het || [];
  const [mo, setMo] = useState(null), bx = useBangXem('ch_het', 'Mẫu bán chạy đang hết tại cửa hàng');
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Mẫu bán chạy đang hết tại cửa hàng <small>cửa hàng đã bán ≥ 2 cái trong 30 ngày tới {ddmm(h?.den)} mà nay tồn 0 · {fmt(ds.length)} mẫu nhiều cửa hàng hết nhất</small></h2><NutBang b={bx} /></div>
      {!ds.length ? <div className="sc5-trong">Không có mẫu bán chạy nào đang hết.</div> : (
        <div className="sc5-bang-o keo bcch-thap" ref={bx.ref}>
          <table className="sc5-bang bcch-het">
            <colgroup><col className="c-so" /><col className="c-anh" /><col className="c-ten" /><col /><col /><col /><col /><col className="c-ds" /></colgroup>
            <thead><tr><th>#</th><th>Ảnh</th><th className="trai">{TEN.mau}</th><th>{TEN.b30}</th><th>Bán 30 ngày ở nơi đang hết</th><th>Số cửa hàng bán</th><th>Cửa hàng đang hết</th><th className="trai">Nơi đang hết</th></tr></thead>
            <tbody>
              {ds.map((r, i) => { const chs = r.ch || []; const het = mo === r.mm ? chs : chs.slice(0, 4); return (
                <tr key={r.mm} className="khong-bam">
                  <td className="so mo">{i + 1}</td><td className="bcch-anh"><AnhSp url={r.hinh} ma={r.mm} ten={r.ten} co={34} /></td>
                  <td className="trai ten"><b>{r.mm}</b><small>{r.n3 || NG_TEN[r.ng] || ''}</small><small>tồn còn {fmt(r.ton)} cái ở cửa hàng khác</small></td>
                  <td className="so">{fmt(r.sl30)}</td><td className="so">{fmt(r.sl30_het)}</td><td className="so">{fmt(r.so_ban)}</td><td className="so do">{fmt(r.so_het)}</td>
                  <td className="trai bcch-ds-ch">
                    {het.map((ma) => <button key={ma} type="button" className="bcch-the-ch" onClick={() => moHoSo(ma)}>{chMap.get(ma)?.ten || ma}</button>)}
                    {chs.length > 4 && <button type="button" className="bcch-them" onClick={() => setMo(mo === r.mm ? null : r.mm)}>{mo === r.mm ? 'Thu gọn' : `+${chs.length - 4} cửa hàng`}</button>}
                  </td>
                </tr>); })}
            </tbody>
          </table>
        </div>)}
    </section>
  );
}

/* ---------- tồn đứng ---------- */
function TonDung({ h }) {
  const ds = h?.dung || [];
  const t = h?.tong || {};
  const S = ds.reduce((a, r) => ({ sl: a.sl + n0(r.sl), gt: a.gt + n0(r.gt), so: a.so + n0(r.so_ch) }), { sl: 0, gt: 0, so: 0 }), bx = useBangXem('ch_dung', 'Tồn đứng');
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Tồn đứng <small>mẫu còn tồn tại cửa hàng nhưng 30 ngày tới {ddmm(h?.den)} không bán cái nào · {fmt(ds.length)} mẫu đứng nhiều nhất + Còn lại</small></h2><NutBang b={bx} /></div>
      <div className="sc5-bang-o keo bcch-thap" ref={bx.ref}>
        <table className="sc5-bang bcch-dung">
          <colgroup><col className="c-so" /><col className="c-anh" /><col className="c-ten" /><col /><col /><col /><col /></colgroup>
          <thead><tr><th>#</th><th>Ảnh</th><th className="trai">{TEN.mau}</th><th>Số cửa hàng tồn đứng</th><th>Số lượng tồn đứng</th><th>{TEN.gtt}</th><th>Bán 30 ngày ở cửa hàng khác</th></tr></thead>
          <tbody>
            <tr className="tong khong-bam"><td /><td /><td className="trai">Tổng tồn đứng</td><td className="so">{fmt(t.n_dung)} <small>lượt</small></td><td className="so">{fmt(t.sl_dung)}</td><td className="so gia">{ngh(t.gt_dung)}</td><td className="so" /></tr>
            {ds.map((r, i) => (
              <tr key={r.mm} className="khong-bam"><td className="so mo">{i + 1}</td><td className="bcch-anh"><AnhSp url={r.hinh} ma={r.mm} ten={r.ten} co={34} /></td>
                <td className="trai ten"><b>{r.mm}</b><small>{r.n3 || NG_TEN[r.ng] || ''}</small></td><td className="so">{fmt(r.so_ch)}</td><td className="so dam">{fmt(r.sl)}</td>
                <td className="so gia">{ngh(r.gt)}</td><td className="so">{fmt(r.sl30)}</td></tr>))}
            {n0(t.sl_dung) - S.sl > 0 && (
              <tr className="khong-bam bcch-con-lai"><td /><td /><td className="trai ten"><b>Còn lại</b><small>các mẫu tồn đứng khác</small></td><td className="so">{fmt(n0(t.n_dung) - S.so)}</td>
                <td className="so">{fmt(n0(t.sl_dung) - S.sl)}</td><td className="so gia">{ngh(n0(t.gt_dung) - S.gt)}</td><td className="so" /></tr>)}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------- phân bổ so với sức bán (theo cửa hàng) ---------- */
function PhanBo({ h, chMap, moHoSo, ng }) {
  const coBh = ng !== 'NV', coNv = ng !== 'BH';   // đang lọc một loại hàng thì chỉ hiện nhóm cột của loại đó
  const [sx, doi] = useSx('nd');
  const [loc, setLoc] = useState('');
  const ds = useMemo(() => (h?.pb || []).map(([ma, tbh, tnv, bbh, bnv, gt, sl, nDung, slDung, gtDung, nHet]) => {
    const c = chMap.get(ma) || {};
    const ton = n0(tbh) + n0(tnv), b30 = n0(bbh) + n0(bnv), nd = ngayDu(ton, b30);
    return { ma, ten: c.ten || ma, kv: c.kv, tbh, tnv, bbh, bnv, gt, sl, nDung, slDung, gtDung, nHet, ton, b30, nd, ndBh: ngayDu(tbh, bbh), ndNv: ngayDu(tnv, bnv), dg: danhGia(nd, ton, b30) };
  }), [h, chMap]);
  const dem = ds.reduce((m, r) => { m[r.dg[0]] = (m[r.dg[0]] || 0) + 1; return m; }, {});
  const hien = sapXep(ds.filter((r) => !loc || r.dg[0] === loc), sx.k, sx.tang, (r, k) => (k === 'ten' ? r.ten : r[k]));
  const T = hien.reduce((a, r) => ({ tbh: a.tbh + n0(r.tbh), tnv: a.tnv + n0(r.tnv), bbh: a.bbh + n0(r.bbh), bnv: a.bnv + n0(r.bnv), slDung: a.slDung + n0(r.slDung), nHet: a.nHet + n0(r.nHet), gt: a.gt + n0(r.gt) }),
    { tbh: 0, tnv: 0, bbh: 0, bnv: 0, slDung: 0, nHet: 0, gt: 0 });
  const nd = (v) => (v == null ? '—' : fmt(v, 0)), bx = useBangXem('ch_pb', 'Phân bổ so với sức bán');
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Phân bổ so với sức bán <small>đủ bán (ngày) = tồn ÷ số bán trung bình ngày của 30 ngày · Thiếu &lt; 7 ngày · Vừa 7–45 ngày · Thừa &gt; 45 ngày</small></h2>
        <div className="sc5-seg" role="group" aria-label="Lọc đánh giá">
          {[['', 'Tất cả'], ['thieu', 'Thiếu'], ['vua', 'Vừa'], ['thua', 'Thừa'], ['het', 'Hết hàng'], ['dung', 'Không bán']].map(([k, t]) => (k && !dem[k] ? null :
            <button key={k} className={loc === k ? 'on' : ''} onClick={() => setLoc(k)}>{t}<i>{k ? dem[k] : ds.length}</i></button>))}
        </div>
        <NutBang b={bx} />
      </div>
      <div className="sc5-bang-o keo" ref={bx.ref}>
        <table className="sc5-bang bcch-pb">
          <colgroup><col className="c-so" /><col className="c-ten" />{coBh && <><col /><col /><col /></>}{coNv && <><col /><col /><col /></>}<col /><col /><col /><col /><col /></colgroup>
          <thead>
            <tr className="nhom-cot"><th /><th />{coBh && <th colSpan={3}>{TEN.bh}</th>}{coNv && <th colSpan={3}>{TEN.nv}</th>}<th colSpan={2}>Tổng</th><th colSpan={3} /></tr>
            <tr><th className="dinh d1">#</th><DauSx k="ten" sx={sx} doi={doi} cls="trai dinh d2" tang>{TEN.ch}</DauSx>
              {coBh && <><DauSx k="tbh" sx={sx} doi={doi}>Tồn</DauSx><DauSx k="bbh" sx={sx} doi={doi}>{TEN.b30}</DauSx><DauSx k="ndBh" sx={sx} doi={doi}>{TEN.duBan}</DauSx></>}
              {coNv && <><DauSx k="tnv" sx={sx} doi={doi}>Tồn</DauSx><DauSx k="bnv" sx={sx} doi={doi}>{TEN.b30}</DauSx><DauSx k="ndNv" sx={sx} doi={doi}>{TEN.duBan}</DauSx></>}
              <DauSx k="nd" sx={sx} doi={doi}>{TEN.duBan}</DauSx><DauSx k="gt" sx={sx} doi={doi}>{TEN.gtt}</DauSx>
              <DauSx k="slDung" sx={sx} doi={doi}>Tồn đứng</DauSx><DauSx k="nHet" sx={sx} doi={doi}>Mẫu hết</DauSx><th>Đánh giá</th></tr>
          </thead>
          <tbody>
            <tr className="tong khong-bam"><td className="dinh d1" /><td className="trai dinh d2">Tổng {hien.length} cửa hàng</td>{coBh && <><td className="so">{fmt(T.tbh)}</td><td className="so">{fmt(T.bbh)}</td><td className="so">{nd(ngayDu(T.tbh, T.bbh))}</td></>}
              {coNv && <><td className="so">{fmt(T.tnv)}</td><td className="so">{fmt(T.bnv)}</td><td className="so">{nd(ngayDu(T.tnv, T.bnv))}</td></>}<td className="so">{nd(ngayDu(T.tbh + T.tnv, T.bbh + T.bnv))}</td>
              <td className="so gia">{ngh(T.gt)}</td><td className="so">{fmt(T.slDung)}</td><td className="so">{fmt(T.nHet)}</td><td /></tr>
            {hien.map((r, i) => (
              <tr key={r.ma} onClick={() => moHoSo(r.ma)}>
                <td className="so mo dinh d1">{i + 1}</td>
                <td className="trai ten dinh d2"><b>{r.ten}</b><small><i className="bcch-cham nho" style={{ background: KV_MAU[r.kv] }} />{KV_TEN[r.kv] || r.kv || ''} · {r.ma}</small></td>
                {coBh && <><td className="so">{fmt(r.tbh)}</td><td className="so">{fmt(r.bbh)}</td><td className="so">{nd(r.ndBh)}</td></>}
                {coNv && <><td className="so">{fmt(r.tnv)}</td><td className="so">{fmt(r.bnv)}</td><td className="so">{nd(r.ndNv)}</td></>}
                <td className="so dam">{nd(r.nd)}</td><td className="so gia">{ngh(r.gt)}</td><td className="so">{fmt(r.slDung)}</td><td className={'so' + (r.nHet ? ' do' : ' mo')}>{fmt(r.nHet)}</td>
                <td><span className={'bcch-dg ' + r.dg[0]}>{r.dg[1]}</span></td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
