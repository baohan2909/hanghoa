import { useCallback, useEffect, useMemo, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel } from '../lib/ui.jsx';
import { IcSearch, IcAlert, IcGuiLen, IcCheck } from '../lib/icons.jsx';
import { moOdoo, gomDon } from '../lib/odoo.js';
import './nhanban.css';

// ============================================================================
// NHÂN BẢN PHIẾU (3.236.0 — SQL 379, anh Hân 22/12/2026)
//   Chọn 1 phiếu đã tạo → 1. chọn các nơi nhận → 2. bảng điều chỉnh: ô "Mỗi nơi nhận" áp cho mọi cửa hàng,
//   sửa ô từng cửa hàng để chỉnh riêng, thấy tồn khả dụng kho nguồn + "Cắt vừa tồn" → 3. gửi qua hộp Odoo chung (moOdoo):
//   máy chủ kiểm lần cuối như mọi đơn (trùng, vượt tồn, nhóm hàng sale).
//   Chặn trước đúng luật máy chủ (fn_odoo_chuan_bi): Cửa hàng Sale chỉ nhận mã cột SALE CH (+ phụ kiện);
//   phiếu Chia hàng sale chỉ sang Cửa hàng Sale / Cửa hàng: Chính + Sale, đúng mã của nhóm — mã ngoài danh sách để 0.
//   Gửi xong nơi nào thì nơi đó rời bảng; gửi hết thì tự đóng. Huỷ hộp Odoo thì quay lại bảng, số vẫn còn nguyên.
// ============================================================================

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const tenGon = (t) => String(t || '').replace(/^(Cửa hàng|CH)\s+/i, '').replace(/\s*\(CH\)\s*$/, '') || t;
const tenNgan = (t) => tenGon(t).replace(/^[A-ZĐ]{2,3}\s+/, '') || t;   // đầu cột: bỏ mã tỉnh
const TEN_NHOM = { SALE: 'Cửa hàng Sale', CHINH: 'Cửa hàng Chính', CH_CS: 'Cửa hàng: Chính + Sale', DB_CS: 'Cửa hàng: Chính + Sale', DOI: 'Đội sale' };
const NHOM_LOC = [['', 'Tất cả nhóm'], ['SALE', 'Cửa hàng Sale'], ['CHINH', 'Cửa hàng Chính'], ['CH_CS', 'Cửa hàng: Chính + Sale'], ['DOI', 'Đội sale']];
const MAN = { chia_sale: 'Chia hàng sale', chia_chinh: 'Chia hàng chính', de_nghi: 'Đề nghị hàng', chia_moi: 'Chia hàng mới', doi_sale: 'Đội Sale', tao_don: 'Tạo đơn trực tiếp',
  sua_don: 'Sửa đơn', dieu_phoi: 'Yêu cầu ĐP' };
const TOI_DA = 200;   // máy chủ nhận tối đa 200 đơn mỗi lần gửi
const khopNhom = (c, k) => !k || (k === 'CH_CS' ? c.nhom === 'CH_CS' || c.nhom === 'DB_CS' : c.nhom === k);

// ô số: gõ tự do, chỉ nhận số nguyên ≥ 0
function OSo({ v, onDoi, nhan }) {
  const [s, setS] = useState(null);
  return (
    <input className="nbd-so-o" inputMode="numeric" aria-label={nhan} value={s ?? (v ? String(v) : '')} placeholder="0"
      onFocus={(e) => e.target.select()} onBlur={() => setS(null)}
      onChange={(e) => { const t = e.target.value.replace(/[^\d]/g, '').slice(0, 5); setS(t); onDoi(t === '' ? 0 : parseInt(t, 10)); }} />);
}

function Th({ k, sx, setSx, cls = '', title, children }) {
  const on = sx.k === k;
  return (
    <th className={cls + (on ? ' on' : '')} title={title} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSx((s) => ({ k, tang: s.k === k ? !s.tang : k === 'ma' }))}>{children}<i>{on ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);
}

export default function NhanBanDon({ id, odoo, onDong, onXong }) {
  const { user, baoToast } = useApp();
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [buoc, setBuoc] = useState('ch');            // ch: chọn nơi nhận · sua: điều chỉnh
  const [chon, setChon] = useState([]);              // mã nơi nhận theo thứ tự chọn
  const [q, setQ] = useState('');
  const [nhomLoc, setNhomLoc] = useState('');
  const [kv, setKv] = useState('');
  const [chung, setChung] = useState({});            // barcode → số cho mọi nơi nhận
  const [rieng, setRieng] = useState({});            // ma_ch → { barcode → số chỉnh riêng }
  const [sx, setSx] = useState({ k: '', tang: true });
  const [daGui, setDaGui] = useState(() => new Set());

  useEffect(() => {
    let huy = false;
    (async () => {
      const { data, error } = await sb.rpc('fn_nhan_ban_du_lieu', { p_token: user.token, p_id: id });
      if (huy) return;
      if (error) { setLoi(/could not find|PGRST202/i.test(error.message || '') ? 'Máy chủ chưa cập nhật phần nhân bản phiếu' : error.message); return; }
      if (!data?.ok) { setLoi(data?.loi || 'Không đọc được phiếu'); return; }
      setD(data);
      setChung(Object.fromEntries((data.sp || []).map((r) => [r[0], r[5]])));
    })();
    return () => { huy = true; };
  }, [id, user.token]);

  const don = d?.don;
  const man = don?.man || 'tao_don';
  const sp = useMemo(() => (d?.sp || []).map((r, i) => ({ i, bc: r[0], ma: r[1], sku: r[2], ten: r[3], hinh: r[4], sl: r[5] || 0, ng: r[6],
    kd: d.don.co_ton ? (r[7] ?? 0) : null, sch: !!r[8], cs: !!r[9], hc: !!r[10] })), [d]);
  const dsCh = useMemo(() => (d?.ch || []).map(([ma, ten, kv2, hd, nhom]) => ({ ma, ten, kv: kv2, hd, nhom })), [d]);
  const chMap = useMemo(() => new Map(dsCh.map((c) => [c.ma, c])), [dsCh]);
  const tongGoc = useMemo(() => sp.reduce((s, p) => s + p.sl, 0), [sp]);

  // ----- luật nhận hàng (giống máy chủ) -----
  const chanCa = useCallback((c) => {
    if (!c) return 'Không có trong danh sách cửa hàng';
    if (man === 'chia_sale' && !['SALE', 'CH_CS', 'DB_CS'].includes(c.nhom)) return `Nhóm "${TEN_NHOM[c.nhom] || 'chưa có nhóm'}" không nhận hàng ở màn Chia hàng sale`;
    if (man === 'chia_chinh' && !['CHINH', 'CH_CS', 'DB_CS'].includes(c.nhom)) return `Nhóm "${TEN_NHOM[c.nhom] || 'chưa có nhóm'}" không nhận hàng chính`;   // NEW - 3.261.0
    return '';
  }, [man]);
  const duoc = useCallback((c, p) => {
    if (!c || chanCa(c)) return false;
    if (man === 'chia_chinh') return p.hc;   // NEW - 3.261.0: chỉ mã trong danh sách hàng chính
    if (c.nhom === 'SALE' || man === 'chia_sale') return p.ng === 'PK' || (c.nhom === 'SALE' ? p.sch : p.cs);
    return true;
  }, [chanCa, man]);
  const soNgoai = useCallback((c) => sp.filter((p) => !duoc(c, p)).length, [sp, duoc]);

  // ----- bước 1: chọn nơi nhận -----
  const coThe = useMemo(() => dsCh.filter((c) => c.hd && c.ma !== don?.kho_yeu_cau), [dsCh, don]);
  const dsKv = useMemo(() => [...new Set(coThe.map((c) => c.kv).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')), [coThe]);
  const dem = useMemo(() => Object.fromEntries(NHOM_LOC.map(([k]) => [k, coThe.filter((c) => khopNhom(c, k) && (!kv || c.kv === kv)).length])), [coThe, kv]);
  const loc = useMemo(() => {
    const k = boDau(q.trim());
    return coThe.filter((c) => khopNhom(c, nhomLoc) && (!kv || c.kv === kv) && (!k || boDau(c.ma + ' ' + c.ten + ' ' + (c.kv || '')).includes(k)));
  }, [coThe, q, nhomLoc, kv]);
  const nhanDuoc = useCallback((c) => !chanCa(c) && soNgoai(c) < sp.length, [chanCa, soNgoai, sp.length]);
  const tick = (m) => {
    if (chon.includes(m)) { setChon((c) => c.filter((x) => x !== m)); return; }
    if (chon.length >= TOI_DA) { baoToast(`Tối đa ${TOI_DA} nơi nhận mỗi lần`); return; }
    setChon((c) => [...c, m]);
  };
  const locDuoc = loc.filter((c) => nhanDuoc(c) && !chon.includes(c.ma));
  const chonHetLoc = () => {
    const them = locDuoc.slice(0, Math.max(0, TOI_DA - chon.length)).map((c) => c.ma);
    if (them.length < locDuoc.length) baoToast(`Chỉ thêm được ${them.length} nơi — tối đa ${TOI_DA} nơi nhận mỗi lần`);
    setChon((c) => [...c, ...them]);
  };
  const phimTim = (e) => {
    if (e.key !== 'Enter') return;
    const c = loc.find((x) => nhanDuoc(x) && !chon.includes(x.ma));
    if (c) { tick(c.ma); setQ(''); }
  };

  // ----- bước 2: điều chỉnh -----
  const cot = useMemo(() => chon.filter((m) => chMap.has(m) && !daGui.has(m)), [chon, chMap, daGui]);
  const gt = useCallback((m, p) => {
    if (!duoc(chMap.get(m), p)) return 0;
    const r = rieng[m]?.[p.bc];
    return r != null ? r : (chung[p.bc] || 0);
  }, [chMap, duoc, rieng, chung]);
  const tongSp = useCallback((p) => cot.reduce((s, m) => s + gt(m, p), 0), [cot, gt]);
  const tongCh = useMemo(() => Object.fromEntries(cot.map((m) => [m, sp.reduce((s, p) => s + gt(m, p), 0)])), [cot, sp, gt]);
  const tongTat = Object.values(tongCh).reduce((s, x) => s + x, 0);
  const soDon = cot.filter((m) => tongCh[m] > 0).length;
  const vuot = useMemo(() => sp.filter((p) => p.kd != null && tongSp(p) > Math.max(p.kd, 0)), [sp, tongSp]);
  const soChan = useMemo(() => cot.reduce((s, m) => s + soNgoai(chMap.get(m)), 0), [cot, soNgoai, chMap]);
  const hang = useMemo(() => {
    if (!sx.k) return sp;
    const f = { ma: (p) => p.ma, goc: (p) => p.sl, kd: (p) => (p.kd == null ? -1e9 : p.kd), tong: (p) => tongSp(p), con: (p) => (p.kd == null ? 1e9 : p.kd - tongSp(p)),
      chung: (p) => chung[p.bc] || 0 }[sx.k];
    const z = [...sp].sort((a, b) => { const x = f(a); const y = f(b); return typeof x === 'string' ? x.localeCompare(y) : x - y; });
    return sx.tang ? z : z.reverse();
  }, [sp, sx, tongSp, chung]);

  const datChung = (bc, v) => setChung((o) => ({ ...o, [bc]: v }));
  const datRieng = (m, bc, v) => setRieng((o) => {
    const t = { ...(o[m] || {}) };
    if (v === (chung[bc] || 0)) delete t[bc]; else t[bc] = v;
    const z = { ...o, [m]: t }; if (!Object.keys(t).length) delete z[m]; return z;
  });
  const veChung = (m) => setRieng((o) => { const z = { ...o }; delete z[m]; return z; });
  const boCot = (m) => { setChon((c) => c.filter((x) => x !== m)); veChung(m); };
  const datLai = () => { setChung(Object.fromEntries(sp.map((p) => [p.bc, p.sl]))); setRieng({}); baoToast('Đã đặt lại số lượng theo phiếu gốc'); };
  // bớt lần lượt mỗi nơi 1 cái, từ nơi cuối bảng lên đầu, tới khi tổng chia ≤ tồn khả dụng
  const catVuaTon = () => {
    const z = { ...rieng }; let soO = 0;
    vuot.forEach((p) => {
      const mo = cot.filter((m) => duoc(chMap.get(m), p));
      const v = Object.fromEntries(mo.map((m) => [m, gt(m, p)]));
      let du = mo.reduce((s, m) => s + v[m], 0) - Math.max(p.kd, 0);
      while (du > 0) {
        let bot = false;
        for (let j = mo.length - 1; j >= 0 && du > 0; j -= 1) { if (v[mo[j]] > 0) { v[mo[j]] -= 1; du -= 1; bot = true; } }
        if (!bot) break;
      }
      mo.forEach((m) => { if (v[m] !== gt(m, p)) { z[m] = { ...(z[m] || {}), [p.bc]: v[m] }; soO += 1; } });
    });
    setRieng(z);
    baoToast(soO ? `Đã giảm ${fmt(soO)} ô cho vừa tồn khả dụng kho ${don.kho_cung_ung}` : 'Không có mã nào vượt tồn');
  };

  // ----- gửi -----
  const gui = () => {
    const dong = [];
    cot.forEach((m) => {
      const c = chMap.get(m);
      sp.forEach((p) => { const n = gt(m, p); if (n > 0) dong.push({ tu: don.kho_cung_ung, den: m, den_ten: c?.ten || m, sku: p.sku, barcode: p.bc, sl: n, ma: p.ma }); });
    });
    if (!dong.length) { baoToast('Chưa có số lượng nào để tạo đơn'); return; }
    const prefix = (String(don.name || '').match(/^[A-Z]+/) || [])[0] || 'DK';
    const ds = gomDon(dong, { prefix, ghi_chu: 'Nhân bản từ ' + don.name });
    moOdoo({
      tieuDe: `Nhân bản ${don.name} → ${ds.length} nơi nhận · ${fmt(tongTat)} sản phẩm`, man, lyDo: don.ly_do || '', don: ds,
      canh: vuot.length ? [`${vuot.length} mã có tổng chia vượt tồn khả dụng kho ${don.kho_cung_ung} — kiểm lại trước khi gửi`] : [],
      onThanhCong: (ok) => { const xong = (ok || ds).map((o) => o.kho_yeu_cau); setDaGui((s) => new Set([...s, ...xong])); },
      onDong: () => { if (onXong) onXong(); },
    });
  };
  useEffect(() => {
    if (!daGui.size || cot.some((m) => tongCh[m] > 0)) return;
    baoToast(`Đã tạo đơn nhân bản cho ${fmt(daGui.size)} nơi nhận`);
    onDong();
  }, [daGui, cot, tongCh, baoToast, onDong]);

  const dong = () => {
    if (buoc === 'sua' && tongTat > 0 && !window.confirm('Đóng nhân bản? Số lượng đang điều chỉnh sẽ không được giữ lại.')) return;
    onDong();
  };

  return (
    <div className="kt-modal nbd-nen">
      <div className={'nbd' + (buoc === 'sua' ? ' rong' : '')} role="dialog" aria-label="Nhân bản phiếu">
        <header className="nbd-dau">
          <div className="nbd-dau-chu">
            <small>Nhân bản phiếu</small>
            <b>{don ? don.name : loi ? 'Không mở được phiếu' : 'Đang tải phiếu…'}</b>
            {don && <span>{MAN[man] || man} · {don.kho_cung_ung} → {don.kho_yeu_cau}{don.ten_yeu_cau ? ' · ' + tenGon(don.ten_yeu_cau) : ''}
              {' '}· {fmt(sp.length)} mã · {fmt(tongGoc)} sản phẩm</span>}
          </div>
          <ol className="nbd-buoc" aria-label="Các bước">
            <li className={buoc === 'ch' ? 'on' : 'xong'}><i>{buoc === 'ch' ? 1 : <IcCheck />}</i>Chọn nơi nhận</li>
            <li className={buoc === 'sua' ? 'on' : ''}><i>2</i>Điều chỉnh số lượng</li>
            <li><i>3</i>Tạo đơn Odoo</li>
          </ol>
          <button className="kt-dong" onClick={dong} aria-label="Đóng">×</button>
        </header>

        {!d ? (
          <div className="nbd-than"><div className="nbd-trong">{loi ? <><IcAlert /> {loi}</> : 'Đang tải phiếu, tồn kho và danh sách cửa hàng…'}</div></div>
        ) : buoc === 'ch' ? (<>
          <div className="nbd-than">
            <div className="nbd-thanh">
              <div className="nbd-tim">
                <IcSearch />
                <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={phimTim} autoFocus
                  placeholder="Tìm tên, mã cửa hàng, khu vực" aria-label="Tìm nơi nhận" title="Enter: chọn nơi đầu tiên đang hiện" />
              </div>
              <div className="nbd-kv"><Sel value={kv} onChange={setKv} options={[{ value: '', label: 'Tất cả khu vực' }, ...dsKv.map((k) => ({ value: k, label: k }))]} /></div>
              {locDuoc.length > 0 && <button type="button" className="btn-mini" onClick={chonHetLoc}>Chọn {fmt(locDuoc.length)} nơi đang lọc</button>}
              {chon.length > 0 && <button type="button" className="btn-mini" onClick={() => setChon([])}>Bỏ chọn hết</button>}
            </div>
            <div className="nbd-seg" role="tablist" aria-label="Nhóm cửa hàng">
              {NHOM_LOC.map(([k, t]) => (
                <button key={k} type="button" role="tab" aria-selected={nhomLoc === k} className={nhomLoc === k ? 'on' : ''} onClick={() => setNhomLoc(k)}>
                  {t}<em>{fmt(dem[k] || 0)}</em></button>))}
            </div>
            {(man === 'chia_sale' || coThe.some((c) => c.nhom === 'SALE')) && (
              <p className="nbd-luat">
                {man === 'chia_sale'
                  ? <>Phiếu Chia hàng sale chỉ nhân bản sang <b>Cửa hàng Sale</b> (mã cột SALE CH) và <b>Cửa hàng: Chính + Sale</b> (mã cột CỬA HÀNG CHÍNH + SALE).</>
                  : <><b>Cửa hàng Sale</b> chỉ nhận mã cột SALE CH và phụ kiện.</>}
                {' '}Mã ngoài danh sách hàng của nhóm tự để 0.
              </p>)}
            <div className="nbd-luoi">
              {loc.map((c) => {
                const ly = chanCa(c); const ng = ly ? 0 : soNgoai(c); const het = !ly && ng >= sp.length; const on = chon.includes(c.ma);
                return (
                  <button key={c.ma} type="button" className={'nbd-ch' + (on ? ' on' : '') + (ly || het ? ' chan' : '')} disabled={!!ly || het} onClick={() => tick(c.ma)}
                    title={ly || (het ? 'Mọi mã của phiếu đều ngoài danh sách hàng của nhóm này' : ng ? `${ng} mã ngoài danh sách hàng của nhóm — để 0` : `${c.ten} (${c.ma})`)}>
                    <i className="nbd-tick" aria-hidden="true">{on ? <IcCheck /> : null}</i>
                    <span className="nbd-ch-ten"><b>{tenGon(c.ten)}</b><small>{c.ma}{c.kv ? ' · ' + c.kv : ''}</small></span>
                    <span className="nbd-ch-phu">
                      <span className={'nbd-nhan n-' + (c.nhom || 'x')}>{TEN_NHOM[c.nhom] || 'Chưa có nhóm'}</span>
                      {ly || het ? <em className="nbd-ly">Không nhận</em> : ng ? <em className="nbd-ly vang">{ng} mã ngoài nhóm</em> : null}
                    </span>
                  </button>);
              })}
              {!loc.length && <div className="nbd-trong">Không có nơi nhận nào khớp bộ lọc</div>}
            </div>
          </div>
          <footer className="nbd-chan">
            <div className="nbd-da-chon">
              {chon.length ? <>
                <span className="nbd-dem">Đã chọn <b>{fmt(chon.length)}</b> nơi nhận</span>
                {chon.slice(0, 8).map((m) => (
                  <span key={m} className="nbd-chip">{tenGon(chMap.get(m)?.ten || m)}<button type="button" onClick={() => tick(m)} aria-label={'Bỏ ' + m}>×</button></span>))}
                {chon.length > 8 && <span className="nbd-phu">và {fmt(chon.length - 8)} nơi khác</span>}
              </> : <span className="nbd-phu">Chưa chọn nơi nhận nào — mỗi nơi nhận là 1 đơn, số lượng mặc định theo phiếu gốc</span>}
            </div>
            <button type="button" className="btn btn-ai" disabled={!chon.length} onClick={() => setBuoc('sua')}>Tiếp: điều chỉnh số lượng</button>
          </footer>
        </>) : (<>
          <div className="nbd-than">
            <div className="nbd-the">
              <div><span>Nơi nhận</span><b>{fmt(cot.length)}</b><small>{fmt(soDon)} nơi có hàng</small></div>
              <div><span>Mã hàng</span><b>{fmt(sp.length)}</b><small>phiếu gốc {fmt(tongGoc)} sản phẩm</small></div>
              <div><span>Tổng sản phẩm</span><b>{fmt(tongTat)}</b><small>trung bình {fmt(soDon ? Math.round(tongTat / soDon) : 0)} / nơi nhận</small></div>
              <div className={vuot.length ? 'canh' : ''}><span>Vượt tồn kho {don.kho_cung_ung}</span><b>{fmt(vuot.length)}</b><small>{don.co_ton ? 'mã có tổng chia lớn hơn tồn khả dụng' : 'kho này chưa có số tồn'}</small></div>
            </div>
            <div className="nbd-thanh">
              <span className="nbd-goi-y">Ô <b>Mỗi nơi nhận</b> áp cho mọi cửa hàng · sửa ô của từng cửa hàng để chỉnh riêng (ô chỉnh riêng có viền xanh)
                {soChan ? ` · ${fmt(soChan)} ô ngoài danh sách hàng của nhóm để 0` : ''}</span>
              <button type="button" className="btn-mini" onClick={catVuaTon} disabled={!vuot.length}>Cắt vừa tồn</button>
              <button type="button" className="btn-mini" onClick={datLai}>Đặt lại theo phiếu gốc</button>
            </div>
            <div className="nbd-bang-k">
              <table className="nbd-bang">
                <thead><tr>
                  <Th k="ma" sx={sx} setSx={setSx} cls="c-sp l">Mã hàng</Th>
                  <Th k="goc" sx={sx} setSx={setSx}>Phiếu gốc</Th>
                  <Th k="kd" sx={sx} setSx={setSx} title={`Tồn khả dụng kho ${don.kho_cung_ung} (đã trừ hàng chờ xuất, đang giữ)`}>Khả dụng</Th>
                  <Th k="tong" sx={sx} setSx={setSx}>Tổng chia</Th>
                  <Th k="con" sx={sx} setSx={setSx} title="Khả dụng − tổng chia">Còn lại</Th>
                  <Th k="chung" sx={sx} setSx={setSx} cls="c-chung" title="Số lượng áp cho mọi nơi nhận">Mỗi nơi nhận</Th>
                  {cot.map((m) => {
                    const c = chMap.get(m) || { ten: m };
                    return (
                      <th key={m} className="c-ch" title={`${c.ten} (${m})${c.kv ? ' · ' + c.kv : ''} · ${TEN_NHOM[c.nhom] || 'chưa có nhóm'}`}>
                        <span className="ten">{tenNgan(c.ten)}</span>
                        <span className="phu">{m}</span>
                        <span className="nut">
                          {rieng[m] && <button type="button" className="ve" onClick={() => veChung(m)} title="Bỏ chỉnh riêng — theo ô Mỗi nơi nhận">↺</button>}
                          <button type="button" className="bo" onClick={() => boCot(m)} aria-label={'Bỏ ' + m} title="Bỏ nơi nhận này">×</button>
                        </span>
                      </th>);
                  })}
                </tr></thead>
                <tbody>
                  {hang.map((p) => {
                    const t = tongSp(p); const con = p.kd == null ? null : p.kd - t;
                    return (
                      <tr key={p.bc} className={con != null && con < 0 ? 'vuot' : ''}>
                        <td className="c-sp l"><b>{p.ma}</b><small title={p.ten}>{p.ten || p.bc}</small></td>
                        <td className="so mo">{fmt(p.sl)}</td>
                        <td className="so">{p.kd == null ? '—' : fmt(p.kd)}</td>
                        <td className="so"><b>{fmt(t)}</b></td>
                        <td className={'so' + (con != null && con < 0 ? ' am' : '')}>{con == null ? '—' : fmt(con)}</td>
                        <td className="c-chung"><OSo v={chung[p.bc] || 0} onDoi={(v) => datChung(p.bc, v)} nhan={'Mỗi nơi nhận · ' + p.ma} /></td>
                        {cot.map((m) => {
                          const ok = duoc(chMap.get(m), p); const r = rieng[m]?.[p.bc];
                          return (
                            <td key={m} className={'c-ch' + (!ok ? ' chan' : r != null ? ' rieng' : '')}>
                              {ok ? <OSo v={gt(m, p)} onDoi={(v) => datRieng(m, p.bc, v)} nhan={m + ' · ' + p.ma} />
                                : <span title={`Ngoài danh sách hàng của nhóm ${TEN_NHOM[chMap.get(m)?.nhom] || ''}`}>—</span>}
                            </td>);
                        })}
                      </tr>);
                  })}
                </tbody>
                <tfoot><tr>
                  <td className="c-sp l">Tổng</td>
                  <td className="so">{fmt(tongGoc)}</td>
                  <td className="so">{don.co_ton ? fmt(sp.reduce((s, p) => s + Math.max(p.kd || 0, 0), 0)) : '—'}</td>
                  <td className="so">{fmt(tongTat)}</td>
                  <td className="so">{don.co_ton ? fmt(sp.reduce((s, p) => s + Math.max(p.kd || 0, 0), 0) - tongTat) : '—'}</td>
                  <td className="c-chung so">{fmt(sp.reduce((s, p) => s + (chung[p.bc] || 0), 0))}</td>
                  {cot.map((m) => <td key={m} className="c-ch so">{fmt(tongCh[m])}</td>)}
                </tr></tfoot>
              </table>
            </div>
          </div>
          <footer className="nbd-chan">
            <button type="button" className="btn btn-ghost" onClick={() => setBuoc('ch')}>Chọn lại nơi nhận</button>
            <div className="nbd-tom">
              <b>{fmt(soDon)}</b> đơn · <b>{fmt(tongTat)}</b> sản phẩm
              {daGui.size ? <span className="nbd-phu"> · đã tạo {fmt(daGui.size)} đơn</span> : null}
              {vuot.length ? <em> · {fmt(vuot.length)} mã vượt tồn</em> : null}
            </div>
            {odoo
              ? <button type="button" className="btn btn-ai" disabled={!soDon} onClick={gui}><IcGuiLen /> Tạo {fmt(soDon)} đơn Odoo</button>
              : <span className="nbd-phu">Tài khoản chưa được mở tạo đơn Odoo</span>}
          </footer>
        </>)}
      </div>
    </div>);
}
