// ============================================================================
// NEW - 3.191.0: IN BÁO CÁO HÀNG HÓA CỬA HÀNG (SQL 330: fn_in_ch_ds / fn_in_ch_bc) — menu BÁO CÁO › In báo cáo cửa hàng
//   Chọn nhiều cửa hàng hoặc bấm "In toàn hệ thống" → 1 file PDF A4 để in giấy: lề sát mép (5 mm hai bên, 6 mm trên dưới),
//   mỗi trang có TÊN CỬA HÀNG + "Trang x / y" của riêng cửa hàng đó; in trọn cửa hàng này rồi mới sang cửa hàng kế.
//   Mỗi dòng: hình · mã gộp (mũ bảo hiểm bỏ size, nón vải gộp mọi màu) · tồn tại cửa hàng · bán TB / tháng (CHỈ kỳ chọn,
//   mặc định T10 + T11/2026, kèm TB / ngày) · đã tồn bao lâu · dự kiến bán hết · tồn toàn hệ thống cửa hàng · tồn kho tổng.
//   Xếp từ bán chạy nhất → yếu nhất. File dựng ngay trên máy (src/lib/pdfNhe.js), số liệu lấy theo lô 24 cửa hàng.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel } from '../lib/ui.jsx';
import { IcSearch, IcRefresh, IcAlert, IcIn } from '../lib/icons.jsx';
import { useSap } from '../lib/bao-cao/thanhPhan.jsx';
import { LOC_NGANH, DONG_TRANG, hinhUrl, fmt, f1, ngayVN, dauThang, cuoiThang, soThang, tenKy, dsThang, tbThang, tbNgay, banHet, chuBanHet1, dongIn, soTrangCh } from './inbc/tinh.js';

const LS = 'ns_inbcch_v1';
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };
const ghiLs = (o) => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch { /* bỏ qua */ } };
const laIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const coLon = (b) => (b >= 1048576 ? (b / 1048576).toLocaleString('vi', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
function taiXuong(blob, ten) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = u; a.download = ten; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 120000);
}
const tenThang = (ym) => { const [y, m] = ym.split('-'); return `Tháng ${+m}/${y}`; };
const gioNgay = (s) => { if (!s) return '—'; const d = new Date(s); const h = (x) => String(x).padStart(2, '0'); return `${h(d.getDate())}/${h(d.getMonth() + 1)} ${h(d.getHours())}:${h(d.getMinutes())}`; };
const LO = 24;   // số cửa hàng mỗi lần hỏi máy chủ (giới hạn 3 giây / lệnh)

export default function InBaoCaoCH() {
  const { user, baoToast } = useApp();
  const ls0 = useMemo(docLs, []);
  const [tuTh, setTuTh] = useState('2026-10');     // anh chốt: sức bán CHỈ lấy tháng 10 + 11 — mặc định luôn là 2 tháng này
  const [denTh, setDenTh] = useState('2026-11');
  const [nganh, setNganh] = useState(ls0.nganh || 'non');
  const [gomHet, setGomHet] = useState(ls0.gomHet ?? true);
  const [tachNganh, setTachNganh] = useState(!!ls0.tachNganh);
  const [haiMat, setHaiMat] = useState(!!ls0.haiMat);
  const [q, setQ] = useState('');
  const [kv, setKv] = useState('');
  const [chon, setChon] = useState(() => new Set());
  const [d, setD] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const [lan, setLan] = useState(0);
  const [viec, setViec] = useState(null);   // { buoc, pt, n } → { file, soTrang, … } | { loi }
  const goi = useRef(0);
  const NG = useMemo(() => (LOC_NGANH.find((x) => x[0] === nganh) || LOC_NGANH[0])[2], [nganh]);
  const pTu = dauThang(tuTh), pDen = cuoiThang(denTh), nThang = soThang(tuTh, denTh);

  useEffect(() => { ghiLs({ nganh, gomHet, tachNganh, haiMat }); }, [nganh, gomHet, tachNganh, haiMat]);
  useEffect(() => {
    const l = ++goi.current;
    setDang(true); setLoi('');
    sb.rpc('fn_in_ch_ds', { p_token: user.token, p_tu: pTu, p_den: pDen, p_nganh: NG }).then(({ data, error }) => {
      if (l !== goi.current) return;
      setDang(false);
      if (error) { setLoi(/could not find|does not exist|PGRST202/i.test(error.message || '') ? 'Máy chủ chưa cập nhật phần In báo cáo cửa hàng (SQL 330)' : error.message || 'Không tải được'); return; }
      setD(data);
    });
  }, [pTu, pDen, NG, lan, user.token]);

  const nNgay = d?.so_ngay || 61;
  const nhom = useMemo(() => { const m = new Map(); (d?.nhom || []).forEach((r) => m.set(r[0] + '|' + r[1], { hinh: hinhUrl(r[2]), ton_ht: +r[3] || 0, kho: +r[4] || 0 })); return m; }, [d]);
  const dsKv = useMemo(() => [...new Set((d?.ch || []).map((c) => c.kv).filter(Boolean))].sort(), [d]);
  const tatCa = useMemo(() => (d?.ch || []).map((c) => {
    const dong = c.so_ma + (gomHet ? c.so_het : 0), bh = banHet(c.ton, c.ban, nNgay, nThang);
    return { ...c, kvTen: (c.kv || 'ω') + ' ' + c.ten, dong, trang: soTrangCh(dong), tb: tbThang(c.ban, nThang), tbn: tbNgay(c.ban, nNgay), bh, bhNgay: bh.loai === 'co' ? bh.ngay : bh.loai === 'khong' ? 1e9 : -1 };
  }), [d, gomHet, nNgay, nThang]);
  const loc = useMemo(() => { const k = q.trim().toLowerCase(); return tatCa.filter((c) => (!kv || c.kv === kv) && (!k || `${c.ten} ${c.ma_ch}`.toLowerCase().includes(k))); }, [tatCa, q, kv]);
  const [rows, th] = useSap(loc, { k: 'kvTen', d: 1 });
  const daChon = useMemo(() => tatCa.filter((c) => chon.has(c.ma_ch)), [tatCa, chon]);
  const pham = daChon.length ? daChon : tatCa;
  const T = useMemo(() => pham.reduce((o, c) => ({ dong: o.dong + c.dong, trang: o.trang + c.trang + (haiMat && c.trang % 2 ? 1 : 0), ton: o.ton + c.ton, ban: o.ban + c.ban }), { dong: 0, trang: 0, ton: 0, ban: 0 }), [pham, haiMat]);
  const Tl = useMemo(() => loc.reduce((o, c) => ({ so_ma: o.so_ma + c.so_ma, so_het: o.so_het + c.so_het, trang: o.trang + c.trang, ton: o.ton + c.ton, ban: o.ban + c.ban }), { so_ma: 0, so_het: 0, trang: 0, ton: 0, ban: 0 }), [loc]);
  const locChonHet = loc.length > 0 && loc.every((c) => chon.has(c.ma_ch));
  const doi = (ma) => setChon((s) => { const t = new Set(s); if (t.has(ma)) t.delete(ma); else t.add(ma); return t; });
  const doiLoc = () => setChon((s) => { const t = new Set(s); loc.forEach((c) => (locChonHet ? t.delete(c.ma_ch) : t.add(c.ma_ch))); return t; });
  const thang = useMemo(() => dsThang(d?.nay), [d?.nay]);
  const dangLam = viec && !viec.file && !viec.loi;

  // ===== Dựng file PDF cho các cửa hàng trong tập `ma` =====
  const xuat = async (ma, kieu) => {
    if (!d || dangLam) return;
    const ph = (d.ch || []).filter((c) => ma.has(c.ma_ch));   // thứ tự in: khu vực → tên cửa hàng
    if (!ph.length) { baoToast('Chưa chọn cửa hàng nào'); return; }
    const lanXuat = Date.now();
    setViec({ lan: lanXuat, buoc: 'Đang lấy số liệu…', pt: 0.02, n: ph.length, ma, kieu });
    const bao = (buoc, pt) => setViec((v) => (v && v.lan === lanXuat && !v.file && !v.loi ? { ...v, buoc, pt } : v));
    try {
      // 1) số liệu từng cửa hàng — theo lô, 3 lô cùng lúc, mỗi lô thử lại 1 lần nếu máy chủ bận
      const lo = []; for (let i = 0; i < ph.length; i += LO) lo.push(ph.slice(i, i + LO).map((c) => c.ma_ch));
      const kq = {}; let xong = 0, vt = 0;
      const hoi = async (l) => {
        for (let lanThu = 0; ; lanThu++) {
          const { data, error } = await sb.rpc('fn_in_ch_bc', { p_token: user.token, p_ch: l, p_tu: pTu, p_den: pDen, p_nganh: NG, p_nhap_tu: d.nhap_tu || null });
          if (!error) return data;
          if (lanThu >= 1) throw new Error(error.message || 'Máy chủ không trả số liệu');
          await new Promise((ok) => setTimeout(ok, 800));
        }
      };
      const tho = async () => { while (vt < lo.length) { const l = lo[vt++]; const data = await hoi(l); Object.assign(kq, data?.ch || {}); xong += l.length; bao(`Đang lấy số liệu… ${xong} / ${ph.length} cửa hàng`, 0.02 + 0.23 * (xong / ph.length)); } };
      await Promise.all(Array.from({ length: Math.min(3, lo.length) }, tho));
      const ds = ph.map((c) => ({ ma_ch: c.ma_ch, ten: c.ten, kv: c.kv, dong: dongIn(kq[c.ma_ch], { gomHet, tachNganh }) }));
      // 2) hình thu nhỏ (lần đầu phải tải, lần sau có sẵn trong máy)
      const duong = new Set();
      ds.forEach((c) => c.dong.forEach((r) => { const n = nhom.get(r.ng + '|' + r.ma); if (n?.hinh) duong.add(n.hinh); }));
      const { taiHinh } = await import('./inbc/hinh.js');
      const anh = await taiHinh([...duong], (x, t, moi) => bao(moi > 0 ? `Đang tải hình… ${fmt(x)} / ${fmt(t)}${moi > 60 ? ' — lần đầu hơi lâu, lần sau có sẵn' : ''}` : 'Đang nạp hình…', 0.25 + 0.4 * (t ? x / t : 1)));
      // 3) dựng PDF
      bao('Đang dựng trang…', 0.66);
      const { taoPdfCuaHang } = await import('./inbc/pdf.js');
      const homNay = new Date(), h2 = (x) => String(x).padStart(2, '0');
      const kqPdf = await taoPdfCuaHang({ ds, nhom, anh, bao: (b, p) => bao(b, 0.65 + 0.35 * p),
        tt: { soNgay: nNgay, soThang: nThang, kyTen: tenKy(tuTh, denTh), nhapTu: d.nhap_tu, tonLuc: gioNgay(d.ton_luc), haiMat,
          inLuc: `${h2(homNay.getDate())}/${h2(homNay.getMonth() + 1)}/${homNay.getFullYear()}`, khoTong: (d.kho_tong || []).join(' + ') } });
      const ngayFile = `${homNay.getFullYear()}${h2(homNay.getMonth() + 1)}${h2(homNay.getDate())}`;
      const ten = ph.length === 1 ? `Bao_cao_hang_hoa_${ph[0].ma_ch}_${ngayFile}.pdf`
        : kieu === 'tat' ? `Bao_cao_hang_hoa_toan_he_thong_${ph.length}CH_${ngayFile}.pdf` : `Bao_cao_hang_hoa_${ph.length}_cua_hang_${ngayFile}.pdf`;
      setViec((v) => (v && v.lan === lanXuat ? { ...v, buoc: 'Xong', file: { blob: kqPdf.blob, ten }, soTrang: kqPdf.soTrang, soDong: kqPdf.soDong, thieuHinh: kqPdf.thieuHinh, soHinh: kqPdf.soHinh } : v));
      if (!laIos()) taiXuong(kqPdf.blob, ten);
    } catch (e) {
      setViec((v) => (v && v.lan === lanXuat ? { ...v, loi: e?.message || String(e) } : v));
    }
  };
  const luu = async () => {
    const f = viec?.file; if (!f) return;
    if (laIos() && navigator.canShare) {
      const file = new File([f.blob], f.ten, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: f.ten }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    }
    taiXuong(f.blob, f.ten);
  };
  const xem = () => { const f = viec?.file; if (!f) return; const u = URL.createObjectURL(f.blob); window.open(u, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(u), 300000); };

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>In báo cáo cửa hàng</h1>
          <div className="sub">Báo cáo hàng hóa từng cửa hàng để in giấy A4: hình, mã gộp, tồn, sức bán TB tháng, đã tồn bao lâu, dự kiến bán hết, tồn toàn hệ thống và kho tổng — mã bán chạy nhất in trước.</div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang noi" disabled={!d || dangLam || !tatCa.length} onClick={() => xuat(new Set(tatCa.map((c) => c.ma_ch)), 'tat')} title="1 file PDF đủ mọi cửa hàng, in trọn từng cửa hàng">
            <IcIn /> In toàn hệ thống{d ? ` · ${fmt(tatCa.length)} cửa hàng` : ''}</button>
          <button className="dh-nut-trang" disabled={!d || dangLam || !daChon.length} onClick={() => xuat(new Set(chon), 'chon')}>
            <IcIn /> {daChon.length ? `In ${fmt(daChon.length)} cửa hàng đã chọn` : 'In cửa hàng đã chọn'}</button>
          <button className="dh-nut-trang vuong" onClick={() => setLan((x) => x + 1)} disabled={dang} title="Tải lại"><IcRefresh /></button>
        </div>
      </div>

      <div className="odn tts bo ibc">
        <div className="odn-loc">
          <label className="odn-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm cửa hàng theo tên hoặc mã…" /></label>
          <Sel value={kv} onChange={setKv} placeholder="Khu vực"
            options={[{ value: '', label: 'Mọi khu vực' }, ...dsKv.map((k) => ({ value: k, label: k, sub: `${tatCa.filter((c) => c.kv === k).length} cửa hàng` }))]} />
          <Sel value={nganh} onChange={setNganh} options={LOC_NGANH.map(([k, t]) => ({ value: k, label: t }))} />
          <span className="ibc-ky">
            <small>Sức bán tính theo</small>
            <Sel value={tuTh} onChange={(v) => { setTuTh(v); if (v > denTh) setDenTh(v); }} options={thang.map((m) => ({ value: m, label: tenThang(m) }))} />
            <small>đến</small>
            <Sel value={denTh} onChange={(v) => { setDenTh(v); if (v < tuTh) setTuTh(v); }} options={thang.map((m) => ({ value: m, label: tenThang(m) }))} />
          </span>
        </div>
        <div className="tts-nhanh ibc-tuy">
          <button className={gomHet ? 'on' : ''} onClick={() => setGomHet((x) => !x)} title="In cả những mã cửa hàng đã hết hàng nhưng có bán trong kỳ (để biết mã bán được mà đang trống)">In cả mã đã hết hàng còn bán</button>
          <button className={tachNganh ? 'on' : ''} onClick={() => setTachNganh((x) => !x)} title="Tắt: xếp chung mọi mã theo sức bán. Bật: in hết mũ bảo hiểm rồi mới tới nón vải, mỗi ngành vẫn xếp bán chạy trước">Tách mũ bảo hiểm / nón vải</button>
          <button className={haiMat ? 'on' : ''} onClick={() => setHaiMat((x) => !x)} title="In 2 mặt giấy: chèn trang trắng để mỗi cửa hàng luôn bắt đầu ở tờ mới, chia về cửa hàng không bị dính nhau">In 2 mặt · mỗi cửa hàng sang tờ mới</button>
          {chon.size > 0 && <button onClick={() => setChon(new Set())}>Bỏ chọn {fmt(chon.size)} cửa hàng</button>}
          {d && <span className="odn-phu">Bán TB = {tenKy(tuTh, denTh)}{nThang > 1 ? ` chia ${nThang}` : ''} · tồn cập nhật {gioNgay(d.ton_luc)}{dang ? ' · đang tải…' : ''}</span>}
        </div>

        {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

        <div className="odn-kpi ibc-kpi">
          <div className="odn-k"><span>Cửa hàng sẽ in</span><b>{d ? fmt(pham.length) : '…'}</b><em>{daChon.length ? `đã chọn / ${fmt(tatCa.length)} cửa hàng` : 'chưa chọn riêng — toàn hệ thống'}</em></div>
          <div className="odn-k"><span>Số trang A4</span><b>{d ? fmt(T.trang + (pham.length > 1 ? Math.ceil((pham.length + 1) / 62) : 0)) : '…'}</b><em>{DONG_TRANG} mã / trang · TB {d && pham.length ? f1(T.trang / pham.length) : '—'} trang / cửa hàng</em></div>
          <div className="odn-k"><span>Dòng in (mã gộp)</span><b>{d ? fmt(T.dong) : '…'}</b><em>{fmt(nhom.size)} mã khác nhau toàn hệ thống</em></div>
          <div className="odn-k"><span>Tồn tại cửa hàng</span><b>{d ? fmt(T.ton) : '…'}</b><em>cái · TB {d && pham.length ? fmt(T.ton / pham.length) : '—'} / cửa hàng</em></div>
          <div className="odn-k"><span>Bán TB / tháng</span><b>{d ? fmt(tbThang(T.ban, nThang)) : '…'}</b><em>TB {d ? fmt(tbNgay(T.ban, nNgay)) : '—'} cái / ngày · bán hết sau {d ? chuBanHet1(banHet(T.ton, T.ban, nNgay, nThang)) : '—'}</em></div>
        </div>

        <div className="odn-bang-khung">
          <table className="odn-bang ibc-bang">
            <thead><tr>
              <th className="g ibc-o" onClick={doiLoc} title={locChonHet ? 'Bỏ chọn các cửa hàng đang hiện' : 'Chọn tất cả cửa hàng đang hiện'}><i className={'ibc-tick' + (locChonHet ? ' on' : '')} /></th>
              {th('ten', 'Cửa hàng')}{th('kvTen', 'Khu vực')}{th('so_ma', 'Mã có hàng', 'g')}{th('ton', 'Tồn (cái)', 'g')}{th('tb', 'Bán TB / tháng', 'g')}
              {th('tbn', 'TB / ngày', 'g')}{th('bhNgay', 'Bán hết sau', 'g')}{th('so_het', 'Mã hết còn bán', 'g')}{th('trang', 'Số trang', 'g')}<th className="g">In riêng</th>
            </tr></thead>
            <tbody>
              {!rows.length && <tr><td colSpan={11} className="odn-trong">{dang ? 'Đang tải…' : d ? 'Không có cửa hàng nào khớp' : ''}</td></tr>}
              {rows.map((c) => (
                <tr key={c.ma_ch} className={chon.has(c.ma_ch) ? 'ibc-chon' : ''} onClick={() => doi(c.ma_ch)} title="Bấm để chọn / bỏ chọn in">
                  <td className="g ibc-o"><i className={'ibc-tick' + (chon.has(c.ma_ch) ? ' on' : '')} /></td>
                  <td><b>{c.ten}</b><small className="ibc-phu">{c.ma_ch}</small></td>
                  <td>{c.kv || '—'}</td>
                  <td className="g">{fmt(c.so_ma)}</td>
                  <td className="g"><b>{fmt(c.ton)}</b></td>
                  <td className="g"><b>{fmt(c.tb)}</b></td>
                  <td className="g">{f1(c.tbn)}</td>
                  <td className="g">{c.bh.loai === 'co' ? <span className={'odn-chip ' + (c.bh.thang >= 6 ? 'do' : c.bh.thang >= 3 ? 'vang' : 'ok')}>{chuBanHet1(c.bh)}</span> : c.bh.loai === 'khong' ? <span className="odn-chip do">Không bán</span> : '—'}</td>
                  <td className="g">{fmt(c.so_het)}</td>
                  <td className="g">{fmt(c.trang)}</td>
                  <td className="g"><button className="odn-nut-phu ibc-in1" disabled={dangLam} onClick={(e) => { e.stopPropagation(); xuat(new Set([c.ma_ch]), 'mot'); }} title={`Chỉ in ${c.ten}`}><IcIn /> In</button></td>
                </tr>
              ))}
            </tbody>
            {d && <tfoot><tr>
              <td /><td colSpan={2}><b>Tổng {fmt(loc.length)} cửa hàng</b>{chon.size ? ` · đã chọn ${fmt(daChon.length)}` : ''}</td>
              <td className="g">{fmt(Tl.so_ma)}</td><td className="g"><b>{fmt(Tl.ton)}</b></td><td className="g"><b>{fmt(tbThang(Tl.ban, nThang))}</b></td>
              <td className="g">{fmt(tbNgay(Tl.ban, nNgay))}</td><td className="g">{chuBanHet1(banHet(Tl.ton, Tl.ban, nNgay, nThang))}</td>
              <td className="g">{fmt(Tl.so_het)}</td><td className="g">{fmt(Tl.trang)}</td><td />
            </tr></tfoot>}
          </table>
        </div>
        {d && <p className="ibc-ghi">
          Mã gộp: mũ bảo hiểm bỏ size (NS008ATG-XM156), nón vải gộp mọi màu (MC029A). Bán TB / tháng chỉ tính {tenKy(tuTh, denTh)}, đã trừ hàng trả.
          Đã tồn = tuổi bình quân của hàng đang có, tính theo các lần cửa hàng nhận hàng từ {ngayVN(d.nhap_tu)} (nhập trước – xuất trước); hàng nhận trước ngày đó ghi dấu +.
          Tồn hệ thống = mọi cửa hàng + điểm bán. Kho tổng = {(d.kho_tong || []).join(' + ')}.
        </p>}
      </div>

      {viec && createPortal(
        <div className="modal-nen" onClick={() => !dangLam && setViec(null)}>
          <div className="modal-hop xuat-hop" role="dialog" aria-label="In báo cáo cửa hàng" onClick={(e) => e.stopPropagation()}>
            <div className="modal-dau"><b>In báo cáo · {viec.n === 1 ? '1 cửa hàng' : `${fmt(viec.n)} cửa hàng`}</b>
              <button className="modal-x" onClick={() => setViec(null)} disabled={dangLam} aria-label="Đóng">✕</button></div>
            <div className="modal-than">
              <div className={'xuat-the' + (viec.loi ? ' loi' : viec.file ? ' xong' : '')}>
                <span className="xuat-ic lon pdf"><IcIn /></span>
                <div className="xuat-the-than">
                  {viec.loi ? (<><b>Chưa dựng được file</b><span className="xuat-loi">{viec.loi}</span></>)
                    : viec.file ? (<><b title={viec.file.ten}>{viec.file.ten}</b>
                      <span>{fmt(viec.soTrang)} trang A4 · {fmt(viec.soDong)} dòng · {coLon(viec.file.blob.size)}{viec.thieuHinh ? ` · ${fmt(viec.thieuHinh)} / ${fmt(viec.soHinh)} mã chưa có hình` : ''}</span>
                      <span>{laIos() ? 'Bấm Lưu / Chia sẻ để in (AirPrint), cất vào Tệp hoặc gửi Zalo.' : 'Đã tải về thư mục Tải xuống — mở file rồi in khổ A4, tỉ lệ 100%. Máy in nào cắt mất mép thì chọn "Vừa trang".'}</span></>)
                      : (<><b>{viec.buoc}</b><div className="xuat-thanh"><i style={{ width: Math.max(4, Math.round((viec.pt || 0) * 100)) + '%' }} /></div></>)}
                </div>
              </div>
              <div className="xuat-nut-ds">
                {viec.loi && <button className="btn btn-ai" onClick={() => xuat(viec.ma, viec.kieu)}>Thử lại</button>}
                {viec.file && <button className="btn btn-ai" onClick={luu}>{laIos() ? 'Lưu / Chia sẻ' : 'Tải lại'}</button>}
                {viec.file && <button className="odn-nut-phu" onClick={xem}>Xem</button>}
                {!dangLam && <button className="odn-nut-phu" onClick={() => setViec(null)}>Đóng</button>}
              </div>
            </div>
          </div>
        </div>, document.body)}
    </>
  );
}
