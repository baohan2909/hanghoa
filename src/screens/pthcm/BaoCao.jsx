// NEW - 3.240.0: thẻ "Báo cáo" — Phân tích khu vực (SQL 389, Edge pt-bao-cao)
// Tạo báo cáo NGÀY (1 ngày chốt) hoặc TUẦN (7 ngày tới ngày chốt) → số liệu chốt cứng lưu ở pt_bc → sửa nhận định → xem / tải PDF A4
// → "Duyệt" hoặc "Duyệt và gửi" (tin nhận định + tệp PDF sang nhóm Telegram Ban Thư ký). Lịch sử 60 báo cáo gần nhất.
import { useEffect, useMemo, useState } from 'react';
import { Sel, DateBox } from '../../lib/ui.jsx';
import { SUPABASE_URL, SUPABASE_ANON } from '../../config.js';
import { goiPt, useTaiPt, fmt, trieu, ptLech, ngayVN, ddmm, congNgay, n0, MAU, NHOM_CH, thuCua, kvTen, tenGon } from './chung.js';
import './bc/bc.css';

const TT = { nhap: ['Bản nháp', 'xam'], da_duyet: ['Đã duyệt', 'teal'], da_gui: ['Đã gửi', 'tang'] };
const kyNgan = (b) => (b.tu === b.den ? ngayVN(b.den) : ddmm(b.tu) + ' – ' + ngayVN(b.den));
const laIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function dungPdf(b, user) {
  const [{ docBaoCao, tenTep }, { taoPdfBlob }] = await Promise.all([import('./bc/pdfBaoCao.js'), import('../../lib/bao-cao/pdf.js')]);
  const blob = await taoPdfBlob(docBaoCao(b, { nguoi: user.ten || user.ma_dang_nhap || '', luc: new Date().toLocaleString('vi-VN') }));
  return { blob, ten: tenTep(b) };
}
function taiVe({ blob, ten }) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = u; a.download = ten; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 120000);
}

export default function BaoCao({ ctx }) {
  const { user, kv, baoToast, homQua } = ctx;
  const admin = user.vai_tro === 'ADMIN';
  const ql = !!ctx.ql;   // NEW - SQL 399: Duyệt / Duyệt và gửi: Điều phối / Quản trị · tài khoản xem (XEM_BAN): tạo, sửa bản nháp, xem / in PDF
  const [kieu, setKieu] = useState('ngay');
  const [den, setDen] = useState(homQua);
  const [lanDs, setLanDs] = useState(0);
  const ds = useTaiPt(true, 'fn_pt_bc_ds', { p_token: user.token, p_kv: kv }, kv + '|' + lanDs + '|' + ctx.lan);
  const [chonId, setChonId] = useState(null);
  const [bc, setBc] = useState(null);
  const [nd, setNd] = useState('');
  const [dang, setDang] = useState('');      // việc đang chạy: tao | luu | pdf | in | duyet | gui
  const [hoiGui, setHoiGui] = useState(false);

  const dsBc = ds.d?.ds || [];
  const cfg = ds.d?.cfg?.dich || {};
  useEffect(() => { if (chonId == null && dsBc.length) setChonId(dsBc[0].id); }, [dsBc.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (chonId == null) { setBc(null); return; }
    let huy = false;
    goiPt('fn_pt_bc_xem', { p_token: user.token, p_id: chonId }).then((d) => { if (!huy) { setBc(d); setNd(d?.nhan_dinh || ''); setHoiGui(false); } })
      .catch((e) => !huy && baoToast(e.message));
    return () => { huy = true; };
  }, [chonId]);   // eslint-disable-line react-hooks/exhaustive-deps

  const daSua = bc && nd !== (bc.nhan_dinh || '');
  const khoaNd = !!bc && !ql && bc.trang_thai !== 'nhap';   // NEW - SQL 399: bản đã duyệt chỉ Điều phối / Quản trị sửa
  const chay = async (viec, f) => { if (dang) return; setDang(viec); try { await f(); } catch (e) { baoToast(e?.message || String(e)); } finally { setDang(''); } };

  const tao = () => chay('tao', async () => {
    const d = await goiPt('fn_pt_bc_tao', { p_token: user.token, p_kv: kv, p_kieu: kieu, p_den: den });
    setBc(d); setNd(d.nhan_dinh || ''); setChonId(d.id); setLanDs((x) => x + 1);
    baoToast(`Đã tạo báo cáo ${kieu === 'tuan' ? 'tuần' : 'ngày'} ${kyNgan(d)}`);
  });
  const luuNd = async () => {
    const d = await goiPt('fn_pt_bc_luu', { p_token: user.token, p_id: bc.id, p_nhan_dinh: nd });
    setBc(d); return d;
  };
  const luu = () => chay('luu', async () => { await luuNd(); baoToast('Đã lưu nhận định'); });
  const taiPdf = () => chay('pdf', async () => {
    const b = daSua ? await luuNd() : bc;
    const f = await dungPdf(b, user);
    if (laIos() && navigator.canShare) {
      const file = new File([f.blob], f.ten, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: f.ten }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    }
    taiVe(f);
  });
  const xemIn = () => chay('in', async () => {
    const b = daSua ? await luuNd() : bc;
    const f = await dungPdf(b, user);
    const u = URL.createObjectURL(f.blob);
    window.open(u, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(u), 300000);
  });
  const duyet = () => chay('duyet', async () => {
    if (daSua) await luuNd();
    const d = await goiPt('fn_pt_bc_duyet', { p_token: user.token, p_id: bc.id, p_gui: false });
    setBc(d); setLanDs((x) => x + 1); baoToast('Đã duyệt báo cáo');
  });
  const gui = () => chay('gui', async () => {
    setHoiGui(false);
    const b = daSua ? await luuNd() : bc;
    const f = await dungPdf({ ...b, trang_thai: 'da_duyet', nguoi_duyet: b.nguoi_duyet || user.ma_dang_nhap, duyet_luc: b.duyet_luc || new Date().toISOString() }, user);
    const fd = new FormData();
    fd.append('token', user.token); fd.append('id', String(b.id)); fd.append('ten', f.ten);
    fd.append('pdf', new File([f.blob], f.ten, { type: 'application/pdf' }));
    const r = await fetch(SUPABASE_URL + '/functions/v1/pt-bao-cao', { method: 'POST', headers: { apikey: SUPABASE_ANON }, body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.loi || 'Không gửi được báo cáo');
    const d = await goiPt('fn_pt_bc_xem', { p_token: user.token, p_id: b.id });
    setBc(d); setLanDs((x) => x + 1);
    baoToast(`Đã gửi báo cáo sang nhóm ${j.nhom}${j.canh_bao ? ' (có cảnh báo: ' + j.canh_bao + ')' : ''}`);
  });
  const doiNhom = (chat) => chay('cfg', async () => {
    const n = (ds.d?.nhom || []).find((x) => x.chat === chat);
    await goiPt('fn_pt_bc_cfg_luu', { p_token: user.token, p_chat: chat, p_ten: n?.ten || chat });
    setLanDs((x) => x + 1); baoToast('Đã đổi nhóm nhận báo cáo: ' + (n?.ten || chat));
  });

  const nhomOpt = useMemo(() => {
    const a = (ds.d?.nhom || []).map((x) => ({ value: x.chat, label: x.ten, sub: x.chat }));
    if (cfg.chat && !a.some((x) => x.value === cfg.chat)) a.unshift({ value: cfg.chat, label: cfg.ten || cfg.chat, sub: cfg.chat });
    return a;
  }, [ds.d]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="ptbc">
      <aside className="ptbc-trai">
        <section className="pt-the ptbc-tao" aria-label="Tạo báo cáo">
          <div className="pt-the-dau"><h2>Tạo báo cáo mới</h2></div>
          <div className="sc5-ky" role="group" aria-label="Loại báo cáo">
            <button className={kieu === 'ngay' ? 'on' : ''} onClick={() => setKieu('ngay')}>Báo cáo ngày</button>
            <button className={kieu === 'tuan' ? 'on' : ''} onClick={() => setKieu('tuan')}>Báo cáo tuần</button>
          </div>
          <DateBox label="Ngày chốt" value={den} max={homQua} onChange={(v) => v && setDen(v > homQua ? homQua : v)} />
          <p className="ptbc-mo">Khu vực {ctx.tenKv || kvTen(kv)} · {kieu === 'tuan' ? `7 ngày ${ddmm(congNgay(den, -6))} – ${ngayVN(den)}` : `Ngày ${ngayVN(den)} (${thuCua(den)})`} · so với TB/ngày tháng 11 · số liệu được chốt lúc tạo.</p>
          <button className="btn btn-ai odn-nut-chinh ptbc-nut-lon" disabled={!!dang} onClick={tao}>{dang === 'tao' ? 'Đang tổng hợp…' : 'Tạo báo cáo'}</button>
          <div className="ptbc-nhan">
            <span>Gửi tới nhóm Telegram</span>
            {admin && nhomOpt.length > 0
              ? <Sel value={cfg.chat || ''} onChange={doiNhom} options={nhomOpt} timKiem />
              : <b>{cfg.ten || cfg.chat || 'Chưa cấu hình'}</b>}
          </div>
        </section>

        <section className="pt-the ptbc-ls" aria-label="Lịch sử báo cáo">
          <div className="pt-the-dau"><h2>Lịch sử</h2><span>{fmt(dsBc.length)} báo cáo</span></div>
          {ds.loi && <div className="odn-bao do">{ds.loi}</div>}
          {!ds.loi && !dsBc.length && !ds.dang && <p className="ptbc-mo">Chưa có báo cáo nào. Chọn loại, ngày chốt rồi bấm "Tạo báo cáo".</p>}
          <ul className="ptbc-ds">
            {dsBc.map((b) => (
              <li key={b.id}>
                <button className={chonId === b.id ? 'on' : ''} onClick={() => setChonId(b.id)}>
                  <span className="ptbc-ds-dau"><b>{b.kieu === 'tuan' ? 'Tuần' : 'Ngày'} {kyNgan(b)}</b><em className={'pt-chip ' + TT[b.trang_thai][1]}>{TT[b.trang_thai][0]}</em></span>
                  <span className="ptbc-ds-phu">{trieu(b.dt_ngay)} tr/ngày · tạo {new Date(b.tao_luc).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })} · {b.nguoi_tao}</span>
                </button>
              </li>))}
          </ul>
        </section>
      </aside>

      <section className="ptbc-phai" aria-label="Xem trước báo cáo">
        {!bc && <div className="pt-xd"><b>Chưa chọn báo cáo</b><span>Tạo báo cáo mới hoặc chọn trong lịch sử để xem trước.</span></div>}
        {bc && <>
          <div className="ptbc-thanh">
            <div className="ptbc-thanh-chu">
              <b>Báo cáo {bc.kieu === 'tuan' ? 'tuần' : 'ngày'} · {kyNgan(bc)}</b>
              <span className={'pt-chip ' + TT[bc.trang_thai][1]}>{TT[bc.trang_thai][0]}</span>
              {bc.gui_luc && <small>gửi {bc.gui_tg} lúc {new Date(bc.gui_luc).toLocaleString('vi-VN')}</small>}
            </div>
            <div className="ptbc-thanh-nut">
              {!khoaNd && <button className="btn btn-ghost" disabled={!!dang || !daSua} onClick={luu}>{dang === 'luu' ? 'Đang lưu…' : 'Lưu nhận định'}</button>}
              <button className="btn btn-ghost" disabled={!!dang} onClick={xemIn}>{dang === 'in' ? 'Đang dựng…' : 'Xem và in'}</button>
              <button className="btn btn-ghost" disabled={!!dang} onClick={taiPdf}>{dang === 'pdf' ? 'Đang dựng…' : 'Tải PDF'}</button>
              {ql && bc.trang_thai === 'nhap' && <button className="btn btn-ghost" disabled={!!dang} onClick={duyet}>{dang === 'duyet' ? 'Đang duyệt…' : 'Duyệt'}</button>}
              {ql && <button className="btn btn-ai odn-nut-chinh" disabled={!!dang || !cfg.chat} onClick={() => setHoiGui(true)}>
                {dang === 'gui' ? 'Đang gửi…' : bc.trang_thai === 'da_gui' ? 'Gửi lại' : 'Duyệt và gửi'}</button>}
            </div>
          </div>
          {hoiGui && (
            <div className="ptbc-hoi" role="alertdialog" aria-label="Xác nhận gửi">
              <span>Gửi nhận định và tệp PDF báo cáo {kyNgan(bc)} · khu vực {kvTen(bc.kv)} sang nhóm Telegram <b>{cfg.ten || cfg.chat}</b>?</span>
              <div><button className="btn btn-ghost" onClick={() => setHoiGui(false)}>Huỷ</button>
                <button className="btn btn-ai odn-nut-chinh" onClick={gui}>Gửi ngay</button></div>
            </div>)}
          {!ql && <p className="ptbc-mo">Duyệt và gửi báo cáo sang nhóm Telegram do Điều phối / Quản trị thực hiện.{khoaNd ? ' Báo cáo đã duyệt — nhận định chỉ xem.' : ''}</p>}
          <XemTruoc bc={bc} nd={nd} setNd={setNd} khoa={khoaNd} />
        </>}
      </section>
    </div>
  );
}

// Bản xem trước trên màn — cùng số với PDF (đọc từ du_lieu đã chốt)
function XemTruoc({ bc, nd, setNd, khoa }) {
  const v = bc.du_lieu || {};
  const t = v.tong || {};
  const cc = v.co_cau || {};
  const nN = n0(v.so_ngay) || 1;
  const [sx, setSx] = useState({ k: 'dt_ngay', tang: false });
  const phan = [
    ['Mũ bảo hiểm chính', cc.bh_c, MAU.bhC], ['Mũ bảo hiểm sale', cc.bh_s, MAU.bhS],
    ['Nón vải chính', cc.nv_c, MAU.nvC], ['Nón vải sale', cc.nv_s, MAU.nvS],
  ];
  const tongCc = phan.reduce((s, p) => s + n0(p[1]?.dt), 0);
  const ch = useMemo(() => {
    const a = [...(v.ch || [])].map((c) => ({ ...c, lech: n0(c.t11_ngay) > 0 ? n0(c.dt_ngay) / n0(c.t11_ngay) - 1 : null }));
    const g = (c) => (sx.k === 'ten' ? c.ten : sx.k === 'lech' ? (c.lech ?? -9) : n0(c[sx.k]));
    a.sort((x, y) => { const p = g(x), q = g(y); const r = typeof p === 'string' ? p.localeCompare(q, 'vi') : p - q; return sx.tang ? r : -r; });
    return a;
  }, [bc.id, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const tongCh = ch.reduce((s, c) => s + n0(c.dt_ngay), 0);
  const tongT11 = ch.reduce((s, c) => s + n0(c.t11_ngay), 0);
  const maxDt = Math.max(1, ...ch.map((c) => n0(c.dt_ngay)));
  const dau = (k, chu, cls = '') => (
    <th className={cls} aria-sort={sx.k === k ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => setSx((s) => ({ k, tang: s.k === k ? !s.tang : k === 'ten' }))}>{chu}{sx.k === k ? (sx.tang ? ' ▲' : ' ▼') : ''}</button>
    </th>);
  const lop = (a, b) => { const x = n0(b) > 0 ? n0(a) / n0(b) - 1 : 0; return x > 0.005 ? 'pt-tang' : x < -0.005 ? 'pt-giam' : ''; };
  const chuoi = v.chuoi || [];
  const maxC = Math.max(1, ...chuoi.map((c) => n0(c.dt)), n0(t.t11_ngay));

  return (
    <article className="ptbc-giay">
      <header className="ptbc-giay-dau">
        <small>NÓN SƠN · PHÂN TÍCH KHU VỰC</small>
        <h3>Báo cáo {bc.kieu === 'tuan' ? 'tuần' : 'ngày'} · {kvTen(bc.kv)}</h3>
        <span>{kyNgan(bc)} · so với TB/ngày tháng 11 · {fmt(v.so_ch)} cửa hàng · số bán đến {ngayVN(v.ngay_moi)}</span>
      </header>

      <div className="ptbc-kpi">
        {[
          ['Doanh thu TB/ngày', trieu(t.dt_ngay) + ' tr', ptLech(t.dt_ngay, t.t11_ngay), lop(t.dt_ngay, t.t11_ngay), `T11: ${trieu(t.t11_ngay)} tr`],
          ['Số đơn TB/ngày', fmt(t.don_ngay), ptLech(t.don_ngay, t.t11_don_ngay), lop(t.don_ngay, t.t11_don_ngay), `T11: ${fmt(t.t11_don_ngay)}`],
          ['Giá trị TB/hóa đơn', fmt(n0(t.gtri_don) / 1000) + 'k', ptLech(t.gtri_don, t.t11_gtri_don), lop(t.gtri_don, t.t11_gtri_don), `T11: ${fmt(n0(t.t11_gtri_don) / 1000)}k`],
          ['Giá bán TB/sản phẩm', fmt(n0(t.gia_sp) / 1000) + 'k', '', '', `${fmt(t.sp_don, 2)} sản phẩm/hóa đơn`],
        ].map(([ten, so, l, c, phu]) => (
          <div key={ten} className="ptbc-k"><span>{ten}</span><b>{so}</b><small>{l && <em className={c}>{l}</em>} {phu}</small></div>))}
      </div>

      <label className="ptbc-nd">
        <span>Nhận định {khoa ? '(chỉ xem)' : bc.trang_thai === 'da_gui' ? '(đã gửi — sửa và bấm Gửi lại nếu cần)' : '(sửa trực tiếp, mỗi dòng một ý)'}</span>
        <textarea value={nd} readOnly={khoa} onChange={(e) => setNd(e.target.value)} rows={Math.min(16, Math.max(6, nd.split('\n').length + 1))} />
      </label>

      <div className="ptbc-hai">
        <div>
          <h4>Cơ cấu doanh thu <small>TB/ngày</small></h4>
          <div className="ptbc-thanh-tt">{phan.map(([ten, x, m]) => n0(x?.dt) > 0 && <i key={ten} style={{ flex: n0(x.dt), background: m }} title={ten} />)}</div>
          <table className="ptbc-bang">
            <thead><tr><th>Nhóm hàng</th><th className="so">Doanh thu (tr)</th><th className="so">Số lượng</th><th className="so">Tỷ trọng</th></tr></thead>
            <tbody>{phan.map(([ten, x, m]) => (
              <tr key={ten}><td><i className="ptbc-cham" style={{ background: m }} />{ten}</td><td className="tien">{trieu(n0(x?.dt) / nN, 2)}</td>
                <td className="so">{fmt(n0(x?.sl) / nN, 1)}</td><td className="so">{tongCc ? fmt((n0(x?.dt) / tongCc) * 100, 1) + '%' : '—'}</td></tr>))}</tbody>
            <tfoot><tr><td>Tổng</td><td className="tien">{trieu(tongCc / nN, 2)}</td><td className="so">{fmt(phan.reduce((s, p) => s + n0(p[1]?.sl), 0) / nN, 1)}</td><td className="so">100%</td></tr></tfoot>
          </table>
          <p className="ptbc-mo">Phụ kiện (tính riêng): {trieu(n0(cc.pk?.dt) / nN, 2)} triệu đ/ngày</p>
        </div>
        <div>
          <h4>Diễn biến 14 ngày <small>doanh thu/ngày · vạch vàng = TB tháng 11</small></h4>
          <div className="ptbc-cot" role="img" aria-label="Doanh thu 14 ngày">
            <i className="ptbc-moc" style={{ bottom: (n0(t.t11_ngay) / maxC) * 100 + '%' }} />
            {chuoi.map((c) => (
              <div key={c.ngay} title={`${thuCua(c.ngay)} ${ddmm(c.ngay)}: ${trieu(c.dt)} tr · ${fmt(c.don)} đơn`}>
                <i style={{ height: (n0(c.dt) / maxC) * 100 + '%', background: c.ngay >= bc.tu && c.ngay <= bc.den ? MAU.tealDam : '#BFD9D6' }} />
                <span>{ddmm(c.ngay).slice(0, 2)}</span>
              </div>))}
          </div>
        </div>
      </div>

      {(v.bien_dong || []).length > 0 && <>
        <h4>Biến động bất thường ngày {ngayVN(bc.den)} <small>so với TB 4 tuần cùng thứ</small></h4>
        <div className="ptbc-chip">{v.bien_dong.map((x) => (
          <span key={x.ma} className={'pt-chip ' + (x.loai === 'tang_manh' ? 'tang' : 'giam')}>{tenGon(x.ten)} {n0(x.pt) > 0 ? '+' : '−'}{fmt(Math.abs(n0(x.pt)))}%</span>))}</div>
      </>}

      <h4>Doanh thu từng cửa hàng <small>{ch.length} cửa hàng · TB/ngày · bấm tiêu đề cột để sắp xếp</small></h4>
      <div className="ptbc-cuon">
        <table className="ptbc-bang ptbc-ch">
          <thead><tr><th className="so">#</th>{dau('ten', 'Cửa hàng')}<th className="so">Nhóm</th>{dau('dt_ngay', 'Doanh thu (tr)', 'so')}<th aria-hidden="true" />{dau('t11_ngay', 'TB tháng 11 (tr)', 'so')}{dau('lech', 'So T11', 'so')}
            {bc.kieu === 'tuan' && dau('ngay_ban', 'Ngày có bán', 'so')}</tr></thead>
          <tbody>{ch.map((c, i) => (
            <tr key={c.ma}><td className="so">{i + 1}</td><td>{tenGon(c.ten)}</td><td className="so">{NHOM_CH[c.nhom]?.replace('Cửa hàng ', '').replace('Cửa hàng: ', '') || c.nhom}</td>
              <td className="tien">{trieu(c.dt_ngay, 2)}</td>
              <td className="ptbc-o"><i style={{ width: (n0(c.dt_ngay) / maxDt) * 100 + '%' }} /></td>
              <td className="tien">{trieu(c.t11_ngay, 2)}</td>
              <td className={'so ' + lop(c.dt_ngay, c.t11_ngay)}>{n0(c.dt_ngay) === 0 ? 'không bán' : ptLech(c.dt_ngay, c.t11_ngay)}</td>
              {bc.kieu === 'tuan' && <td className="so">{fmt(c.ngay_ban)}/{nN}</td>}</tr>))}</tbody>
          <tfoot><tr><td /><td>Tổng</td><td /><td className="tien">{trieu(tongCh, 2)}</td><td /><td className="tien">{trieu(tongT11, 2)}</td>
            <td className={'so ' + lop(tongCh, tongT11)}>{ptLech(tongCh, tongT11)}</td>{bc.kieu === 'tuan' && <td />}</tr></tfoot>
        </table>
      </div>
      <p className="ptbc-mo">Doanh thu, số đơn, số lượng chỉ tính Mũ bảo hiểm + Nón vải (bỏ bao bì; phụ kiện tính riêng). Bản PDF có thêm hàng bán chạy, màu, phiếu hỗ trợ đang mở và chỗ ký duyệt.</p>
    </article>
  );
}

