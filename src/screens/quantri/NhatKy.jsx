// NEW - 3.187.0: QUẢN TRỊ › NHẬT KÝ — ai vào, làm gì, lúc nào.
//   Nhật ký Quản Trị (chỉ ghi thêm, không sửa / xoá được) + hoạt động toàn app theo nhịp sống của từng tài khoản.
import { useEffect, useMemo, useState } from 'react';
import { useSap } from '../../lib/bao-cao/thanhPhan.jsx';
import { DateBox, Sel, isoVN } from '../../lib/ui.jsx';
import { fmt, ngayVN } from './chung.js';
import { Trong } from './Tab.jsx';
import { MENU } from '../../App.jsx';

export const HD = {
  vao: 'Mở khoá Quản Trị', thoat: 'Khoá lại', mo_man: 'Mở thẻ', xem_so_lieu: 'Xem số liệu', xem_nhat_ky: 'Xem nhật ký',
  in_bao_cao: 'In báo cáo', xuat_excel: 'Xuất Excel', loc: 'Lọc', xem_chi_tiet: 'Xem chi tiết',
  doi_key: 'Đổi key', dong_phien: 'Đóng phiên', muc_tieu: 'Đặt mục tiêu',
};
const KQ = { ok: ['Thành công', 'ok'], sai_key: ['Sai key', 'do'], bi_khoa: ['Bị khoá tạm', 'do'], khong_quyen: ['Không có quyền', 'do'], sai_key_cu: ['Sai key hiện tại', 'do'] };
const TEN_MAN = Object.fromEntries(MENU.flatMap((g) => g.items.map((i) => [i.id, i.ten])));
const tenMan = (m) => TEN_MAN[m] || m || '—';
const gio = (s) => (s ? new Date(s).toLocaleString('vi', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
const thietBi = (ua) => {
  if (!ua) return '—';
  const may = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : 'Khác';
  const tdt = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : '';
  return [may, tdt].filter(Boolean).join(' · ');
};
const chiTiet = (r) => {
  const c = r.ct || {};
  if (r.hd === 'xem_so_lieu' || r.hd === 'xem_nhat_ky') return c.tu ? `${ngayVN(c.tu)} – ${ngayVN(c.den)}${c.ma ? ' · ' + c.ma : ''}` : '';
  if (r.hd === 'mo_man') return r.man || '';
  if (r.hd === 'vao' && r.kq === 'sai_key') return `còn ${c.con ?? '?'} lần`;
  if (r.hd === 'doi_key' && r.kq === 'ok') return `đóng ${c.dong_phien ?? 0} phiên khác`;
  if (r.hd === 'muc_tieu') return `${c.khoi} · tháng ${String(c.thang || '').slice(5, 7)}`;
  if (r.hd === 'dong_phien') return `${c.so ?? 0} phiên`;
  if (r.hd === 'in_bao_cao' || r.hd === 'xuat_excel') return c.ky || '';
  return '';
};
const truNgay = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() - n); return isoVN(d); };

export default function NhatKy({ goi }) {
  const [tu, setTu] = useState(truNgay(isoVN(), 6));
  const [den, setDen] = useState(isoVN());
  const [ma, setMa] = useState('');
  const [hd, setHd] = useState('');
  const [xem, setXem] = useState('qt');
  const [d, setD] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  useEffect(() => {
    let huy = false;
    setDang(true); setLoi('');
    goi('fn_qt_nhat_ky', { p_loc: { tu, den, ma: ma || null, hd: hd || null } }).then(({ data, error }) => {
      if (huy) return;
      setDang(false);
      if (error) { setLoi(error.message); return; }
      setD(data);
    });
    return () => { huy = true; };
  }, [tu, den, ma, hd, goi]);

  const nguoi = useMemo(() => {
    const m = new Map();
    for (const r of [...(d?.qt_nguoi || []), ...(d?.app || [])]) if (r.ma && !m.has(r.ma)) m.set(r.ma, r.ten || r.ma);
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], 'vi'));
  }, [d]);

  return (<>
    <div className="odn-loc">
      <DateBox label="Từ" value={tu} onChange={(v) => { setTu(v); if (v > den) setDen(v); }} />
      <DateBox label="Đến" value={den} onChange={(v) => { setDen(v); if (v < tu) setTu(v); }} />
      <Sel value={ma} onChange={setMa} placeholder="Người dùng" timKiem
        options={[{ value: '', label: 'Mọi người dùng' }, ...nguoi.map(([m, t]) => ({ value: m, label: t, sub: m }))]} />
      {xem === 'qt' && <Sel value={hd} onChange={setHd} placeholder="Hành động"
        options={[{ value: '', label: 'Mọi hành động' }, ...Object.entries(HD).map(([k, t]) => ({ value: k, label: t }))]} />}
      {(ma || hd) && <button className="odn-nut-phu" onClick={() => { setMa(''); setHd(''); }}>Bỏ lọc</button>}
      <span className="odn-phu">{dang ? 'Đang tải…' : d ? `${ngayVN(d.tu)} – ${ngayVN(d.den)}` : ''}</span>
    </div>
    <div className="tss-seg sch-the">
      {[['qt', 'Thao tác Quản Trị'], ['nguoi', 'Theo người (Quản Trị)'], ['app', 'Hoạt động toàn app'], ['phien', 'Phiên đang mở']].map(([k, t]) =>
        <button key={k} className={xem === k ? 'on' : ''} onClick={() => setXem(k)}>{t}</button>)}
    </div>
    {loi && <div className="odn-bao do">Không tải được nhật ký: {loi}</div>}
    {!d ? <Trong chu={dang ? 'Đang tải nhật ký…' : 'Chưa có dữ liệu'} />
      : xem === 'qt' ? <BangQt ds={d.qt || []} chonMa={setMa} />
        : xem === 'nguoi' ? <BangNguoi ds={d.qt_nguoi || []} chonMa={(m) => { setMa(m); setXem('qt'); }} />
          : xem === 'app' ? <BangApp ds={d.app || []} dong={d.app_dong || []} ma={ma} chonMa={setMa} />
            : <BangPhien ds={d.phien || []} cauHinh={d.cau_hinh} />}
  </>);
}

function BangQt({ ds, chonMa }) {
  const [rows, th] = useSap(ds, { k: 'id', d: -1 });
  if (!ds.length) return <Trong chu="Chưa có thao tác nào trong khoảng này" />;
  return (
    <div className="qt-bang-khung">
      <table className="odn-bang sch-bang qt-bang">
        <thead><tr><th className="qt-stt">#</th>{th('id', 'Lúc')}{th('ten', 'Người dùng')}{th('hd', 'Hành động')}{th('kq', 'Kết quả', 'g')}
          <th>Chi tiết</th>{th('ip', 'Địa chỉ mạng')}{th('ua', 'Thiết bị')}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.id} onClick={() => chonMa(r.ma)} title="Bấm để lọc theo người này">
            <td className="qt-stt">{i + 1}</td><td className="qt-so">{gio(r.luc)}</td>
            <td><b>{r.ten || r.ma}</b><small className="sch-phu">{r.ma} · {r.vai_tro}</small></td>
            <td>{HD[r.hd] || r.hd}</td>
            <td className="g"><span className={'odn-chip ' + (KQ[r.kq]?.[1] || 'xam')}>{KQ[r.kq]?.[0] || r.kq}</span></td>
            <td className="qt-man">{chiTiet(r)}</td><td className="qt-so">{r.ip || '—'}</td><td>{thietBi(r.ua)}</td>
          </tr>))}</tbody>
      </table>
      {ds.length >= 3000 && <p className="sch-ghi">Hiện 3.000 thao tác mới nhất — thu hẹp khoảng ngày để xem cũ hơn.</p>}
    </div>
  );
}

function BangNguoi({ ds, chonMa }) {
  const [rows, th] = useSap(ds, { k: 'lan_cuoi', d: -1 });
  if (!ds.length) return <Trong chu="Chưa ai vào Quản Trị trong khoảng này" />;
  return (
    <div className="qt-bang-khung">
      <table className="odn-bang sch-bang qt-bang">
        <thead><tr><th className="qt-stt">#</th>{th('ten', 'Người dùng')}{th('vai_tro', 'Vai trò')}{th('vao', 'Lần mở khoá', 'g')}
          {th('bi_chan', 'Bị chặn', 'g')}{th('thao_tac', 'Thao tác', 'g')}{th('so_ip', 'Số địa chỉ mạng', 'g')}{th('lan_cuoi', 'Lần cuối', 'g')}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.ma} onClick={() => chonMa(r.ma)} title="Bấm để xem từng thao tác">
            <td className="qt-stt">{i + 1}</td><td><b>{r.ten || r.ma}</b><small className="sch-phu">{r.ma}</small></td><td>{r.vai_tro}</td>
            <td className="g">{fmt(r.vao)}</td><td className="g">{r.bi_chan ? <span className="qt-nong">{fmt(r.bi_chan)}</span> : '—'}</td>
            <td className="g">{fmt(r.thao_tac)}</td><td className="g">{fmt(r.so_ip)}</td><td className="g qt-so">{gio(r.lan_cuoi)}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
}

function BangApp({ ds, dong, ma, chonMa }) {
  const ds2 = useMemo(() => ds.map((r) => ({ ...r, so_man: (r.man || []).length })), [ds]);
  const [rows, th] = useSap(ds2, { k: 'lan_cuoi', d: -1 });
  const [rows2, th2] = useSap(dong, { k: 'bd', d: -1 });
  if (!ds.length) return <Trong chu="Không có hoạt động trong khoảng này" />;
  return (<>
    <div className="qt-bang-khung">
      <table className="odn-bang sch-bang qt-bang">
        <thead><tr><th className="qt-stt">#</th>{th('ten', 'Người dùng')}{th('vai_tro', 'Vai trò')}{th('ma_ch', 'Cửa hàng', 'g')}
          {th('so_lan', 'Lượt mở', 'g')}{th('phut', 'Phút dùng', 'g')}{th('lan_dau', 'Lần đầu', 'g')}{th('lan_cuoi', 'Lần cuối', 'g')}{th('so_man', 'Màn đã mở')}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.ma} className={ma === r.ma ? 'qt-chon' : ''} onClick={() => chonMa(ma === r.ma ? '' : r.ma)} title="Bấm để xem từng lượt">
            <td className="qt-stt">{i + 1}</td><td><b>{r.ten || r.ma}</b><small className="sch-phu">{r.ma}</small></td><td>{r.vai_tro || '—'}</td>
            <td className="g">{r.ma_ch || '—'}</td><td className="g">{fmt(r.so_lan)}</td><td className="g">{fmt(r.phut)}</td>
            <td className="g qt-so">{gio(r.lan_dau)}</td><td className="g qt-so">{gio(r.lan_cuoi)}</td>
            <td className="qt-man">{(r.man || []).map(tenMan).join(', ')}</td>
          </tr>))}</tbody>
      </table>
    </div>
    {ma && (
      <section className="sch-khung">
        <div className="sch-khung-dau"><b>Từng lượt dùng app của {ma}</b><span>{fmt(dong.length)} lượt · mỗi nhịp ≈ 1 phút đang mở</span></div>
        {!dong.length ? <Trong chu="Không có lượt nào" /> : (
          <div className="qt-bang-khung">
            <table className="odn-bang sch-bang qt-bang">
              <thead><tr><th className="qt-stt">#</th>{th2('bd', 'Bắt đầu')}{th2('cuoi', 'Nhịp cuối')}{th2('man', 'Màn hình')}{th2('nhip', 'Số nhịp', 'g')}</tr></thead>
              <tbody>{rows2.map((r, i) => (
                <tr key={r.bd + i} className="khong-bam"><td className="qt-stt">{i + 1}</td><td className="qt-so">{gio(r.bd)}</td>
                  <td className="qt-so">{gio(r.cuoi)}</td><td>{tenMan(r.man)}</td><td className="g">{fmt(r.nhip)}</td></tr>))}</tbody>
            </table>
          </div>)}
      </section>)}
  </>);
}

function BangPhien({ ds, cauHinh }) {
  return (<>
    {cauHinh && <p className="sch-ghi">Mỗi phiên Quản Trị tự đóng sau {cauHinh.phien_gio} giờ. Nhập sai key {cauHinh.khoa_sau} lần thì tài khoản bị khoá {cauHinh.khoa_phut} phút.
      Key đổi lần cuối {gio(cauHinh.doi_luc)}{cauHinh.doi_boi ? ` bởi ${cauHinh.doi_boi === 'KHOI_TAO' ? 'lúc khởi tạo' : cauHinh.doi_boi}` : ''}.</p>}
    {!ds.length ? <Trong chu="Không có phiên nào đang mở" /> : (
      <div className="qt-bang-khung">
        <table className="odn-bang sch-bang qt-bang">
          <thead><tr><th className="qt-stt">#</th><th>Người dùng</th><th className="g">Mở lúc</th><th className="g">Hết hạn</th><th>Địa chỉ mạng</th></tr></thead>
          <tbody>{ds.map((r, i) => (
            <tr key={i} className="khong-bam"><td className="qt-stt">{i + 1}</td>
              <td><b>{r.ten || r.ma}</b><small className="sch-phu">{r.ma}{r.cua_toi ? ' · phiên này' : ''}</small></td>
              <td className="g qt-so">{gio(r.tao_luc)}</td><td className="g qt-so">{gio(r.het_han)}</td><td className="qt-so">{r.ip || '—'}</td></tr>))}</tbody>
        </table>
      </div>)}
  </>);
}
