// NEW - 3.187.0: QUẢN TRỊ › CÀI ĐẶT — mục tiêu tháng, phiên đang mở, đổi key.
//   Chỉ tài khoản quản trị chính sửa được; người khác chỉ xem. Mọi thay đổi ghi nhật ký.
import { useCallback, useEffect, useState } from 'react';
import { isoVN, Sel } from '../../lib/ui.jsx';
import { fmt, tien, n0, KHOI } from './chung.js';
import { Trong } from './Tab.jsx';

const KHOI_MT = [['TONG', 'Toàn công ty'], ['CH', KHOI.CH.ten], ['ONL', KHOI.ONL.ten], ['DOI', KHOI.DOI.ten]];
const gio = (s) => (s ? new Date(s).toLocaleString('vi', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const chiSo = (s) => String(s || '').replace(/\D/g, '');
const soO = (v) => (v == null || v === '' ? '' : Number(v).toLocaleString('vi'));
const thangDs = () => {
  const d = new Date(); d.setDate(1);
  return [-2, -1, 0, 1, 2].map((k) => { const x = new Date(d); x.setMonth(d.getMonth() + k); return isoVN(x).slice(0, 8) + '01'; });
};

export default function CaiDat({ goi, phien, baoToast, doi }) {
  const chu = !!phien.chu;
  return (<>
    {!chu && <div className="odn-bao vang">Chỉ tài khoản quản trị chính đổi được các thiết lập dưới đây. Anh / chị đang xem ở chế độ chỉ đọc.</div>}
    <MucTieu goi={goi} chu={chu} baoToast={baoToast} doi={doi} />
    <Phien goi={goi} chu={chu} baoToast={baoToast} />
    {chu && <DoiKey goi={goi} baoToast={baoToast} />}
  </>);
}

function MucTieu({ goi, chu, baoToast, doi }) {
  const [thang, setThang] = useState(isoVN().slice(0, 8) + '01');
  const [mt, setMt] = useState(null);
  const [sua, setSua] = useState({});
  const [luu, setLuu] = useState('');
  const tai = useCallback(() => {
    setMt(null);
    goi('fn_qt_tong', { p_tu: thang, p_den: thang }).then(({ data }) => {
      const m = data?.thang?.muc_tieu || {};
      setMt(m);
      setSua(Object.fromEntries(KHOI_MT.map(([k]) => [k, { dt: m[k]?.dt ?? '', sl: m[k]?.sl ?? '' }])));
    });
  }, [goi, thang]);
  useEffect(() => { tai(); }, [tai]);
  const ghi = async (k) => {
    const v = sua[k] || {};
    setLuu(k);
    const { error } = await goi('fn_qt_muc_tieu_luu', { p_thang: thang, p_khoi: k, p_dt: v.dt === '' ? null : n0(v.dt), p_sl: v.sl === '' ? null : n0(v.sl) });
    setLuu('');
    if (error) { baoToast(error.message); return; }
    baoToast(v.dt === '' && v.sl === '' ? 'Đã bỏ mục tiêu' : 'Đã lưu mục tiêu');
    tai(); doi();
  };
  const tenThang = (t) => `Tháng ${t.slice(5, 7)}/${t.slice(0, 4)}`;
  return (
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Mục tiêu tháng</b><span>doanh thu và số lượng, không gồm phụ kiện · dùng để tính tiến độ và dự báo cuối tháng</span></div>
      <div className="odn-loc">
        <Sel value={thang} onChange={setThang} options={thangDs().map((t) => ({ value: t, label: tenThang(t) }))} />
        {chu && <span className="odn-phu">Để trống cả hai ô rồi bấm Lưu để bỏ mục tiêu của khối đó.</span>}
      </div>
      {!mt ? <Trong chu="Đang tải mục tiêu…" /> : (
        <div className="odn-bang-khung">
          <table className="odn-bang sch-bang qt-bang">
            <thead><tr><th>Khối</th><th className="g">Doanh thu mục tiêu</th><th className="g">Số lượng mục tiêu</th><th>Người đặt</th>{chu && <th className="g" />}</tr></thead>
            <tbody>{KHOI_MT.map(([k, ten]) => (
              <tr key={k} className="khong-bam">
                <td><b>{ten}</b></td>
                {chu ? (<>
                  <td className="g"><input className="qt-o-so" type="text" inputMode="numeric" value={soO(sua[k]?.dt)} placeholder="—"
                    onChange={(e) => setSua((s) => ({ ...s, [k]: { ...s[k], dt: chiSo(e.target.value) } }))} /></td>
                  <td className="g"><input className="qt-o-so" type="text" inputMode="numeric" value={soO(sua[k]?.sl)} placeholder="—"
                    onChange={(e) => setSua((s) => ({ ...s, [k]: { ...s[k], sl: chiSo(e.target.value) } }))} /></td>
                </>) : (<>
                  <td className="g">{mt[k]?.dt ? tien(mt[k].dt) : '—'}</td><td className="g">{mt[k]?.sl ? fmt(mt[k].sl) : '—'}</td>
                </>)}
                <td>{mt[k] ? <>{mt[k].nguoi}<small className="sch-phu">{gio(mt[k].luc)}</small></> : '—'}</td>
                {chu && <td className="g"><button className="odn-nut-phu" disabled={luu === k} onClick={() => ghi(k)}>{luu === k ? 'Đang lưu…' : 'Lưu'}</button></td>}
              </tr>))}</tbody>
          </table>
        </div>)}
      <p className="sch-ghi">Toàn công ty có thể đặt riêng; nếu không, tiến độ toàn công ty chỉ so với nhịp bán hiện tại.</p>
    </section>
  );
}

function Phien({ goi, chu, baoToast }) {
  const [d, setD] = useState(null);
  const [dang, setDang] = useState('');
  const tai = useCallback(() => {
    const h = isoVN();
    goi('fn_qt_nhat_ky', { p_loc: { tu: h, den: h, ma: null, hd: 'dong_phien' } }).then(({ data }) => setD(data || { phien: [] }));
  }, [goi]);
  useEffect(() => { tai(); }, [tai]);
  const dong = async (token) => {
    setDang(token || 'all');
    const { data, error } = await goi('fn_qt_dong_phien', { p_phien: token || null });
    setDang('');
    if (error) { baoToast(error.message); return; }
    baoToast(`Đã đóng ${fmt(data?.so)} phiên`); tai();
  };
  const ds = d?.phien || [];
  const khac = ds.filter((p) => !p.cua_toi);
  const ch = d?.cau_hinh;
  return (
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Phiên Quản Trị đang mở</b><span>{d ? `${fmt(ds.length)} phiên` : ''}</span></div>
      {ch && <p className="sch-ghi">Mỗi phiên tự đóng sau {ch.phien_gio} giờ. Nhập sai key {ch.khoa_sau} lần thì tài khoản đó bị khoá {ch.khoa_phut} phút; nhiều tài khoản cùng nhập sai liên tục thì khoá chung.</p>}
      {!d ? <Trong chu="Đang tải…" /> : !ds.length ? <Trong chu="Không có phiên nào" /> : (
        <div className="odn-bang-khung">
          <table className="odn-bang sch-bang qt-bang">
            <thead><tr><th className="qt-stt">#</th><th>Người dùng</th><th className="g">Mở lúc</th><th className="g">Hết hạn</th><th>Địa chỉ mạng</th>{chu && <th className="g" />}</tr></thead>
            <tbody>{ds.map((p, i) => (
              <tr key={i} className="khong-bam"><td className="qt-stt">{i + 1}</td>
                <td><b>{p.ten || p.ma}</b><small className="sch-phu">{p.ma}{p.cua_toi ? ' · phiên này' : ''}</small></td>
                <td className="g qt-so">{gio(p.tao_luc)}</td><td className="g qt-so">{gio(p.het_han)}</td><td className="qt-so">{p.ip || '—'}</td>
                {chu && <td className="g">{!p.cua_toi && p.token && <button className="odn-nut-phu" disabled={!!dang} onClick={() => dong(p.token)}>Đóng</button>}</td>}
              </tr>))}</tbody>
          </table>
        </div>)}
      {chu && khac.length > 1 && <button className="odn-nut-phu" disabled={!!dang} onClick={() => dong(null)}>{dang === 'all' ? 'Đang đóng…' : `Đóng tất cả ${khac.length} phiên khác`}</button>}
    </section>
  );
}

function DoiKey({ goi, baoToast }) {
  const [cu, setCu] = useState('');
  const [moi, setMoi] = useState('');
  const [lai, setLai] = useState('');
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const hopLe = /^\S{6,32}$/.test(moi);
  const gui = async (e) => {
    e.preventDefault();
    setLoi('');
    if (!hopLe) { setLoi('Key mới cần 6–32 ký tự, không có khoảng trắng.'); return; }
    if (moi !== lai) { setLoi('Hai lần nhập key mới chưa khớp.'); return; }
    if (moi === cu) { setLoi('Key mới phải khác key hiện tại.'); return; }
    setDang(true);
    const { data, error } = await goi('fn_qt_doi_key', { p_key_cu: cu, p_key_moi: moi });
    setDang(false);
    if (error) { setLoi(error.message); return; }
    if (!data?.ok) { setLoi(data?.loi || 'Không đổi được key'); return; }
    setCu(''); setMoi(''); setLai('');
    baoToast(`Đã đổi key · đóng ${fmt(data.dong_phien)} phiên khác`);
  };
  const o = (v, set, nhan) => (
    <label className="qt-o-key"><span>{nhan}</span>
      <input type="password" value={v} onChange={(e) => set(e.target.value)} autoComplete="new-password" autoCapitalize="off" spellCheck={false} /></label>);
  return (
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Đổi key Quản Trị</b><span>đổi xong, mọi phiên khác đang mở sẽ bị đóng ngay</span></div>
      <form className="qt-doi-key" onSubmit={gui}>
        {o(cu, setCu, 'Key hiện tại')}{o(moi, setMoi, 'Key mới (6–32 ký tự)')}{o(lai, setLai, 'Nhập lại key mới')}
        <button className="btn btn-ai" type="submit" disabled={dang || !cu || !moi || !lai}>{dang ? 'Đang đổi…' : 'Đổi key'}</button>
      </form>
      {loi && <div className="odn-bao do">{loi}</div>}
      <p className="sch-ghi">Key được lưu dạng mã hoá một chiều — không ai đọc lại được, kể cả quản trị hệ thống.</p>
    </section>
  );
}
