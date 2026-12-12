// ============================================================================
// NEW - 3.179.0: BÁO CÁO HÀNG HÓA › CHI TIẾT 1 SẢN PHẨM (fn_bc_sp) — trong đúng phạm vi + kỳ đang xem
//   Bán theo ngày · từng đơn vị (bán + tồn + đủ bán) · biến thể (màu khi xem theo mẫu, size khi xem theo mẫu+màu)
//   · mức giá · kênh · giờ bán
// ============================================================================
import { useEffect, useState } from 'react';
import { goiBc } from './goi.js';
import { fmt, Lech, Anh, hinhUrl, NG_TEN, CAP_TEN, tenNhom, mauNhom, giaTxt, tenGia, ngayVN, tbN, ptTxt, thuSize, mauSize, NgayDu, BdNgay, BdCot, ThanhCoCau, DongThanh, dsGio } from './chung.jsx';

export default function ChiTiet({ token, loc, k, cap, tenPv, onDong, chonPv }) {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  useEffect(() => {
    let huy = false;
    setD(null); setLoi('');
    goiBc('fn_bc_sp', { p_token: token, p_loc: loc, p_k: k }).then(({ data, error }) => {   // NEW - 3.179.2: quá 3 giây tự chuyển đường kỳ dài
      if (huy) return;
      if (error) setLoi(error.message || 'Không tải được'); else setD(data);
    });
    return () => { huy = true; };
  }, [token, k, JSON.stringify(loc)]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onDong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onDong]);

  const L = d?.L || {};
  const n = L.nd || 1;
  const n0 = d?.co0 ? Math.max(1, Math.round((Date.parse(L.den0) - Date.parse(L.tu0)) / 864e5) + 1) : 0;
  const T = d?.tong || {}, S = d?.ton || {};
  const tb = T.sl / Math.max(1, n);
  const du = tb > 0 ? (S.ton + S.ve) / tb : S.ton + S.ve > 0 ? Infinity : 0;
  const m = d?.spm?.[k] || [];
  const giaChinh = (d?.gia || []).length ? [...d.gia].sort((a, b) => b[1] - a[1])[0][0] : null;
  const ngay = (() => {
    if (!d) return [];
    const mm = Object.fromEntries((d.ngay || []).map((r) => [r[0], r]));
    const out = []; const a = new Date(L.tu + 'T00:00:00');
    for (let i = 0; i < n; i++) { const x = new Date(a); x.setDate(a.getDate() + i); const s = x.toISOString().slice(0, 10); const r = mm[s]; out.push({ n: s, sl: r ? +r[1] : 0 }); }
    return out;
  })();
  const bt = (d?.bt || []).map((r) => ({ k: r[0], sl: +r[1], ton: +r[2], ve: +r[3] }));
  if (cap !== 'mau') bt.sort((a, b) => thuSize(String(a.k).split('-').pop()) - thuSize(String(b.k).split('-').pop()));
  const tenBt = cap === 'mau' ? 'Theo màu (mẫu + màu)' : cap === 'mm' ? 'Theo size' : 'Size';
  const dv = (d?.dv || []).map((r) => ({ k: r[0], ten: r[1], sl: +r[2], ton: +r[4], ve: +r[5], sl0: +r[6] }));
  const maxDv = Math.max(1, ...dv.map((x) => x.sl));
  return (
    <div className="modal-nen bh-ct-nen" onClick={onDong}>
      <aside className="bh-ct" role="dialog" aria-label={'Chi tiết ' + k} onClick={(e) => e.stopPropagation()}>
        <div className="bh-ct-dau">
          <Anh url={hinhUrl(m[0])} ma={k} ten={m[2]} co={104} phong={420} />
          <div className="bh-ct-ten">
            <small>{CAP_TEN[cap]} · {tenPv} · {L.tu ? (L.tu === L.den ? ngayVN(L.tu) : `${ngayVN(L.tu)} – ${ngayVN(L.den)}`) : ''}</small>
            <b>{k}</b>
            <span>{[m[2], m[3], NG_TEN[m[1]]].filter(Boolean).join(' · ')}</span>
          </div>
          <button className="modal-x" onClick={onDong} aria-label="Đóng">✕</button>
        </div>
        {loi ? <div className="odn-bao do">{loi}</div> : !d ? <div className="odn-trong">Đang tải…</div> : (
          <div className="bh-ct-than">
            <div className="bh-ct-kpi">
              <div><span>Bán</span><b>{fmt(T.sl)}</b><em>TB {tbN(T.sl, n)}/ngày {d.co0 && T.sl0 > 0 ? <Lech moi={T.sl / n} cu={n0 ? T.sl0 / n0 : 0} /> : null}</em></div>
              <div><span>{tenGia(d.gds)}</span><b className="chu">{giaChinh != null ? giaTxt(giaChinh) : '—'}</b><em>{(d.gia || []).length > 1 ? `${d.gia.length} mức giá · nhiều nhất ở mức này` : 'niêm yết ' + (S.gny ? fmt(S.gny) : '—')}</em></div>
              <div><span>Tồn + về</span><b>{fmt(S.ton)}{S.ve ? <small> +{fmt(S.ve)}</small> : null}</b><em>{fmt(S.so_dv)} kho giữ · niêm yết {S.gny ? fmt(S.gny) : '—'}</em></div>
              <div><span>Đủ bán</span><b className={du < 7 ? 'it' : du > 60 ? 'lau' : ''}>{du === Infinity ? 'không bán' : du <= 0 ? 'hết' : Math.round(du).toLocaleString('vi')}</b><em>ngày (tồn + về ÷ bán TB) · bán {T.ngay_ban}/{n} ngày</em></div>
            </div>
            {n > 1 && <div className="bh-ct-khoi"><b>Bán theo ngày</b><BdNgay ds={ngay} ds0={[]} nd={n} /></div>}
            {dv.length > 0 && (
              <div className="bh-ct-khoi"><b>Theo đơn vị</b>
                <div className="odn-bang-khung dbc-bang-khung trong">
                  <table className="odn-bang dbc-bang bh-bang">
                    <thead><tr><th>Đơn vị</th><th className="g">Bán</th><th className="g">TB / ngày</th>{d.co0 && <th className="g">So kỳ trước</th>}<th className="g">Tồn</th><th className="g">Về</th><th className="g">Đủ bán</th></tr></thead>
                    <tbody>{dv.map((x) => { const t2 = x.sl / Math.max(1, n); const du2 = t2 > 0 ? (x.ton + x.ve) / t2 : x.ton + x.ve > 0 ? Infinity : 0; return (
                      <tr key={x.k} className={x.k === d.pv?.k ? 'on' : ''} onClick={chonPv && x.k !== 'on' && x.k !== d.pv?.k ? () => chonPv(x.k) : undefined}>
                        <td><b>{x.ten}</b></td>
                        <td className="g"><span className="dbc-cot-so"><i style={{ width: (Math.max(0, x.sl) / maxDv) * 100 + '%' }} /><b>{fmt(x.sl)}</b></span></td>
                        <td className="g dbc-tbn">{tbN(x.sl, n)}</td>{d.co0 && <td className="g">{x.sl0 > 0 ? <Lech moi={t2} cu={n0 ? x.sl0 / n0 : 0} /> : '—'}</td>}
                        <td className="g">{fmt(x.ton)}</td><td className="g">{x.ve ? fmt(x.ve) : '—'}</td><td className="g"><NgayDu v={du2} /></td>
                      </tr>); })}</tbody>
                  </table>
                </div>
              </div>)}
            {bt.length > 1 && (
              <div className="bh-ct-khoi"><b>{tenBt}</b>
                <div className="bh-ct-bt">{bt.map((x) => { const t2 = x.sl / Math.max(1, n); const du2 = t2 > 0 ? (x.ton + x.ve) / t2 : x.ton + x.ve > 0 ? Infinity : 0; const sz = String(x.k).split('-').pop(); return (
                  <div key={x.k} className="bh-ct-bt-o">
                    {cap === 'mau' ? <Anh url={hinhUrl(d.btm?.[x.k]?.[0])} ma={x.k} co={64} /> : <i className="bh-ct-sz" style={{ background: mauSize(sz) }}>{sz}</i>}
                    <span><b>{x.k}</b><small>bán {fmt(x.sl)} ({ptTxt(x.sl, T.sl)}) · tồn {fmt(x.ton)}{x.ve ? ' +' + fmt(x.ve) : ''}</small></span>
                    <NgayDu v={du2} />
                  </div>); })}</div>
              </div>)}
            <div className="bh-ct-2">
              {(d.gia || []).length > 0 && <div className="bh-ct-khoi"><b>{tenGia(d.gds)}</b>
                <div className="bh-dt-ds">{(d.gia || []).map((r) => <DongThanh key={r[0]} ten={giaTxt(r[0])} v={+r[1]} max={Math.max(...d.gia.map((x) => +x[1]))} so={fmt(r[1])} ty={ptTxt(+r[1], T.sl)} />)}</div></div>}
              {(d.kenh || []).length > 0 && <div className="bh-ct-khoi"><b>Kênh</b>
                <ThanhCoCau phan={(d.kenh || []).map((r) => ({ k: r[0], ten: tenNhom(r[0]), v: +r[1], mau: mauNhom(r[0]) }))} /></div>}
            </div>
            {(d.gio || []).length > 0 && <div className="bh-ct-khoi"><b>Giờ bán</b>
              <BdCot ds={dsGio(d.gio)} nhanHop={(x) => `${x.k}h – ${x.k + 1}h`} cao={140} /></div>}
          </div>)}
      </aside>
    </div>
  );
}
