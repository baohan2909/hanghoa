// NEW: thẻ "BÀN LÀM VIỆC" (Báo cáo doanh thu & hàng hóa → Hệ thống cửa hàng) — mô phỏng 5 cái bàn thẻ cửa hàng để nhìn số và viết tay lên thẻ giấy.
// Cách xếp thẻ: xem duLieuBan.js. Số liệu: fn_bc_banlv(token, ngày) một ngày cho mọi bàn; đổi kỳ xếp bàn: fn_bc_banlv_ky_luu (chỉ Quản trị). SQL 457.
// Quyền do máy chủ quyết: tài khoản một khu vực chỉ nhận số của khu vực đó nên chỉ thấy một bàn.
// Hai cách xem: Mô hình bàn · Danh sách để viết. Máy tính rộng: xem một bàn thì danh sách nằm ngay cạnh mô hình; xem được cả 5 bàn cùng lúc.
import { useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../../../../lib/supabase.js';
import { DateBox } from '../../../../lib/ui.jsx';
import { IcAlert, IcIn } from '../../../../lib/icons.jsx';
import { fmt, ngayVN, ddmm, congNgay, thongBao } from '../../chung.js';
import { DON_VI, ngh } from '../../ten.js';
import CotChon from '../CotChon.jsx';
import HoSoCuaHang from '../../hoso/HoSoCuaHang.jsx';
import CaiBan, { BanNho, demViet } from './CaiBan.jsx';
import DanhSachViet from './DanhSachViet.jsx';
import { docSo, demMau, layViet, luuViet, huong, lech, thuDay, theCua, khoaXem, tenXem, thongCua, soVoi, THONG, NHOM_THONG, THE_MAU, SOT } from './duLieuBan.js';
import { inBan } from './inBan.js';
import '../cotChon.css';
import './ban.css';

const LS = 'ns_banlv', docLs = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch { return {}; } };
const CHU_THE = { nut: 'Thông tin trên thẻ', tieuDe: 'Thông tin trên thẻ', moTa: 'Doanh thu ngày luôn hiện lớn nhất. Bấm để thêm hoặc bỏ thông tin khác.', dem: 'thông tin đang hiện', rong: true };
const MAC_DINH = ['d0'], CO = [1, 1.2, 1.45, 1.75];

// số theo ngày, giữ lại ngày đã xem; lấy sẵn ngày liền trước để bấm lùi là có ngay
function useNgay(token, ngay, lan, kh) {
  const kho = useRef(new Map()), [st, setSt] = useState({ khoa: null, d: null, loi: '' }), khoa = `${kh ? kh.tu + '_' + kh.den : ngay || ''}|${lan}`;
  useEffect(() => {
    let con = true; const lay = (n, r) => { const k = `${r ? r.tu + '_' + r.den : n || ''}|${lan}`; if (!kho.current.has(k)) { const p = sb.rpc('fn_bc_banlv', { p_token: token, ...(r ? { p_tu: r.tu, p_den: r.den } : { p_ngay: n || null }) }).then(({ data, error }) => { if (error) throw error; return data; }); kho.current.set(k, p); p.catch(() => kho.current.delete(k)); } return kho.current.get(k); };
    lay(ngay, kh).then((d) => { if (!con) return; if (!kh) kho.current.set(`${d.ngay}|${lan}`, Promise.resolve(d)); setSt({ khoa, d, loi: '' }); if (!kh) lay(congNgay(d.ngay, -1)).catch(() => {}); }, (e) => { if (con) setSt((s) => ({ khoa, d: s.d, loi: thongBao(e) })); });
    return () => { con = false; };
  }, [khoa, token]);   // eslint-disable-line react-hooks/exhaustive-deps
  return { d: st.d, loi: st.khoa === khoa ? st.loi : '', dang: st.khoa !== khoa };
}
function useRongMan() { const [w, setW] = useState(() => window.innerWidth); useEffect(() => { const f = () => setW(window.innerWidth); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []); return w; }

function DoiKy({ ky, chot, token, xong, baoToast, dong }) {
  const [tu, setTu] = useState(ky.tu), [den, setDen] = useState(ky.den), [dang, setDang] = useState(false), [loi, setLoi] = useState('');
  const t2 = congNgay(chot, -((new Date(chot + 'T12:00:00Z').getUTCDay() + 6) % 7)), cn = congNgay(t2, 6) <= chot ? congNgay(t2, 6) : congNgay(t2, -1);   // tuần trọn gần nhất, thứ Hai đến Chủ nhật
  const n = Math.round((new Date(den) - new Date(tu)) / 864e5) + 1, sai = n < 7 ? 'Chọn ít nhất 7 ngày' : n > 92 ? 'Chọn nhiều nhất 92 ngày' : '';
  const luu = () => { setDang(true); sb.rpc('fn_bc_banlv_ky_luu', { p_token: token, p_tu: tu, p_den: den }).then(({ error }) => { if (error) throw error; baoToast?.('Đã đổi kỳ xếp bàn'); xong(); }).catch((e) => { setLoi(thongBao(e)); setDang(false); }); };
  return (
    <div className="blv-doiky" role="dialog" aria-label="Đổi kỳ xếp bàn">
      <p>Đổi kỳ thì chỗ của các thẻ thay đổi cho mọi người xem, cần xếp lại bàn thật cho khớp. Thẻ xếp theo trung bình một ngày của kỳ nên chọn một tuần hay một tháng đều được.</p>
      <div><DateBox label="Từ" value={tu} max={chot} onChange={(v) => v && setTu(v)} /><DateBox label="Đến" value={den} max={chot} onChange={(v) => v && setDen(v)} /><span>{n > 0 ? `${fmt(n)} ngày` : ''}</span>
        {[['Tuần vừa rồi', congNgay(cn, -6), cn], ['30 ngày', congNgay(chot, -29), chot]].map(([t, a, z]) => <button key={t} type="button" className={'sc5-nut' + (tu === a && den === z ? ' on' : ' phu')} onClick={() => { setTu(a); setDen(z); }}>{t}</button>)}</div>
      {(sai || loi) && <p className="loi">{sai || loi}</p>}
      <div><button type="button" className="sc5-nut on" disabled={dang || !!sai || (tu === ky.tu && den === ky.den)} onClick={luu}>{dang ? 'Đang lưu…' : 'Lưu kỳ xếp bàn'}</button><button type="button" className="sc5-nut phu" onClick={dong}>Đóng</button></div>
    </div>);
}

export default function BanLamViec({ ctx }) {
  const luu = useMemo(docLs, []), token = ctx.user.token, w = useRongMan(), rong = w >= 1180;
  const [ngay, setNgay] = useState(''), [lan, setLan] = useState(0), [kh, setKh] = useState(null);   // kh { tu, den }: xem một khoảng ngày
  const { d, loi, dang } = useNgay(token, ngay, `${ctx.lan}.${lan}`, kh);
  const [kieu, setKieu] = useState(luu.kieu === 'ds' ? 'ds' : 'mo'), [chon, setChon] = useState(luu.chon || ''), [xoay, setXoay] = useState(!!luu.xoay), [danhDau, setDanhDau] = useState(false), [co, setCo] = useState(0);
  const [bat, setBat] = useState(() => (Array.isArray(luu.bat) ? luu.bat.filter((k) => THONG.some((t) => t.k === k)) : MAC_DINH));
  const [hs, setHs] = useState(null), [moKy, setMoKy] = useState(false), [moIn, setMoIn] = useState(false), [dangIn, setDangIn] = useState(false), [viet, setViet] = useState(new Set()), vietHt = useRef(viet);
  const datViet = (t) => { vietHt.current = t; setViet(t); };
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ kieu, chon, xoay, bat })); } catch { /* bỏ qua */ } }, [kieu, chon, xoay, bat]);
  const ds = useMemo(() => docSo(d), [d]);
  useEffect(() => { if (d?.ngay) datViet(layViet(khoaXem(d))); }, [d?.ngay, d?.tu]);

  if (!d) return loi ? <div className="odn-bao do"><IcAlert /> Không tải được: {loi}</div> : <div className="bcdt-dang">Đang tải số liệu…</div>;
  if (!ds.length) return <div className="bcdt-trong">Tài khoản chưa được gán khu vực nào để xem.</div>;

  const nhieu = ds.length > 1, tat = nhieu && rong && chon === 'TAT', b = ds.find((x) => x.kv === chon) || (tat ? null : ds[0]), xem = tat ? ds : [b];
  const nHien = kh ? kh.den : ngay || d.ngay, choNgay = dang && (kh ? kh.tu !== d.tu || kh.den !== d.ngay : nHien !== d.ngay || d.sn > 1), sn = d.sn || 1;
  const datKh = (tu, den) => { if (tu && den && tu <= den && den <= d.moi && congNgay(tu, 91) >= den) setKh({ tu, den }); else ctx.baoToast?.('Chọn từ 1 đến 92 ngày, ngày đầu trước ngày cuối'); };
  const doiNgay = (n) => { if (n && n <= d.moi) setNgay(n); };
  const doiViet = (ma) => { const t = new Set(vietHt.current); if (t.has(ma)) t.delete(ma); else t.add(ma); datViet(t); luuViet(khoaXem(d), t); };
  const boViet = () => { const bo = new Set(xem.flatMap((x) => theCua(x).map((y) => y.ma))), t = new Set([...viet].filter((m) => !bo.has(m))); datViet(t); luuViet(khoaXem(d), t); };
  const bam = (x) => (danhDau ? doiViet(x.ma) : setHs(x.ch && x.loai === 'doi' ? x.ch : x.ma));
  const daViet = xem.reduce((s, x) => { const [a, c] = demViet(x, viet); return [s[0] + a, s[1] + c]; }, [0, 0]);
  const chayIn = async (dsIn) => { setMoIn(false); setDangIn(true); await inBan({ ds: dsIn, d, nguoi: ctx.user.ten, baoToast: ctx.baoToast }); setDangIn(false); };
  const bamIn = () => (nhieu && !tat ? setMoIn((x) => !x) : chayIn(xem));
  const canh = kieu === 'mo' && !tat && rong && w >= 1280;   // đủ rộng: đặt danh sách cạnh mô hình

  const tong = (x) => (
    <header className="blv-ten">
      {nhieu && <span className="so" aria-label={`Bàn số ${x.so}`}>{x.so}</span>}
      <div><h3>{x.ten}</h3>
        <p><span>{fmt(x.ch.length)} cửa hàng</span><b>{ngh(x.dt)}</b><em className={huong(x)}>{lech(x)}</em><span className="cs2"><i>Chính</i><u className="c">{ngh(x.c)}</u><i>Sale</i><u className="s">{ngh(x.s)}</u><i>Online</i><u className="onl">{ngh(x.o)}</u></span>{sn > 1 && <span className="cs2"><i>Cộng {fmt(sn)} ngày</i><u>{ngh(x.cong)}</u></span>}</p>
        {x.doi.length > 0 && <p><span>{fmt(x.doi.length)} đội sale</span><b>{ngh(x.dtDoi)}</b><em className={huong({ dt: x.dtDoi, d0: x.d0Doi })}>{lech({ dt: x.dtDoi, d0: x.d0Doi })}</em>{sn > 1 && <span className="cs2"><i>Cộng {fmt(sn)} ngày</i><u>{ngh(x.congDoi)}</u></span>}</p>}
        {mauCua(x)}
      </div>
    </header>);

  const mauCua = (x) => { const m = demMau(x), o = (k, ten) => <span key={k}><i style={{ background: THE_MAU[k].nen }} />{ten} <b>{fmt(m[k])}</b></span>; return <p className="blv-mau">{o('tang', 'Tăng')}{o('giam', 'Giảm')}{o('het', 'Sale 100%')}{o('nua', 'Chính + sale')}<span><i className="trong" />Chưa sale <b>{fmt(m.chua)}</b></span></p>; };

  return (
    <div className={'blv' + (choNgay ? ' cho' : '')}>
      <section className="sc5-loc blv-thanh" aria-label="Chọn ngày và cách xem">
        <div className="sc5-seg lon blv-kieu" role="group" aria-label="Xem một ngày hay một khoảng ngày">
          <button type="button" className={!kh ? 'on' : ''} aria-pressed={!kh} onClick={() => setKh(null)}>Một ngày</button>
          <button type="button" className={kh ? 'on' : ''} aria-pressed={!!kh} onClick={() => !kh && setKh({ tu: congNgay(d.chot, -6), den: d.chot })}>Khoảng ngày</button>
        </div>
        {kh ? <div className="blv-khoang">
          <DateBox label="Từ" value={kh.tu} max={d.moi} onChange={(v) => v && datKh(v, v > kh.den ? v : kh.den)} /><DateBox label="Đến" value={kh.den} max={d.moi} onChange={(v) => v && datKh(v < kh.tu ? v : kh.tu, v)} />
          {[['7 ngày', congNgay(d.chot, -6), d.chot], ['30 ngày', congNgay(d.chot, -29), d.chot], ['Kỳ xếp bàn', d.ky.tu, d.ky.den]].map(([t, a, z]) => <button key={t} type="button" className={'sc5-nut' + (kh.tu === a && kh.den === z ? ' on' : ' phu')} onClick={() => setKh({ tu: a, den: z })}>{t}</button>)}
        </div> : <div className="blv-ngay">
          <button type="button" className="mui" aria-label="Lùi một ngày" onClick={() => doiNgay(congNgay(nHien, -1))}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button>
          <span className="thu">{thuDay(nHien)}</span>
          <DateBox value={nHien} max={d.moi} onChange={doiNgay} />
          <button type="button" className="mui" aria-label="Tới một ngày" disabled={nHien >= d.moi} onClick={() => doiNgay(congNgay(nHien, 1))}><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg></button>
          {nHien !== d.chot && <button type="button" className="sc5-nut phu" onClick={() => setNgay(d.chot)}>Về {ddmm(d.chot)}</button>}
        </div>}
        <div className="sc5-seg lon blv-kieu" role="group" aria-label="Cách xem">
          <button type="button" className={kieu === 'mo' ? 'on' : ''} aria-pressed={kieu === 'mo'} onClick={() => setKieu('mo')}>Mô hình bàn</button>
          <button type="button" className={kieu === 'ds' ? 'on' : ''} aria-pressed={kieu === 'ds'} onClick={() => setKieu('ds')}>Danh sách để viết</button>
        </div>
        <div className="blv-in">
          <button type="button" className="sc5-nut" disabled={dangIn} aria-expanded={moIn} onClick={bamIn}><IcIn /> {dangIn ? 'Đang tạo…' : <span>In<i> danh sách</i></span>}</button>
          {moIn && <div className="blv-in-chon" role="menu"><button type="button" role="menuitem" onClick={() => chayIn([b])}>In bàn {b.ten}</button><button type="button" role="menuitem" onClick={() => chayIn(ds)}>In cả {ds.length} bàn, mỗi bàn một trang</button></div>}
        </div>
      </section>
      {loi && <div className="odn-bao do"><IcAlert /> Không tải được ngày {ngayVN(nHien)}: {loi}</div>}
      {d.ngay === ctx.homNay && <div className="blv-nhac">Ngày {ddmm(d.ngay)} chưa chốt, số còn thay đổi đến hết ngày.</div>}

      {nhieu && (
        <nav className="blv-phong" aria-label="Chọn bàn, tính từ cửa vào">
          <span className="cua"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v17M3 21h18M12.5 12v1.5" /></svg>Cửa vào</span>
          {ds.map((x) => { const [a, c] = demViet(x, viet), on = !tat && b?.kv === x.kv; return (
            <button key={x.kv} type="button" className={on ? 'on' : ''} aria-current={on ? 'true' : undefined} onClick={() => setChon(x.kv)}>
              <BanNho b={x} viet={viet} /><span><b>{x.so}. {x.ten}</b><i>{a ? `Đã viết ${a}/${c}` : `${c} thẻ`}</i></span>
            </button>); })}
          {rong && <button type="button" className={'tat' + (tat ? ' on' : '')} aria-current={tat ? 'true' : undefined} onClick={() => setChon('TAT')}>Xem cả {ds.length} bàn</button>}
        </nav>)}

      <div className="blv-cong">
        {kieu === 'mo' && <>
          <CotChon nhom={NHOM_THONG} ds={thongCua(sn)} chon={bat} macDinh={MAC_DINH} dat={setBat} chu={CHU_THE} />
          <div className="sc5-seg" role="group" aria-label="Chiều chữ trên thẻ">
            <button type="button" className={!xoay ? 'on' : ''} aria-pressed={!xoay} onClick={() => setXoay(false)}>Chữ thẳng</button>
            <button type="button" className={xoay ? 'on' : ''} aria-pressed={xoay} onClick={() => setXoay(true)}>Xoay theo mép bàn</button>
          </div>
          {!canh && <button type="button" className={'sc5-nut blv-dd' + (danhDau ? ' on' : ' phu')} aria-pressed={danhDau} onClick={() => setDanhDau((x) => !x)}>{danhDau ? 'Đang đánh dấu, chạm vào thẻ' : 'Đánh dấu đã viết'}</button>}
          {!tat && <div className="sc5-seg blv-co" role="group" aria-label="Cỡ bàn"><button type="button" aria-label="Thu nhỏ" disabled={co === 0} onClick={() => setCo(co - 1)}>−</button><span>{Math.round(CO[co] * 100)}%</span><button type="button" aria-label="Phóng to" disabled={co === CO.length - 1} onClick={() => setCo(co + 1)}>+</button></div>}
        </>}
        <span className="blv-dem">Đã viết <b>{daViet[0]}</b>/{daViet[1]} thẻ{daViet[0] > 0 && <button type="button" onClick={boViet}>Xóa đánh dấu</button>}</span>
      </div>

      {kieu === 'ds' ? xem.map((x) => <section key={x.kv} className="blv-khoi">{tong(x)}<DanhSachViet b={x} viet={viet} doi={doiViet} /></section>)
        : (
          <div className={'blv-san' + (tat ? ' tat' : canh ? ' canh' : '')}>
            {xem.map((x) => (
              <div key={x.kv} className="blv-cho">
                {tong(x)}
                <div className="blv-cuon"><div style={tat || !co ? undefined : { width: `${CO[co] * 100}%` }}><div style={tat || !co ? undefined : { zoom: CO[co] }}>
                  <CaiBan b={x} bat={bat} xoay={xoay} gon={tat} viet={viet} bam={bam} danhDau={danhDau} />
                </div></div></div>
                <p className="blv-cua">Phía cửa vào</p>
                {!tat && x.nghi.length > 0 && <p className="blv-nghi">Không để trên bàn vì {d.ngay > d.chot ? 'không còn bán' : `không có doanh thu ${tenXem(d)}`}: {x.nghi.map((y) => `${y.ten} (bán gần nhất ${ddmm(y.cuoi)})`).join(', ')}.</p>}
              </div>))}
            {canh && <div className="blv-canh"><DanhSachViet b={b} viet={viet} doi={doiViet} hep /></div>}
          </div>)}

      <div className="blv-ghi">
        <p>{DON_VI}. Số lớn trên thẻ là doanh thu {sn > 1 ? 'trung bình một ngày ' : ''}bán tại cửa hàng {tenXem(d)}; Chính là hàng chính, Sale là hàng sale{sn > 1 ? `, Cộng là tổng ${sn} ngày` : ''}; đội sale tính riêng. Online là doanh thu TikTok của cửa hàng theo đúng ngày khách đặt, tạm tính, đơn hủy và hoàn về sau sẽ tự trừ lại; ghi riêng, không cộng vào số lớn, gạch ngang là không có. Mũi tên xanh là tăng, đỏ là giảm {soVoi(sn)}.</p>
        <p>Hai thẻ màu dán ở cửa hàng đã mở sale. Thẻ trước ghi phần trăm và ngày mở sale: doanh thu trung bình ngày từ ngày mở sale tới ngày đang xem so với tháng 11, không tính những ngày có đội sale đứng bán ở cửa hàng; xanh lá là tăng, hồng là giảm. Cửa hàng mới, chưa có số cũ thì không ghi phần trăm. Thẻ sau tính theo tồn kho hiện tại: xanh dương là cửa hàng không còn hàng chính (sót tới {SOT} cái lẻ vẫn tính là hết), cam là còn cả hàng chính và hàng sale. Mới mở sale vài ngày thì phần trăm còn thay đổi nhiều, chưa nên kết luận.</p>
        {tat && ds.some((x) => x.nghi.length) && <p>Đội sale không để trên bàn vì {d.ngay > d.chot ? 'không còn bán' : `không có doanh thu ${tenXem(d)}`}: {ds.flatMap((x) => x.nghi.map((y) => `${y.ten.replace(/^Đội sale /, '')} (${x.ten}, bán gần nhất ${ddmm(y.cuoi)})`)).join(', ')}.</p>}
        <p>Thẻ xếp theo doanh thu trung bình ngày từ {ngayVN(d.ky.tu)} đến {ngayVN(d.ky.den)}, ghi ở dòng nhỏ dưới cùng (tổng, chính, sale, online), nên không đổi chỗ khi xem ngày khác. Mốc một tháng 30 ngày là 60.000, 100.000 và 200.000, chia ra một ngày là 2.000, 3.333 và 6.667.{d.sua && !moKy && <button type="button" onClick={() => setMoKy(true)}>Đổi kỳ xếp bàn</button>}</p>
        {moKy && <DoiKy ky={d.ky} chot={d.chot} token={token} baoToast={ctx.baoToast} dong={() => setMoKy(false)} xong={() => { setMoKy(false); setLan((x) => x + 1); }} />}
      </div>
      {hs && <HoSoCuaHang ma={hs} ctx={{ ...ctx, tu: d.tu || d.ngay, den: d.ngay }} dong={() => setHs(null)} />}
    </div>);
}
