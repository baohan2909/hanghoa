// NEW - 3.186.0: SALE CỬA HÀNG › QUẢN LÝ — thêm / gỡ / sửa cửa hàng, thêm / gỡ mã + giá sale, trạng thái chiến dịch
//   (SQL 328: fn_sale_ch_ql_doc / fn_sale_ch_ql — chỉ Điều phối / Quản trị). Mọi thay đổi có hiệu lực NGAY ở màn Đề nghị hàng.
import { useEffect, useMemo, useState } from 'react';
import { sb } from '../../lib/supabase.js';
import { Sel, DateBox, isoVN } from '../../lib/ui.jsx';
import { useSapLoc, useHienDan } from '../../lib/bao-cao/thanhPhan.jsx';   // NEW - 3.195.2: phễu lọc cột
import { IcSearch } from '../../lib/icons.jsx';
import { fmt, ngayVN, TT_CD, NHOM_SALE, tenNhomSale } from './chung.jsx';
// NEW - 3.195.0: chọn Nhóm sale + ngày triển khai (để trống = chưa triển khai) cho từng cửa hàng
const OP_NHOM = [...Object.entries(NHOM_SALE).map(([k, [t, m]]) => ({ value: k, label: t, sub: m })), { value: '', label: 'Chưa phân nhóm' }];

export default function QuanLy({ user, baoToast, doi }) {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [xem, setXem] = useState('ch');
  const [lan, setLan] = useState(0);
  const [dang, setDang] = useState(false);
  useEffect(() => {
    let huy = false;
    sb.rpc('fn_sale_ch_ql_doc', { p_token: user.token }).then(({ data, error }) => {
      if (huy) return;
      if (error) setLoi(error.message); else { setD(data); setLoi(''); }
    });
    return () => { huy = true; };
  }, [user.token, lan]);
  const lam = async (viec, dl, bao) => {
    setDang(true);
    const { data, error } = await sb.rpc('fn_sale_ch_ql', { p_token: user.token, p_viec: viec, p_dl: dl });
    setDang(false);
    if (error) { baoToast('Lỗi: ' + error.message); return null; }
    if (bao) baoToast(typeof bao === 'function' ? bao(data) : bao);
    setLan((x) => x + 1); doi();
    return data;
  };
  if (loi) return <div className="odn-bao do">Không tải được phần quản lý: {loi}</div>;
  if (!d) return <div className="odn-trong">Đang tải…</div>;
  return (<>
    <div className="odn-loc">
      <div className="tss-seg">
        <button className={xem === 'ch' ? 'on' : ''} onClick={() => setXem('ch')}>Cửa hàng · {fmt(d.ds_ch.length)}</button>
        <button className={xem === 'sp' ? 'on' : ''} onClick={() => setXem('sp')}>Mã sale · {fmt(d.ds_sp.length)}</button>
        <button className={xem === 'cd' ? 'on' : ''} onClick={() => setXem('cd')}>Chiến dịch</button>
      </div>
      {dang && <span className="odn-phu">Đang lưu…</span>}
    </div>
    {xem === 'ch' && <QlCuaHang d={d} lam={lam} />}
    {xem === 'sp' && <QlSanPham d={d} lam={lam} />}
    {xem === 'cd' && <QlChienDich d={d} lam={lam} />}
  </>);
}

function NutGo({ onGo, chu = 'Gỡ' }) {
  const [hoi, setHoi] = useState(false);
  useEffect(() => { if (!hoi) return undefined; const t = setTimeout(() => setHoi(false), 4000); return () => clearTimeout(t); }, [hoi]);
  return hoi
    ? <button className="sch-go chac" onClick={(e) => { e.stopPropagation(); setHoi(false); onGo(); }}>Chắc chắn {chu.toLowerCase()}?</button>
    : <button className="sch-go" onClick={(e) => { e.stopPropagation(); setHoi(true); }}>{chu}</button>;
}

function QlCuaHang({ d, lam }) {
  const dsKv = useMemo(() => [...new Set([...d.ds_ch.map((c) => c.kv), ...d.ch_khac.map((c) => c.kv)].filter(Boolean))].sort(), [d]);
  const [ma, setMa] = useState('');
  const [kv, setKv] = useState('');
  const [bd, setBd] = useState(isoVN());   // '' = chưa triển khai
  const [nh, setNh] = useState('');
  const chCh = d.ch_khac.find((c) => c.ma_ch === ma);
  useEffect(() => { if (chCh?.kv) setKv(chCh.kv); }, [chCh]);
  const them = async () => {
    if (!ma) return;
    const bao = (x) => `Đã thêm ${x?.ten || ma} vào chiến dịch — cửa hàng xin được hàng sale ngay`;
    let kq = await lam('them_ch', { ma_ch: ma, kv, bat_dau: bd, nhom: nh }, bd ? bao : null);
    // máy chủ để trống ngày thì lấy hôm nay → chưa triển khai thì xoá ngày ngay sau khi thêm
    if (kq && !bd) kq = await lam('sua_ch', { ma_ch: ma, bat_dau: '' }, bao(kq));
    if (kq) { setMa(''); setKv(''); setNh(''); }
  };
  const [rows, th, thanhLoc] = useSapLoc(d.ds_ch, { k: 'kv', d: 1 });
  return (<>
    <section className="sch-them">
      <b>Thêm cửa hàng vào chiến dịch</b>
      <div className="odn-loc">
        <Sel value={ma} onChange={setMa} placeholder="Chọn cửa hàng…" timKiem style={{ minWidth: 260 }}
          options={d.ch_khac.map((c) => ({ value: c.ma_ch, label: c.ten, sub: `${c.ma_ch}${c.kv ? ' · ' + c.kv : ''}` }))} />
        <Sel value={kv} onChange={setKv} placeholder="Khu vực" options={dsKv.map((k) => ({ value: k, label: k }))} />
        <Sel value={nh} onChange={setNh} placeholder="Nhóm sale" options={OP_NHOM} />
        <DateBox label="Triển khai" value={bd} onChange={setBd} />
        <button className={'odn-nut-phu' + (!bd ? ' on' : '')} onClick={() => setBd(bd ? '' : isoVN())}>Chưa triển khai</button>
        <button className="btn btn-ai" disabled={!ma} onClick={them}>Thêm vào chiến dịch</button>
      </div>
      <small>Ngày triển khai là mốc so sánh trước / sau của riêng cửa hàng đó; để trống = chưa triển khai, chưa tính vào so sánh. Cửa hàng xin được mã sale ngay khi thêm, kể cả trước ngày triển khai (để kịp có hàng).</small>
    </section>
    {thanhLoc}
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr>{th('ten', 'Cửa hàng', '', { lay: (r) => `${r.ten} ${r.ma_ch}` })}{th('kv', 'Khu vực')}{th('nhom', 'Nhóm sale', 'g', { lay: (r) => tenNhomSale(r.nhom) })}{th('bat_dau', 'Ngày triển khai', 'g', { lay: (r) => (r.bat_dau ? ngayVN(r.bat_dau) : 'Chưa triển khai') })}{th('dt_tb', 'DS TB tháng (file)', 'g')}
          {th('so_ma', 'Mã sale có tồn', 'g')}{th('ton', 'Tồn sale (cái)', 'g')}<th className="g">Gỡ khỏi chiến dịch</th></tr></thead>
        <tbody>{rows.map((c) => (
          <tr key={c.ma_ch} className="khong-bam">
            <td><b>{c.ten}</b><small className="sch-phu">{c.ma_ch}</small></td>
            <td><Sel value={c.kv || ''} onChange={(v) => lam('sua_ch', { ma_ch: c.ma_ch, kv: v }, 'Đã đổi khu vực')} options={dsKv.map((k) => ({ value: k, label: k }))} /></td>
            <td className="g"><Sel value={c.nhom || ''} onChange={(v) => lam('sua_ch', { ma_ch: c.ma_ch, nhom: v }, `${c.ten} → ${tenNhomSale(v)}`)} options={OP_NHOM} /></td>
            <td className="g"><div className="sch-tk">
              <DateBox value={c.bat_dau || ''} onChange={(v) => v && lam('sua_ch', { ma_ch: c.ma_ch, bat_dau: v }, `Đã đổi ngày triển khai ${c.ten} → ${ngayVN(v)}`)} />
              {c.bat_dau ? <button className="sch-go" title="Đặt lại là chưa triển khai" onClick={() => lam('sua_ch', { ma_ch: c.ma_ch, bat_dau: '' }, `${c.ten} → chưa triển khai`)}>Bỏ ngày</button>
                : <span className="odn-chip vang">chưa triển khai</span>}</div></td>
            <td className="g">{c.dt_tb ? fmt(c.dt_tb) : '—'}</td><td className="g">{fmt(c.so_ma)}</td><td className="g">{fmt(c.ton)}</td>
            <td className="g"><NutGo onGo={() => lam('bo_ch', { ma_ch: c.ma_ch }, `Đã gỡ ${c.ten} — không còn được xin mã đang thu hồi`)} /></td>
          </tr>))}</tbody>
        <tfoot><tr><td colSpan={5}><b>{rows.length} cửa hàng</b><small className="sch-phu">{rows.filter((c) => c.bat_dau).length} đã triển khai · {rows.filter((c) => !c.bat_dau).length} chưa</small></td><td className="g">{fmt(rows.reduce((s, c) => s + (c.so_ma || 0), 0))}</td>
          <td className="g">{fmt(rows.reduce((s, c) => s + (c.ton || 0), 0))}</td><td /></tr></tfoot>
      </table>
    </div>
  </>);
}

const LOC_SP = [['', 'Tất cả'], ['kho', 'Kho tổng còn hàng'], ['het', 'Kho tổng hết'], ['th', 'Đang thu hồi (mở cho CH sale)'], ['ngoai', 'Không có trong danh mục']];
function QlSanPham({ d, lam }) {
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState('');
  const [dan, setDan] = useState('');
  const [kqDan, setKqDan] = useState(null);
  const dem = useMemo(() => ({ '': d.ds_sp.length, kho: d.ds_sp.filter((r) => r.kho > 0).length, het: d.ds_sp.filter((r) => r.dm && !r.kho).length,
    th: d.ds_sp.filter((r) => r.th).length, ngoai: d.ds_sp.filter((r) => !r.dm).length }), [d]);
  const ds = useMemo(() => {
    const k = q.trim().toUpperCase();
    return d.ds_sp.filter((r) => (loc === '' || (loc === 'kho' && r.kho > 0) || (loc === 'het' && r.dm && !r.kho) || (loc === 'th' && r.th) || (loc === 'ngoai' && !r.dm))
      && (!k || [r.bc, r.sku, r.mtc, r.ma_me].some((x) => String(x || '').toUpperCase().includes(k))));
  }, [d, q, loc]);
  const [rows, th, thanhLoc] = useSapLoc(ds, { k: 'mtc', d: 1 });
  const [hien, chan] = useHienDan(rows, 200);
  const themDan = async () => {
    const dong = dan.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const p = l.split(/\t|;|,(?=\s*\d)|\s{2,}|\s+(?=\d[\d.\s]*$)/).map((x) => x.trim()).filter(Boolean);
      return { ma: p[0], gia: p[1] || '', gia_goc: p[2] || '' };
    }).filter((x) => x.ma && !/^(barcode|mã|ma|sku)/i.test(x.ma));
    if (!dong.length) return;
    const kq = await lam('them_sp', { ds: dong }, (x) => `Đã thêm ${fmt(x?.them)} mã, cập nhật giá ${fmt(x?.sua)} mã${x?.khong?.length ? ` · ${x.khong.length} dòng chưa nhận` : ''}`);
    if (kq) { setKqDan(kq); if (!kq.khong?.length) setDan(''); }
  };
  return (<>
    <section className="sch-them">
      <b>Thêm mã / đổi giá sale</b>
      <textarea className="sch-dan" value={dan} onChange={(e) => setDan(e.target.value)}
        placeholder={'Dán từ Excel — mỗi dòng: mã (barcode, SKU hoặc mã tham chiếu)  ·  giá sale  ·  giá gốc (không bắt buộc)\n2240000233024\t400000\nNS008ATG-XM156-XL\t250000\t650000'} />
      <div className="odn-loc">
        <button className="btn btn-ai" disabled={!dan.trim()} onClick={themDan}>Thêm / cập nhật giá</button>
        <small>Mã đã có trong chiến dịch sẽ được cập nhật giá. Mã phải có trong danh mục sản phẩm.</small>
      </div>
      {kqDan?.khong?.length > 0 && <div className="odn-bao vang"><b>{kqDan.khong.length} dòng chưa nhận</b>
        <code>{kqDan.khong.slice(0, 30).map((x) => `${x.ma}: ${x.ly_do}`).join('\n')}{kqDan.khong.length > 30 ? '\n…' : ''}</code></div>}
    </section>
    <div className="odn-loc">
      <label className="odn-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Barcode, SKU, mã tham chiếu, mẫu…" /></label>
    </div>
    <div className="tts-nhanh">
      {LOC_SP.map(([k, t]) => <button key={k || 'all'} className={loc === k ? 'on' : ''} onClick={() => setLoc(k)}>{t} <i>{fmt(dem[k])}</i></button>)}
    </div>
    {thanhLoc}
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr>{th('mtc', 'Mã', '', { lay: (r) => `${r.mtc} ${r.bc || ''} ${r.sku || ''}` })}{th('ma_me', 'Mẫu')}{th('nganh', 'Ngành', 'g')}{th('gia_goc', 'Giá gốc', 'g')}{th('gia', 'Giá sale', 'g')}
          {th('ngay', 'Áp dụng', 'g', { lay: (r) => (r.ngay ? ngayVN(r.ngay) : '') })}{th('dm', 'Danh mục', 'g', { lay: (r) => (r.dm ? 'Có' : 'Không có') })}{th('th', 'Thu hồi', 'g', { lay: (r) => (r.th ? 'Thu hồi' : 'Không') })}{th('kho', 'Kho tổng', 'g')}{th('ton_ch', 'Tồn tại CH sale', 'g')}<th className="g">Gỡ</th></tr></thead>
        <tbody>
          {!hien.length && <tr><td colSpan={11} className="odn-trong">Không có mã nào khớp</td></tr>}
          {hien.map((r) => (
            <tr key={r.bc} className="khong-bam">
              <td><b>{r.mtc}</b><small className="sch-phu">{r.bc}</small></td><td>{r.ma_me}</td><td className="g">{r.nganh}</td>
              <td className="g">{fmt(r.gia_goc)}</td><td className="g"><b>{fmt(r.gia)}</b></td><td className="g">{r.ngay ? ngayVN(r.ngay).slice(0, 5) : '—'}</td>
              <td className="g">{r.dm ? <span className="odn-chip ok">Có</span> : <span className="odn-chip do" title="Barcode không có trong danh mục sản phẩm — không đề nghị được">Không có</span>}</td>
              <td className="g">{r.th ? <span className="odn-chip cam" title="Cửa hàng ngoài chiến dịch vẫn bị khóa; cửa hàng sale được xin">Thu hồi</span> : '—'}</td>
              <td className="g">{r.kho ? fmt(r.kho) : <span className="sch-mo">0</span>}</td>
              <td className="g">{r.ton_ch ? <>{fmt(r.ton_ch)}<small className="sch-phu">{r.so_ch} CH</small></> : '—'}</td>
              <td className="g"><NutGo onGo={() => lam('bo_sp', { ds: [r.bc] }, `Đã gỡ ${r.mtc} khỏi chiến dịch`)} /></td>
            </tr>))}
        </tbody>
        <tfoot><tr><td colSpan={8}><b>{fmt(rows.length)} mã</b></td><td className="g">{fmt(rows.reduce((s, r) => s + (r.kho || 0), 0))}</td>
          <td className="g">{fmt(rows.reduce((s, r) => s + (r.ton_ch || 0), 0))}</td><td /></tr></tfoot>
      </table>
      {chan}
    </div>
  </>);
}

function QlChienDich({ d, lam }) {
  const cd = d.chien_dich || {};
  const [ten, setTen] = useState(cd.ten || '');
  const [bd, setBd] = useState(cd.bat_dau || '');
  const [mo, setMo] = useState(cd.mo_ta || '');
  const doiTt = (tt) => lam('chien_dich', { trang_thai: tt }, `Chiến dịch: ${TT_CD[tt][0]}`);
  return (
    <section className="sch-them sch-cd">
      <b>Chiến dịch</b>
      <div className="sch-cd-luoi">
        <label><small>Tên chiến dịch</small><input className="sch-o" value={ten} onChange={(e) => setTen(e.target.value)} /></label>
        <label><small>Ngày bắt đầu (mốc đối chứng)</small><DateBox value={bd} onChange={setBd} /></label>
        <label className="rong"><small>Ghi chú</small><input className="sch-o" value={mo} onChange={(e) => setMo(e.target.value)} placeholder="Mục tiêu, ghi chú triển khai…" /></label>
      </div>
      <div className="odn-loc">
        <button className="btn btn-ai" onClick={() => lam('chien_dich', { ten, bat_dau: bd, mo_ta: mo }, 'Đã lưu chiến dịch')}>Lưu</button>
      </div>
      <b>Trạng thái</b>
      <div className="tss-seg">
        {Object.entries(TT_CD).map(([k, [t]]) => <button key={k} className={cd.trang_thai === k ? 'on' : ''} onClick={() => cd.trang_thai !== k && doiTt(k)}>{t}</button>)}
      </div>
      <small>Đang chạy: cửa hàng trong danh sách được đề nghị mọi mã sale (kể cả mã thu hồi). Tạm dừng / Đã kết thúc: thôi mở khóa — đề nghị hàng trở lại như bình thường; báo cáo vẫn xem được đầy đủ.</small>
    </section>
  );
}
