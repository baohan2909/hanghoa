// NEW - 3.186.0: SALE CỬA HÀNG › QUẢN LÝ — thêm / gỡ / sửa cửa hàng, thêm / gỡ mã + giá sale, trạng thái chiến dịch
//   (SQL 328: fn_sale_ch_ql_doc / fn_sale_ch_ql — chỉ Điều phối / Quản trị). Mọi thay đổi có hiệu lực NGAY ở màn Đề nghị hàng.
// NEW - 3.212.0: làm lại bố cục — bảng cửa hàng chia cột cố định, ô chọn / ô ngày rộng bằng cột nên thẳng hàng;
//   bỏ cột "DS TB tháng (file)"; mã sale: bỏ cột Danh mục (mã ngoài danh mục ghi ngay dưới mã); khung thêm mới có nhãn cho từng ô.
// NEW - 3.213.0: thẻ Nhật ký — ai sửa, lúc nào, sửa gì ở Cửa hàng / Mã sale / Chiến dịch (SQL 357: trigger ghi bảng sale_ch_nhat_ky,
//   fn_sale_ch_nhat_ky đọc). Ghi cả thay đổi trực tiếp trên máy chủ. Mã sale cùng 1 lần lưu gộp 1 dòng.
import { useEffect, useMemo, useState } from 'react';
import { sb } from '../../lib/supabase.js';
import { Sel, DateBox, isoVN } from '../../lib/ui.jsx';
import { fmt, ngayVN, TT_CD, NHOM_SALE, tenNhomSale, napNhomSale } from './chung.jsx';
import { Th, sapXep } from './DoanhThu.jsx';

const opNhom = () => [...Object.entries(NHOM_SALE).map(([k, [t, m]]) => ({ value: k, label: t, sub: m || undefined })), { value: '', label: 'Chưa phân nhóm' }];   // NEW - 3.220.0: theo tên trên máy chủ
const kd = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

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
      if (error) setLoi(error.message); else { napNhomSale(data?.chien_dich?.nhom_ds); setD(data); setLoi(''); }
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
  if (!d) return <div className="sc5-cho">Đang tải…</div>;
  return (
    <div className="sc5-trang">
      <div className="sc5-ql-dau">
        <div className="sc5-seg lon" role="group" aria-label="Nội dung quản lý">
          <button className={xem === 'ch' ? 'on' : ''} onClick={() => setXem('ch')}>Cửa hàng <i>{fmt(d.ds_ch.length)}</i></button>
          <button className={xem === 'sp' ? 'on' : ''} onClick={() => setXem('sp')}>Mã sale <i>{fmt(d.ds_sp.length)}</i></button>
          <button className={xem === 'cd' ? 'on' : ''} onClick={() => setXem('cd')}>Chiến dịch</button>
          <button className={xem === 'nk' ? 'on' : ''} onClick={() => setXem('nk')}>Nhật ký</button>
        </div>
        {dang && <span className="sc5-pham">Đang lưu…</span>}
      </div>
      {xem === 'ch' && <QlCuaHang d={d} lam={lam} />}
      {xem === 'sp' && <QlSanPham d={d} lam={lam} />}
      {xem === 'cd' && <QlChienDich d={d} lam={lam} />}
      {xem === 'nk' && <QlNhatKy user={user} lan={lan} />}
    </div>);
}

function NutGo({ onGo, chu = 'Gỡ' }) {
  const [hoi, setHoi] = useState(false);
  useEffect(() => { if (!hoi) return undefined; const t = setTimeout(() => setHoi(false), 4000); return () => clearTimeout(t); }, [hoi]);
  return hoi
    ? <button className="sc5-go chac" onClick={(e) => { e.stopPropagation(); setHoi(false); onGo(); }}>Xác nhận {chu.toLowerCase()}</button>
    : <button className="sc5-go" onClick={(e) => { e.stopPropagation(); setHoi(true); }}>{chu}</button>;
}

function QlCuaHang({ d, lam }) {
  const dsKv = useMemo(() => [...new Set([...d.ds_ch.map((c) => c.kv), ...d.ch_khac.map((c) => c.kv)].filter(Boolean))].sort(), [d]);
  const [ma, setMa] = useState('');
  const [kv, setKv] = useState('');
  const [bd, setBd] = useState(isoVN());   // '' = chưa triển khai
  const [nh, setNh] = useState('');
  const [tim, setTim] = useState('');
  const [sx, setSx] = useState({ k: 'kv', tang: true });
  const chCh = d.ch_khac.find((c) => c.ma_ch === ma);
  useEffect(() => { if (chCh?.kv) setKv(chCh.kv); }, [chCh]);
  const them = async () => {
    if (!ma) return;
    const bao = (x) => `Đã thêm ${x?.ten || ma} vào chiến dịch. Cửa hàng được đề nghị hàng sale ngay.`;
    let kq = await lam('them_ch', { ma_ch: ma, kv, bat_dau: bd, nhom: nh }, bd ? bao : null);
    if (kq && !bd) kq = await lam('sua_ch', { ma_ch: ma, bat_dau: '' }, bao(kq));
    if (kq) { setMa(''); setKv(''); setNh(''); }
  };
  const loc = d.ds_ch.filter((c) => !tim || kd(`${c.ten} ${c.ma_ch} ${c.kv}`).includes(kd(tim)));
  const dong = sapXep(loc, sx, { ten: (c) => c.ten, kv: (c) => `${c.kv || ''} ${c.ten}`, nhom: (c) => tenNhomSale(c.nhom), bat_dau: (c) => c.bat_dau || '9999' });
  const soDa = d.ds_ch.filter((c) => c.bat_dau).length;
  return (<>
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Thêm cửa hàng vào chiến dịch</h2></div>
      <div className="sc5-form">
        <label className="rong"><span>Cửa hàng</span>
          <Sel value={ma} onChange={setMa} placeholder="Chọn cửa hàng" timKiem
            options={d.ch_khac.map((c) => ({ value: c.ma_ch, label: c.ten, sub: `${c.ma_ch}${c.kv ? ' · ' + c.kv : ''}` }))} /></label>
        <label><span>Khu vực</span><Sel value={kv} onChange={setKv} placeholder="Chọn khu vực" options={dsKv.map((k) => ({ value: k, label: k }))} /></label>
        <label><span>Nhóm sale</span><Sel value={nh} onChange={setNh} placeholder="Chưa phân nhóm" options={opNhom()} /></label>
        <label><span>Ngày triển khai</span>
          <div className="sc5-form-ngay">
            {bd ? <DateBox value={bd} onChange={setBd} /> : <span className="sc5-o-tinh">Chưa triển khai</span>}
            <button className="sc5-nut phu" onClick={() => setBd(bd ? '' : isoVN())}>{bd ? 'Chưa triển khai' : 'Chọn ngày'}</button>
          </div></label>
        <div className="nut"><button className="btn btn-ai" disabled={!ma} onClick={them}>Thêm vào chiến dịch</button></div>
      </div>
      <p className="sc5-ghi">Ngày triển khai là mốc tính doanh thu và so sánh trước / sau của riêng cửa hàng đó. Để trống nếu chưa triển khai. Cửa hàng được đề nghị mã sale ngay khi thêm để kịp có hàng.</p>
    </section>

    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Cửa hàng trong chiến dịch<small>{fmt(d.ds_ch.length)} cửa hàng · {fmt(soDa)} đã triển khai · {fmt(d.ds_ch.length - soDa)} chưa triển khai</small></h2>
        <label className="sc5-tim">
          <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm cửa hàng" aria-label="Tìm cửa hàng" />
          {tim && <button onClick={() => setTim('')} aria-label="Xóa nội dung tìm">×</button>}
        </label>
      </div>
      <div className="sc5-bang-o keo">
        <table className="sc5-bang sc5-qlch">
          <colgroup><col className="c-ten" /><col className="c-sel" /><col className="c-sel" /><col className="c-ngay" /><col className="c-so" /><col className="c-so" /><col className="c-go" /></colgroup>
          <thead><tr>
            <Th k="ten" sx={sx} onSx={setSx} trai cls="dinh d0">Cửa hàng</Th>
            <Th k="kv" sx={sx} onSx={setSx} trai>Khu vực</Th>
            <Th k="nhom" sx={sx} onSx={setSx} trai>Nhóm sale</Th>
            <Th k="bat_dau" sx={sx} onSx={setSx} trai>Ngày triển khai</Th>
            <Th k="so_ma" sx={sx} onSx={setSx} title="Số mã sale đang có tồn tại cửa hàng">Mã sale có tồn</Th>
            <Th k="ton" sx={sx} onSx={setSx} title="Tổng số cái hàng sale đang tồn tại cửa hàng">Tồn hàng sale</Th>
            <th />
          </tr></thead>
          <tbody>{dong.map((c) => (
            <tr key={c.ma_ch} className="khong-bam">
              <td className="trai ten dinh d0"><b>{c.ten}</b><small>{c.ma_ch}</small></td>
              <td className="trai o"><Sel value={c.kv || ''} onChange={(v) => lam('sua_ch', { ma_ch: c.ma_ch, kv: v }, 'Đã đổi khu vực')} options={dsKv.map((k) => ({ value: k, label: k }))} /></td>
              <td className="trai o"><Sel value={c.nhom || ''} onChange={(v) => lam('sua_ch', { ma_ch: c.ma_ch, nhom: v }, `${c.ten}: ${tenNhomSale(v)}`)} options={opNhom()} /></td>
              <td className="trai o"><div className="sc5-form-ngay">
                {c.bat_dau ? <DateBox value={c.bat_dau} onChange={(v) => v && lam('sua_ch', { ma_ch: c.ma_ch, bat_dau: v }, `Đã đổi ngày triển khai ${c.ten}: ${ngayVN(v)}`)} />
                  : <DateBox value="" onChange={(v) => v && lam('sua_ch', { ma_ch: c.ma_ch, bat_dau: v }, `Đã đặt ngày triển khai ${c.ten}: ${ngayVN(v)}`)} />}
                {c.bat_dau && <button className="sc5-go nhe" title="Đặt lại là chưa triển khai" onClick={() => lam('sua_ch', { ma_ch: c.ma_ch, bat_dau: '' }, `${c.ten}: chưa triển khai`)}>Bỏ ngày</button>}
              </div></td>
              <td className="so">{fmt(c.so_ma)}</td><td className="so">{fmt(c.ton)}</td>
              <td><NutGo onGo={() => lam('bo_ch', { ma_ch: c.ma_ch }, `Đã gỡ ${c.ten} khỏi chiến dịch`)} /></td>
            </tr>))}
            {!dong.length && <tr><td colSpan={7} className="sc5-trong">Không có cửa hàng nào khớp.</td></tr>}
          </tbody>
          <tfoot><tr><td className="trai" colSpan={4}><b>{fmt(dong.length)} cửa hàng</b></td>
            <td className="so">{fmt(dong.reduce((s, c) => s + (c.so_ma || 0), 0))}</td><td className="so">{fmt(dong.reduce((s, c) => s + (c.ton || 0), 0))}</td><td /></tr></tfoot>
        </table>
      </div>
    </section>
  </>);
}

const LOC_SP = [['', 'Tất cả'], ['kho', 'Kho tổng còn hàng'], ['het', 'Kho tổng hết hàng'], ['th', 'Đang thu hồi'], ['ngoai', 'Không có trong danh mục']];
function QlSanPham({ d, lam }) {
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState('');
  const [dan, setDan] = useState('');
  const [kqDan, setKqDan] = useState(null);
  const [sx, setSx] = useState({ k: 'mtc', tang: true });
  const [gioi, setGioi] = useState(200);
  const dem = useMemo(() => ({ '': d.ds_sp.length, kho: d.ds_sp.filter((r) => r.kho > 0).length, het: d.ds_sp.filter((r) => r.dm && !r.kho).length,
    th: d.ds_sp.filter((r) => r.th).length, ngoai: d.ds_sp.filter((r) => !r.dm).length }), [d]);
  const ds = useMemo(() => {
    const k = q.trim().toUpperCase();
    return d.ds_sp.filter((r) => (loc === '' || (loc === 'kho' && r.kho > 0) || (loc === 'het' && r.dm && !r.kho) || (loc === 'th' && r.th) || (loc === 'ngoai' && !r.dm))
      && (!k || [r.bc, r.sku, r.mtc, r.ma_me].some((x) => String(x || '').toUpperCase().includes(k))));
  }, [d, q, loc]);
  const dong = sapXep(ds, sx, { mtc: (r) => r.mtc, ma_me: (r) => r.ma_me || '', nganh: (r) => r.nganh || '', ngay: (r) => r.ngay || '' });
  const themDan = async () => {
    const ds2 = dan.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const p = l.split(/\t|;|,(?=\s*\d)|\s{2,}|\s+(?=\d[\d.\s]*$)/).map((x) => x.trim()).filter(Boolean);
      return { ma: p[0], gia: p[1] || '', gia_goc: p[2] || '' };
    }).filter((x) => x.ma && !/^(barcode|mã|ma|sku)/i.test(x.ma));
    if (!ds2.length) return;
    const kq = await lam('them_sp', { ds: ds2 }, (x) => `Đã thêm ${fmt(x?.them)} mã, cập nhật giá ${fmt(x?.sua)} mã${x?.khong?.length ? ` · ${x.khong.length} dòng chưa nhận` : ''}`);
    if (kq) { setKqDan(kq); if (!kq.khong?.length) setDan(''); }
  };
  return (<>
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Thêm mã hoặc cập nhật giá sale</h2></div>
      <textarea className="sc5-dan-o" value={dan} onChange={(e) => setDan(e.target.value)}
        placeholder={'Dán từ Excel — mỗi dòng: mã (barcode, SKU hoặc mã tham chiếu) · giá sale · giá gốc (không bắt buộc)\n2240000233024\t400000\nNS008ATG-XM156-XL\t250000\t650000'} />
      <div className="sc5-form-chan">
        <button className="btn btn-ai" disabled={!dan.trim()} onClick={themDan}>Thêm và cập nhật giá</button>
        <span className="sc5-ghi">Mã đã có trong chiến dịch sẽ được cập nhật giá. Mã phải có trong danh mục sản phẩm.</span>
      </div>
      {kqDan?.khong?.length > 0 && <div className="odn-bao vang"><b>{kqDan.khong.length} dòng chưa nhận</b>
        <code>{kqDan.khong.slice(0, 30).map((x) => `${x.ma}: ${x.ly_do}`).join('\n')}{kqDan.khong.length > 30 ? '\n…' : ''}</code></div>}
    </section>

    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Mã sale trong chiến dịch<small>{fmt(d.ds_sp.length)} mã</small></h2>
        <label className="sc5-tim">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm barcode, SKU, mã, mẫu" aria-label="Tìm mã" />
          {q && <button onClick={() => setQ('')} aria-label="Xóa nội dung tìm">×</button>}
        </label>
      </div>
      <div className="sc5-ky nho" role="group" aria-label="Lọc mã">
        {LOC_SP.map(([k, t]) => <button key={k || 'all'} className={loc === k ? 'on' : ''} onClick={() => setLoc(k)}>{t} <i>{fmt(dem[k])}</i></button>)}
      </div>
      <div className="sc5-bang-o keo">
        <table className="sc5-bang sc5-qlsp">
          <colgroup><col className="c-ma" /><col /><col /><col /><col /><col /><col /><col /><col /><col className="c-go" /></colgroup>
          <thead><tr>
            <Th k="mtc" sx={sx} onSx={setSx} trai cls="dinh d0">Mã</Th><Th k="ma_me" sx={sx} onSx={setSx} trai>Mẫu</Th><Th k="nganh" sx={sx} onSx={setSx}>Ngành</Th>
            <Th k="gia_goc" sx={sx} onSx={setSx}>Giá gốc</Th><Th k="gia" sx={sx} onSx={setSx}>Giá sale</Th><Th k="ngay" sx={sx} onSx={setSx}>Áp dụng từ</Th>
            <Th k="th" sx={sx} onSx={setSx} title="Mã đang thu hồi: cửa hàng ngoài chiến dịch bị khóa, cửa hàng sale được đề nghị">Thu hồi</Th>
            <Th k="kho" sx={sx} onSx={setSx}>Kho tổng</Th><Th k="ton_ch" sx={sx} onSx={setSx}>Tồn tại cửa hàng sale</Th><th />
          </tr></thead>
          <tbody>
            {!dong.length && <tr><td colSpan={10} className="sc5-trong">Không có mã nào khớp.</td></tr>}
            {dong.slice(0, gioi).map((r) => (
              <tr key={r.bc} className="khong-bam">
                <td className="trai ten dinh d0"><b>{r.mtc}</b><small>{r.bc}{!r.dm && <em className="do"> · không có trong danh mục</em>}</small></td>
                <td className="trai">{r.ma_me || '—'}</td><td className="so">{r.nganh || '—'}</td>
                <td className="so mo">{fmt(r.gia_goc)}</td><td className="so dam">{fmt(r.gia)}</td><td className="so">{r.ngay ? ngayVN(r.ngay).slice(0, 5) : '—'}</td>
                <td>{r.th ? <span className="sc5-the-so cam">Thu hồi</span> : <span className="sc5-mo">—</span>}</td>
                <td className="so">{r.kho ? fmt(r.kho) : <span className="sc5-mo">0</span>}</td>
                <td className="so">{r.ton_ch ? <>{fmt(r.ton_ch)}<small className="sc5-phu">{r.so_ch} cửa hàng</small></> : <span className="sc5-mo">—</span>}</td>
                <td><NutGo onGo={() => lam('bo_sp', { ds: [r.bc] }, `Đã gỡ ${r.mtc} khỏi chiến dịch`)} /></td>
              </tr>))}
          </tbody>
          <tfoot><tr><td className="trai" colSpan={7}><b>{fmt(dong.length)} mã</b></td><td className="so">{fmt(dong.reduce((s, r) => s + (r.kho || 0), 0))}</td>
            <td className="so">{fmt(dong.reduce((s, r) => s + (r.ton_ch || 0), 0))}</td><td /></tr></tfoot>
        </table>
      </div>
      {dong.length > gioi && <div className="sc5-them"><button className="sc5-nut phu" onClick={() => setGioi((g) => g + 300)}>Xem thêm {fmt(Math.min(300, dong.length - gioi))} mã</button></div>}
    </section>
  </>);
}

function QlChienDich({ d, lam }) {
  const cd = d.chien_dich || {};
  const [ten, setTen] = useState(cd.ten || '');
  const [bd, setBd] = useState(cd.bat_dau || '');
  const [mo, setMo] = useState(cd.mo_ta || '');
  const doiTt = (tt) => lam('chien_dich', { trang_thai: tt }, `Chiến dịch: ${TT_CD[tt][0]}`);
  return (<>
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Thông tin chiến dịch</h2></div>
      <div className="sc5-form ba">
        <label className="rong"><span>Tên chiến dịch</span><input className="sc5-o" value={ten} onChange={(e) => setTen(e.target.value)} /></label>
        <label><span>Ngày bắt đầu chiến dịch</span><DateBox value={bd} onChange={setBd} /></label>
        <label className="ca"><span>Ghi chú</span><input className="sc5-o" value={mo} onChange={(e) => setMo(e.target.value)} placeholder="Mục tiêu, ghi chú triển khai" /></label>
        <div className="nut"><button className="btn btn-ai" onClick={() => lam('chien_dich', { ten, bat_dau: bd, mo_ta: mo }, 'Đã lưu thông tin chiến dịch')}>Lưu</button></div>
      </div>
    </section>
    <QlNhomSale d={d} lam={lam} />
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Trạng thái chiến dịch</h2></div>
      <div className="sc5-seg lon" role="group" aria-label="Trạng thái">
        {Object.entries(TT_CD).map(([k, [t]]) => <button key={k} className={cd.trang_thai === k ? 'on' : ''} onClick={() => cd.trang_thai !== k && doiTt(k)}>{t}</button>)}
      </div>
      <ul className="sc5-chu">
        <li>Đang chạy: cửa hàng trong danh sách được đề nghị mọi mã sale, kể cả mã đang thu hồi.</li>
        <li>Tạm dừng hoặc Đã kết thúc: thôi mở khóa, đề nghị hàng trở lại như bình thường. Báo cáo vẫn xem được đầy đủ.</li>
      </ul>
    </section>
  </>);
}

// ===== NEW - 3.220.0 (SQL 364): NHÓM SALE — đổi tên / thêm / bỏ nhóm. Cửa hàng giữ mã nhóm nên đổi tên không ảnh hưởng số liệu. =====
const nhomGoc = (d) => (d.chien_dich?.nhom_ds?.length ? d.chien_dich.nhom_ds
  : Object.entries(NHOM_SALE).map(([ma, [ten, mo_ta]]) => ({ ma, ten, mo_ta })));
function QlNhomSale({ d, lam }) {
  const goc = useMemo(() => nhomGoc(d).map((g) => ({ ma: String(g.ma), ten: g.ten || '', mo_ta: g.mo_ta || '' })), [d]);
  const [ds, setDs] = useState(goc);
  useEffect(() => { setDs(goc); }, [goc]);
  const dem = useMemo(() => d.ds_ch.reduce((m, c) => { if (c.nhom) m[c.nhom] = (m[c.nhom] || 0) + 1; return m; }, {}), [d]);
  const sua = (i, k, v) => setDs((a) => a.map((g, j) => (j === i ? { ...g, [k]: v } : g)));
  const them = () => setDs((a) => { const ma = String(Math.max(0, ...a.map((g) => Number(g.ma) || 0)) + 1); return [...a, { ma, ten: 'Nhóm ' + ma, mo_ta: '' }]; });
  const doi = JSON.stringify(ds) !== JSON.stringify(goc);
  const loi = ds.some((g) => !g.ten.trim()) ? 'Tên nhóm không được để trống'
    : new Set(ds.map((g) => g.ten.trim().toLowerCase())).size < ds.length ? 'Hai nhóm đang trùng tên' : '';
  const luu = () => lam('nhom', { ds: ds.map((g) => ({ ma: g.ma, ten: g.ten.trim(), mo_ta: g.mo_ta.trim() })) }, 'Đã lưu nhóm sale');
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Nhóm sale<small>Đổi tên, thêm hoặc bỏ nhóm. Tên mới hiện ngay ở mọi màn Sale cửa hàng, Chia hàng cửa hàng sale và file in.</small></h2></div>
      <div className="sc5-nhd">
        <div className="sc5-nhd-dau"><span>Tên nhóm</span><span>Mô tả</span><span className="so">Cửa hàng</span><span /></div>
        {ds.map((g, i) => (
          <div key={g.ma} className="sc5-nhd-dong">
            <input className="sc5-o" value={g.ten} onChange={(e) => sua(i, 'ten', e.target.value)} aria-label={'Tên nhóm ' + g.ma} />
            <input className="sc5-o" value={g.mo_ta} onChange={(e) => sua(i, 'mo_ta', e.target.value)} placeholder="Ví dụ: DT TB trên 100 triệu / tháng" aria-label={'Mô tả nhóm ' + g.ma} />
            <span className="so">{fmt(dem[g.ma] || 0)}</span>
            {dem[g.ma] ? <span className="sc5-mo" title="Chuyển hết cửa hàng sang nhóm khác mới bỏ được nhóm này">—</span>
              : <button className="sc5-go" onClick={() => setDs((a) => a.filter((_, j) => j !== i))}>Bỏ</button>}
          </div>))}
      </div>
      <div className="sc5-form-chan">
        <button className="sc5-nut phu" onClick={them}>Thêm nhóm</button>
        <button className="btn btn-ai" disabled={!doi || !!loi} onClick={luu}>Lưu nhóm sale</button>
        {loi ? <span className="sc5-ghi sc5-nhd-loi">{loi}</span> : doi ? <span className="sc5-ghi">Có thay đổi chưa lưu</span> : null}
      </div>
    </section>);
}

// ===== NEW - 3.213.0: NHẬT KÝ THAY ĐỔI =====
const NK_VAI = { ADMIN: 'Quản trị', DIEU_PHOI: 'Điều phối' };
const NK_LOAI = [['', 'Tất cả'], ['ds', 'Cửa hàng'], ['sp', 'Mã sale'], ['cd', 'Chiến dịch']];
const NK_TRUONG = {
  ds: { bat_dau: 'Ngày triển khai', nhom: 'Nhóm sale', khu_vuc: 'Khu vực', ghi_chu: 'Ghi chú', dt_tb_thang: 'DT TB tháng', ma_ch: 'Mã cửa hàng' },
  sp: { gia_sale: 'Giá sale', gia_goc: 'Giá gốc', ngay_ap_dung: 'Áp dụng từ', sku: 'SKU', ma_tham_chieu: 'Mã', ma_me: 'Mẫu', nganh: 'Ngành' },
  cd: { ten: 'Tên chiến dịch', trang_thai: 'Trạng thái', bat_dau: 'Ngày bắt đầu', mo_ta: 'Ghi chú', nhom_ds: 'Nhóm sale' },
};
const nkGio = (s) => {
  const t = new Date(s); const o = { timeZone: 'Asia/Ho_Chi_Minh' };
  return { ngay: t.toLocaleDateString('vi-VN', { ...o, day: '2-digit', month: '2-digit', year: 'numeric' }),
    gio: t.toLocaleTimeString('vi-VN', { ...o, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) };
};
const nkGt = (bang, k, v) => {
  if (k === 'bat_dau' && bang === 'ds' && !v) return 'chưa triển khai';
  if (k === 'nhom') return tenNhomSale(v);
  if (k === 'nhom_ds') return Array.isArray(v) && v.length ? v.map((g) => g.ten).join(' · ') : 'trống';   // NEW - 3.220.0
  if (v === null || v === undefined || v === '') return 'trống';
  if (k === 'trang_thai') return TT_CD[v]?.[0] || v;
  if (/^(bat_dau|ngay_ap_dung)$/.test(k)) return ngayVN(v);
  if (/^(gia_sale|gia_goc|dt_tb_thang)$/.test(k)) return fmt(Number(v));
  return String(v);
};
const nkNhan = (bang, k) => NK_TRUONG[bang]?.[k] || k;
const NK_BO_QUA = new Set(['chien_dich_id', 'id', 'tao_luc', 'ma_ch', 'barcode', 'sku', 'ma_me', 'nganh']);

// Gộp: mã sale cùng 1 lần lưu → 1 dòng; "thêm cửa hàng" + "bỏ ngày" ngay sau (cùng người, < 15 giây) → 1 dòng thêm.
function nkGop(ds) {
  const tang = [...ds].sort((a, b) => (a.luc < b.luc ? -1 : a.luc > b.luc ? 1 : a.id - b.id));
  const ra = []; const nhomSp = new Map();
  tang.forEach((x) => {
    if (x.bang === 'sp') {
      const k = `${x.lan}|${x.nguoi_ma}`;
      if (nhomSp.has(k)) { const g = nhomSp.get(k); g.con.push(x); g.luc = x.luc; return; }
      const g = { ...x, con: [x] }; nhomSp.set(k, g); ra.push(g); return;
    }
    const tr = ra[ra.length - 1];
    if (x.bang === 'ds' && x.hd === 'sua' && tr && tr.bang === 'ds' && tr.hd === 'them' && tr.khoa === x.khoa && tr.nguoi_ma === x.nguoi_ma
      && (new Date(x.luc) - new Date(tr.luc)) < 15000) { tr.sau = { ...tr.sau, ...x.sau }; return; }
    ra.push({ ...x });
  });
  return ra.map((x) => ({ ...x, ...nkMoTa(x) }));
}

function nkMoTa(x) {
  const dong = [];
  if (x.bang === 'sp') {
    const dem = { them: 0, sua: 0, bo: 0 };
    x.con.forEach((c) => { dem[c.hd] = (dem[c.hd] || 0) + 1; });
    const loai = Object.keys(dem).filter((k) => dem[k]);
    const viec = loai.length > 1 ? ['sua', 'Thêm / sửa / gỡ mã'] : dem.them ? ['them', 'Thêm mã'] : dem.bo ? ['bo', 'Gỡ mã'] : ['sua', 'Sửa giá mã'];
    x.con.slice(0, 8).forEach((c) => {
      const ten = c.ten || c.khoa;
      if (c.hd === 'them') dong.push({ nhan: ten, moi: `giá sale ${nkGt('sp', 'gia_sale', c.sau?.gia_sale)}` });
      else if (c.hd === 'bo') dong.push({ nhan: ten, moi: 'gỡ khỏi chiến dịch', cu: `giá sale ${nkGt('sp', 'gia_sale', c.truoc?.gia_sale)}` });
      else Object.keys(c.sau || {}).forEach((k) => dong.push({ nhan: `${ten} · ${nkNhan('sp', k)}`, cu: nkGt('sp', k, c.truoc?.[k]), moi: nkGt('sp', k, c.sau[k]) }));
    });
    if (x.con.length > 8) dong.push({ them: `… và ${fmt(x.con.length - 8)} mã khác` });
    const tom = [dem.them && `thêm ${fmt(dem.them)}`, dem.sua && `sửa ${fmt(dem.sua)}`, dem.bo && `gỡ ${fmt(dem.bo)}`].filter(Boolean).join(' · ');
    return { viec, doi: x.con.length === 1 ? (x.con[0].ten || x.khoa) : `${fmt(x.con.length)} mã`, doiPhu: x.con.length === 1 ? x.khoa : tom, dong };
  }
  if (x.hd === 'ghi') return { viec: ['ghi', 'Ghi chú'], doi: '—', doiPhu: '', dong: [{ chu: x.sau?.ghi_chu || '' }] };
  if (x.bang === 'cd') {
    Object.keys(x.sau || x.truoc || {}).filter((k) => !NK_BO_QUA.has(k)).forEach((k) => dong.push({ nhan: nkNhan('cd', k), cu: x.truoc ? nkGt('cd', k, x.truoc[k]) : null, moi: x.sau ? nkGt('cd', k, x.sau[k]) : 'đã xóa' }));
    return { viec: [x.hd, x.hd === 'them' ? 'Tạo chiến dịch' : x.hd === 'bo' ? 'Xóa chiến dịch' : 'Sửa chiến dịch'], doi: 'Chiến dịch', doiPhu: '', dong };
  }
  if (x.hd === 'them') {
    ['nhom', 'bat_dau', 'khu_vuc', 'ghi_chu'].forEach((k) => { if (x.sau && (k in x.sau) && (x.sau[k] || k === 'bat_dau' || k === 'nhom')) dong.push({ nhan: nkNhan('ds', k), moi: nkGt('ds', k, x.sau[k]) }); });
    return { viec: ['them', 'Thêm cửa hàng'], doi: x.ten || x.khoa, doiPhu: x.khoa, dong };
  }
  if (x.hd === 'bo') {
    dong.push({ nhan: 'Lúc gỡ', moi: `${nkGt('ds', 'nhom', x.truoc?.nhom)} · ${x.truoc?.bat_dau ? 'triển khai ' + ngayVN(x.truoc.bat_dau) : 'chưa triển khai'}` });
    return { viec: ['bo', 'Gỡ cửa hàng'], doi: x.ten || x.khoa, doiPhu: x.khoa, dong };
  }
  Object.keys(x.sau || {}).filter((k) => !NK_BO_QUA.has(k)).forEach((k) => dong.push({ nhan: nkNhan('ds', k), cu: nkGt('ds', k, x.truoc?.[k]), moi: nkGt('ds', k, x.sau[k]) }));
  return { viec: ['sua', 'Sửa cửa hàng'], doi: x.ten || x.khoa, doiPhu: x.khoa, dong };
}

function QlNhatKy({ user, lan }) {
  const [dl, setDl] = useState(null);
  const [loi, setLoi] = useState('');
  const [loai, setLoai] = useState('');
  const [tim, setTim] = useState('');
  const [sx, setSx] = useState({ k: 'luc', tang: false });
  const [gioi, setGioi] = useState(200);
  useEffect(() => {
    let huy = false;
    sb.rpc('fn_sale_ch_nhat_ky', { p_token: user.token }).then(({ data, error }) => {
      if (huy) return;
      if (error) setLoi(error.message); else { setDl(data); setLoi(''); }
    });
    return () => { huy = true; };
  }, [user.token, lan]);
  const ds = useMemo(() => nkGop(dl?.ds || []), [dl]);
  const dem = useMemo(() => ({ '': ds.length, ds: ds.filter((x) => x.bang === 'ds').length, sp: ds.filter((x) => x.bang === 'sp').length, cd: ds.filter((x) => x.bang === 'cd').length }), [ds]);
  const loc = useMemo(() => {
    const q = kd(tim.trim());
    return ds.filter((x) => (!loai || x.bang === loai) && (!q || kd([x.nguoi_ten, x.nguoi_ma, x.doi, x.doiPhu, x.khoa,
      ...x.dong.map((l) => `${l.nhan || ''} ${l.cu || ''} ${l.moi || ''} ${l.chu || ''} ${l.them || ''}`)].join(' ')).includes(q)));
  }, [ds, loai, tim]);
  const dong = sapXep(loc, sx, { luc: (x) => x.luc, nguoi: (x) => x.nguoi_ten || '', viec: (x) => x.viec[1], doi: (x) => x.doi || '' });
  if (loi) return <div className="odn-bao do">Không tải được nhật ký: {loi}</div>;
  if (!dl) return <div className="sc5-cho">Đang tải nhật ký…</div>;
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Nhật ký thay đổi<small>{fmt(ds.length)} lần thay đổi · ghi từ {dl.tu ? nkGio(dl.tu).ngay : '18/12/2026'}</small></h2>
        <label className="sc5-tim">
          <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm người sửa, cửa hàng, mã" aria-label="Tìm trong nhật ký" />
          {tim && <button onClick={() => setTim('')} aria-label="Xóa nội dung tìm">×</button>}
        </label>
      </div>
      <div className="sc5-ky nho" role="group" aria-label="Lọc nhật ký">
        {NK_LOAI.map(([k, t]) => <button key={k || 'all'} className={loai === k ? 'on' : ''} onClick={() => setLoai(k)}>{t} <i>{fmt(dem[k])}</i></button>)}
      </div>
      <div className="sc5-bang-o keo">
        <table className="sc5-bang sc5-qlnk">
          <colgroup><col className="c-stt" /><col className="c-gio" /><col className="c-nguoi" /><col className="c-viec" /><col className="c-doi" /><col /></colgroup>
          <thead><tr>
            <th>#</th>
            <Th k="luc" sx={sx} onSx={setSx}>Thời gian</Th>
            <Th k="nguoi" sx={sx} onSx={setSx} trai>Người sửa</Th>
            <Th k="viec" sx={sx} onSx={setSx}>Việc</Th>
            <Th k="doi" sx={sx} onSx={setSx} trai>Cửa hàng / mã</Th>
            <th className="trai">Thay đổi</th>
          </tr></thead>
          <tbody>
            {!dong.length && <tr><td colSpan={6} className="sc5-trong">{ds.length ? 'Không có thay đổi nào khớp.' : 'Chưa có thay đổi nào từ khi bật nhật ký.'}</td></tr>}
            {dong.slice(0, gioi).map((x, i) => {
              const g = nkGio(x.luc);
              return (
                <tr key={`${x.bang}-${x.id}`} className="khong-bam">
                  <td className="so mo">{i + 1}</td>
                  <td className="so sc5-nk-gio"><b>{g.gio}</b><small>{g.ngay}</small></td>
                  <td className="trai ten" title={x.ip ? `Máy: ${x.ip}` : undefined}>
                    <b>{x.nguoi_ten || x.nguoi_ma || 'Không rõ'}</b>
                    <small>{x.nguon === 'sql' && !x.vai_tro ? (x.nguoi_ma && x.nguoi_ma !== 'postgres' ? `${x.nguoi_ma} · sửa trên máy chủ` : 'sửa trên máy chủ') : [x.nguoi_ma, NK_VAI[x.vai_tro] || x.vai_tro].filter(Boolean).join(' · ')}</small>
                  </td>
                  <td><span className={'sc5-nk-viec ' + x.viec[0]}>{x.viec[1]}</span></td>
                  <td className="trai ten"><b>{x.doi}</b>{x.doiPhu && <small>{x.doiPhu}</small>}</td>
                  <td className="trai sc5-nk-td"><ul className="sc5-nk-ds">
                    {x.dong.map((l, j) => (l.chu ? <li key={j} className="chu">{l.chu}</li>
                      : l.them ? <li key={j} className="mo">{l.them}</li>
                        : <li key={j}><span className="nhan">{l.nhan}</span>{l.cu != null && <><s>{l.cu}</s><em>→</em></>}<b>{l.moi}</b></li>))}
                  </ul></td>
                </tr>);
            })}
          </tbody>
          <tfoot><tr><td className="trai" colSpan={6}><b>{fmt(dong.length)} lần thay đổi</b></td></tr></tfoot>
        </table>
      </div>
      {dong.length > gioi && <div className="sc5-them"><button className="sc5-nut phu" onClick={() => setGioi((n) => n + 300)}>Xem thêm {fmt(Math.min(300, dong.length - gioi))} dòng</button></div>}
      <p className="sc5-ghi">Ghi tự động mọi lần thêm, sửa, gỡ cửa hàng, mã sale và thông tin chiến dịch — cả từ app lẫn sửa trực tiếp trên máy chủ. Rê chuột vào tên người sửa để xem máy (IP) đã sửa.</p>
    </section>);
}
