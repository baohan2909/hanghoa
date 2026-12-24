// NEW - 3.241.0: BẢN ĐỒ CỬA HÀNG toàn quốc (gộp dự án NS MAP vào app) — SQL 390
// Danh sách cửa hàng lấy thẳng từ app (cua_hang + nhóm cửa hàng): cửa hàng đóng / mở mới tự cập nhật, không phải sửa tay ở nơi khác.
// Nền ảnh vệ tinh Esri (chuyển Đường phố được) · tìm cửa hàng · lọc khu vực · doanh thu hôm qua + TB/ngày 7 ngày (Mũ BH + Nón vải)
// · 3 cửa hàng gần nhất · Chỉ đường Google Maps · Quản trị kéo thả sửa vị trí (có nhật ký pt_map_nk).
// NEW - 3.241.1: gộp NS-MAP (SQL 391 pt_ch_ho_so): địa chỉ cửa hàng, vòng 200 / 500 / 700 m, bấm bản đồ để đo khoảng cách,
//   Street View, cảnh báo toạ độ lệch với NS-MAP, Quản trị sửa địa chỉ.
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from '../App.jsx';
import { IcRefresh, IcSearch } from '../lib/icons.jsx';
import { useTaiLai } from './pthcm/bd/tai.js';
import { goiPt, fmt, trieu, ngayVN, kmCach, n0 } from './pthcm/chung.js';
import { NEN, datNen, nenDaLuu, luuNen } from './pthcm/bd/nenBanDo.js';
import './nsmap/nsmap.css';

const KV_MAU = {
  'Hồ Chí Minh': '#D6006C', 'Hà Nội': '#E5484D', 'Bắc Trung Bộ': '#F2A01E', 'Đông Nam Bộ': '#4D8FD6',
  'Tây Nam Bộ': '#2FB36B', 'Trung Tây Nguyên': '#CBA45A',
};
const mauKv = (kv) => KV_MAU[kv] || '#8C9BAB';
const MOI_NGAY = 60;   // bán lần đầu trong 60 ngày gần đây -> "Mới mở"
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const tr = (v) => (v == null ? '—' : trieu(v, 2) + ' tr');
const ggChiDuong = (c) => `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
const ggXem = (c) => `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`;
const ggPano = (c) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${c.lat},${c.lng}`;
const VONG = [700, 500, 200];   // vòng bán kính quanh cửa hàng đang xem (như NS-MAP)
const mChu = (m) => (m == null ? '—' : m < 1000 ? fmt(m) + ' m' : fmt(m / 1000, 2) + ' km');

export default function BanDoCuaHang() {
  const { user, baoToast } = useApp();
  const [lan, setLan] = useState(0);
  const s = useTaiLai(true, 'fn_pt_map_ds', { p_token: user.token }, String(lan));
  const [sua, setSua] = useState({});          // vị trí vừa lưu (đè lên dữ liệu tải về)
  const ds = useMemo(() => (s.d?.ds || []).map((c) => {
    const x = sua[c.ma] ? { ...c, ...sua[c.ma] } : c;
    const moi = x.dau && x.dau > '2026-06-05' && (Date.now() - new Date(x.dau + 'T00:00:00+07:00').getTime()) / 864e5 <= MOI_NGAY;
    return { ...x, lat: n0(x.lat) || null, lng: n0(x.lng) || null, moi };
  }), [s.d, sua]);
  const admin = !!s.d?.admin;

  const [q, setQ] = useState('');
  const [kv, setKv] = useState('');
  const [hienDong, setHienDong] = useState(false);
  const [chiSale, setChiSale] = useState(false);
  const [chon, setChon] = useState(null);
  const [dangSua, setDangSua] = useState(null);   // { lat, lng } vị trí tạm khi kéo thả
  const [luu, setLuu] = useState(false);
  const [do_, setDo] = useState(null);           // điểm đo khoảng cách { lat, lng }
  const [suaDc, setSuaDc] = useState(null);      // địa chỉ đang sửa (Quản trị)

  const dsKv = useMemo(() => {
    const m = {};
    ds.filter((c) => c.hd).forEach((c) => { m[c.kv] = (m[c.kv] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [ds]);
  const loc = useMemo(() => {
    const k = boDau(q.trim());
    return ds.filter((c) => (hienDong || c.hd) && (!kv || c.kv === kv) && (!chiSale || c.sale)
      && (!k || boDau(c.ten).includes(k) || boDau(c.ma).includes(k)));
  }, [ds, q, kv, hienDong, chiSale]);
  const c = ds.find((x) => x.ma === chon) || null;
  const ganNhat = useMemo(() => (c ? ds.filter((x) => x.hd && x.ma !== c.ma && x.lat)
    .map((x) => ({ ...x, km: kmCach(c, x) })).sort((a, b) => a.km - b.km).slice(0, 3) : []), [c, ds]);
  const tong = useMemo(() => ({
    hd: ds.filter((x) => x.hd).length, dong: ds.filter((x) => !x.hd).length, moi: ds.filter((x) => x.hd && x.moi).length,
    dt7: loc.filter((x) => x.hd).reduce((a, x) => a + n0(x.dt7_ngay), 0),
  }), [ds, loc]);
  const mxDt = useMemo(() => Math.max(1, ...ds.map((x) => n0(x.dt7_ngay))), [ds]);

  // ---------- bản đồ ----------
  const elRef = useRef(null), mRef = useRef(null), gRef = useRef(null), nenRef = useRef(null), keoRef = useRef(null), fitRef = useRef('');
  const [nen, setNen] = useState(nenDaLuu);
  const chonRef = useRef(setChon); chonRef.current = setChon;
  const suaRef = useRef(null); suaRef.current = dangSua;
  const coChonRef = useRef(false); coChonRef.current = !!chon;
  const vRef = useRef(null);
  useEffect(() => {
    const map = L.map(elRef.current, { preferCanvas: true, minZoom: 5, maxZoom: 20, zoomSnap: 0.5 });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    map.setView([14.2, 106.5], 6);
    gRef.current = L.layerGroup().addTo(map);
    vRef.current = L.layerGroup().addTo(map);
    const nhan = () => elRef.current?.classList.toggle('nsm-nhan-an', map.getZoom() < 13.5);
    map.on('zoomend', nhan); nhan();
    map.on('click', (e) => {
      if (suaRef.current) setDangSua({ lat: e.latlng.lat, lng: e.latlng.lng });
      else if (coChonRef.current) setDo({ lat: e.latlng.lat, lng: e.latlng.lng });
      else chonRef.current(null);
    });
    mRef.current = map;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.invalidateSize()) : null;
    ro?.observe(elRef.current);
    return () => { ro?.disconnect(); map.remove(); mRef.current = null; gRef.current = null; vRef.current = null; nenRef.current = null; keoRef.current = null; };
  }, []);
  useEffect(() => { const map = mRef.current; if (!map) return; nenRef.current = datNen(map, nenRef.current, nen); luuNen(nen); }, [nen]);

  // chấm cửa hàng
  useEffect(() => {
    const g = gRef.current;
    if (!g) return;
    g.clearLayers();
    loc.filter((x) => x.lat && x.lng).forEach((x) => {
      const on = x.ma === chon;
      const r = x.hd ? 6 + 9 * Math.sqrt(n0(x.dt7_ngay) / mxDt) : 6;
      const m = L.circleMarker([x.lat, x.lng], {
        radius: on ? r + 3 : r, fillColor: x.hd ? mauKv(x.kv) : '#9AA4AF', fillOpacity: x.hd ? 0.95 : 0.7,
        color: on ? '#FFE08A' : x.moi ? '#CBA45A' : '#FFFFFF', weight: on ? 4 : x.moi ? 3 : 1.6, dashArray: x.hd ? null : '3 3',
        bubblingMouseEvents: false,
      });
      m.bindTooltip(esc(x.ten), { permanent: true, direction: 'right', offset: [r + 2, 0], className: 'nsm-nhan', opacity: 1 });
      m.on('click', () => chonRef.current(x.ma));
      m.addTo(g);
    });
  }, [loc, chon, mxDt]);

  // thu phóng vừa danh sách khi đổi bộ lọc
  useEffect(() => {
    const map = mRef.current;
    const pts = loc.filter((x) => x.lat).map((x) => [x.lat, x.lng]);
    const khoa = kv + '|' + q + '|' + hienDong + '|' + chiSale + '|' + pts.length;
    if (!map || !pts.length || fitRef.current === khoa) return;
    fitRef.current = khoa;
    if (pts.length === 1) map.setView(pts[0], 16); else map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 });
  }, [loc, kv, q, hienDong, chiSale]);

  // chọn cửa hàng -> bay tới
  useEffect(() => {
    const map = mRef.current;
    if (!map || !c?.lat) return;
    map.flyTo([c.lat, c.lng], Math.max(map.getZoom(), 17), { duration: 0.6 });
  }, [chon]);   // eslint-disable-line react-hooks/exhaustive-deps

  // sửa vị trí: ghim kéo thả
  useEffect(() => {
    const map = mRef.current;
    if (keoRef.current) { keoRef.current.remove(); keoRef.current = null; }
    if (!map || !dangSua) return;
    const k = L.marker([dangSua.lat, dangSua.lng], {
      draggable: true, autoPan: true,
      icon: L.divIcon({ className: 'nsm-ghim', html: '<span></span>', iconSize: [26, 26], iconAnchor: [13, 26] }),
    }).addTo(map);
    k.on('dragend', () => { const p = k.getLatLng(); setDangSua({ lat: p.lat, lng: p.lng }); });
    keoRef.current = k;
  }, [dangSua]);
  useEffect(() => { setDangSua(null); setDo(null); setSuaDc(null); }, [chon]);

  // vòng 200 / 500 / 700 m + đường đo khoảng cách quanh cửa hàng đang xem
  useEffect(() => {
    const v = vRef.current;
    if (!v) return;
    v.clearLayers();
    if (!c?.lat) return;
    VONG.forEach((m) => {
      L.circle([c.lat, c.lng], { radius: m, color: '#FFE08A', weight: 1.4, dashArray: '6 5', fillColor: '#FFE08A', fillOpacity: m === 200 ? 0.10 : 0.03, interactive: false }).addTo(v);
      L.marker([c.lat + m / 111200, c.lng], { interactive: false, icon: L.divIcon({ className: 'nsm-vong', html: `<span>${m} m</span>`, iconSize: [48, 18], iconAnchor: [24, 9] }) }).addTo(v);
    });
    if (do_) {
      const km = kmCach(c, do_);
      L.polyline([[c.lat, c.lng], [do_.lat, do_.lng]], { color: '#FFFFFF', weight: 2.5, dashArray: '2 6', interactive: false }).addTo(v);
      L.circleMarker([do_.lat, do_.lng], { radius: 5, color: '#14213A', weight: 2, fillColor: '#FFFFFF', fillOpacity: 1, interactive: false }).addTo(v);
      L.marker([do_.lat, do_.lng], { interactive: false, icon: L.divIcon({ className: 'nsm-do', html: `<span>${mChu(km * 1000)}</span>`, iconSize: [80, 22], iconAnchor: [-6, 11] }) }).addTo(v);
    }
  }, [c?.ma, c?.lat, c?.lng, do_]);   // eslint-disable-line react-hooks/exhaustive-deps

  const luuViTri = async () => {
    if (!c || !dangSua || luu) return;
    setLuu(true);
    try {
      const r = await goiPt('fn_pt_map_luu_toa', { p_token: user.token, p_ma: c.ma, p_lat: dangSua.lat, p_lng: dangSua.lng });
      setSua((x) => ({ ...x, [c.ma]: { lat: r.lat, lng: r.lng, sua_boi: r.sua_boi, sua_luc: r.sua_luc } }));
      setDangSua(null);
      baoToast('Đã lưu vị trí mới của ' + c.ten);
    } catch (e) { baoToast(e.message); } finally { setLuu(false); }
  };
  const luuDiaChi = async () => {
    if (!c || suaDc == null) return;
    try {
      const r = await goiPt('fn_pt_map_dia_chi', { p_token: user.token, p_ma: c.ma, p_dia_chi: suaDc });
      setSua((x) => ({ ...x, [c.ma]: { ...(x[c.ma] || {}), dia_chi: r.dia_chi } }));
      setSuaDc(null);
      baoToast('Đã lưu địa chỉ ' + c.ten);
    } catch (e) { baoToast(e.message); }
  };
  const chepToa = () => {
    if (!c) return;
    const t = `${Number(c.lat).toFixed(6)}, ${Number(c.lng).toFixed(6)}`;
    navigator.clipboard?.writeText(t).then(() => baoToast('Đã sao chép toạ độ ' + t), () => baoToast(t));
  };

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Bản đồ cửa hàng</h1>
          <div className="sub">{fmt(tong.hd)} điểm bán đang hoạt động{tong.moi ? ` · ${tong.moi} mới mở trong ${MOI_NGAY} ngày` : ''}{tong.dong ? ` · ${tong.dong} đã đóng` : ''} · theo danh sách cửa hàng của app{s.d?.hom_qua ? ` · số bán đến ${ngayVN(s.d.hom_qua)}` : ''}</div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang" onClick={() => setLan((x) => x + 1)}><IcRefresh /> Làm mới</button>
        </div>
      </div>

      <div className="nsm">
        <aside className="nsm-trai">
          <label className="nsm-tim">
            <IcSearch />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên hoặc mã cửa hàng" aria-label="Tìm cửa hàng" />
          </label>
          <div className="nsm-kv" role="group" aria-label="Khu vực">
            <button className={!kv ? 'on' : ''} onClick={() => setKv('')}>Toàn quốc <i>{tong.hd}</i></button>
            {dsKv.map(([k, n]) => (
              <button key={k} className={kv === k ? 'on' : ''} onClick={() => setKv(kv === k ? '' : k)}>
                <b style={{ background: mauKv(k) }} />{k}<i>{n}</i></button>))}
          </div>
          <div className="nsm-bat">
            <label><input type="checkbox" checked={chiSale} onChange={(e) => setChiSale(e.target.checked)} /> Chỉ cửa hàng Sale</label>
            <label><input type="checkbox" checked={hienDong} onChange={(e) => setHienDong(e.target.checked)} /> Hiện cửa hàng đã đóng</label>
          </div>

          {c ? (
            <section className="nsm-ct" aria-label="Thông tin cửa hàng">
              <div className="nsm-ct-dau">
                <div>
                  <h2>{c.ten}</h2>
                  <small>{c.ma} · {c.kv}{c.nhom ? ` · ${c.nhom === 'SALE' ? 'Sale' : c.nhom === 'CH_CS' ? 'Chính + Sale' : c.nhom === 'CHINH' ? 'Chính' : c.nhom}` : ''}</small>
                </div>
                <button className="nsm-dong" onClick={() => setChon(null)} aria-label="Đóng">×</button>
              </div>
              <div className="nsm-chip">
                {!c.hd && <span className="pt-chip giam">Đã đóng</span>}
                {c.moi && <span className="pt-chip teal">Mới mở {ngayVN(c.dau)}</span>}
                {c.sale && <span className="pt-chip xam">Cửa hàng Sale{c.bat_dau ? ` từ ${ngayVN(c.bat_dau)}` : ''}</span>}
              </div>
              <div className="nsm-dc">
                {suaDc == null
                  ? <><span>{c.dia_chi || 'Chưa có địa chỉ'}</span>{admin && <button onClick={() => setSuaDc(c.dia_chi || '')}>Sửa</button>}</>
                  : <><input value={suaDc} onChange={(e) => setSuaDc(e.target.value)} aria-label="Địa chỉ cửa hàng" autoFocus />
                      <button onClick={luuDiaChi}>Lưu</button><button onClick={() => setSuaDc(null)}>Huỷ</button></>}
              </div>
              {n0(c.lech_m) > 150 && (
                <div className="nsm-canh">Toạ độ trong app lệch {mChu(c.lech_m)} so với hồ sơ NS-MAP.{admin && <> <button onClick={() => setDangSua({ lat: n0(c.lat_ns), lng: n0(c.lng_ns) })}>Xem vị trí theo NS-MAP</button></>}</div>)}
              <div className="nsm-so">
                <div><span>Doanh thu hôm qua</span><b>{tr(c.dt_hq)}</b><small>{fmt(c.don_hq)} đơn</small></div>
                <div><span>TB/ngày 7 ngày</span><b>{tr(c.dt7_ngay)}</b><small>{fmt(c.don7_ngay, 1)} đơn/ngày</small></div>
              </div>
              <p className="nsm-mo">Mũ bảo hiểm + Nón vải. Bán lần cuối: {c.cuoi ? ngayVN(c.cuoi) : '—'}{c.dau && c.dau > '2026-06-05' ? ` · bán lần đầu: ${ngayVN(c.dau)}` : ''}</p>
              <div className="nsm-nut">
                <a className="btn btn-ai odn-nut-chinh" href={ggChiDuong(c)} target="_blank" rel="noopener noreferrer">Chỉ đường</a>
                <a className="btn btn-ghost" href={ggXem(c)} target="_blank" rel="noopener noreferrer">Mở Google Maps</a>
                <a className="btn btn-ghost" href={ggPano(c)} target="_blank" rel="noopener noreferrer">Street View</a>
                <button className="btn btn-ghost" onClick={chepToa}>Sao chép toạ độ</button>
              </div>
              <p className="nsm-mo">{do_ ? <>Điểm vừa bấm cách cửa hàng <b>{mChu(kmCach(c, do_) * 1000)}</b>. <button className="nsm-lk" onClick={() => setDo(null)}>Bỏ đo</button></> : 'Bấm vào một điểm bất kỳ trên bản đồ để đo khoảng cách tới cửa hàng. Vòng vàng: 200 / 500 / 700 m.'}</p>
              {admin && (
                <div className="nsm-sua">
                  {!dangSua
                    ? <button className="btn btn-ghost" onClick={() => setDangSua({ lat: c.lat, lng: c.lng })}>Sửa vị trí</button>
                    : <>
                        <p>Kéo ghim vàng tới đúng cửa hàng, hoặc bấm vào chỗ đúng trên bản đồ.<br />Vị trí mới: {dangSua.lat.toFixed(6)}, {dangSua.lng.toFixed(6)} · lệch {fmt(kmCach(c, dangSua) * 1000)} m</p>
                        <div className="nsm-nut">
                          <button className="btn btn-ai odn-nut-chinh" disabled={luu} onClick={luuViTri}>{luu ? 'Đang lưu…' : 'Lưu vị trí'}</button>
                          <button className="btn btn-ghost" onClick={() => setDangSua(null)}>Huỷ</button>
                        </div>
                      </>}
                  {c.sua_luc && <small>Sửa vị trí lần cuối: {c.sua_boi} · {new Date(c.sua_luc).toLocaleString('vi-VN')}</small>}
                </div>)}
              {ganNhat.length > 0 && (
                <div className="nsm-gan">
                  <h3>Cửa hàng gần nhất</h3>
                  {ganNhat.map((x) => (
                    <button key={x.ma} onClick={() => setChon(x.ma)}>
                      <b style={{ background: mauKv(x.kv) }} /><span>{x.ten}</span><em>{x.km < 1 ? fmt(x.km * 1000) + ' m' : fmt(x.km, 1) + ' km'}</em>
                    </button>))}
                </div>)}
            </section>
          ) : (
            <section className="nsm-ds" aria-label="Danh sách cửa hàng">
              <div className="nsm-ds-dau"><b>{fmt(loc.length)} cửa hàng</b><span>TB/ngày 7 ngày: {tr(tong.dt7)}</span></div>
              {s.loi && <div className="odn-bao do">Không tải được: {s.loi}</div>}
              {!s.loi && !s.d && <p className="nsm-mo">Đang tải danh sách cửa hàng…</p>}
              <ul>
                {loc.map((x) => (
                  <li key={x.ma}>
                    <button onClick={() => setChon(x.ma)} className={x.hd ? '' : 'dong'}>
                      <b style={{ background: x.hd ? mauKv(x.kv) : '#9AA4AF' }} />
                      <span><strong>{x.ten}</strong><small>{x.ma}{x.moi ? ' · Mới mở' : ''}{!x.hd ? ' · Đã đóng' : ''}</small></span>
                      <em>{x.hd ? tr(x.dt7_ngay) : '—'}</em>
                    </button>
                  </li>))}
              </ul>
            </section>
          )}
        </aside>

        <div className="nsm-map">
          <div ref={elRef} className="nsm-map-o" />
          <div className="ptbd-nen nsm-nen" role="group" aria-label="Nền bản đồ">
            {NEN.map(([k, t]) => <button key={k} type="button" className={nen === k ? 'on' : ''} onClick={() => setNen(k)}>{t}</button>)}
          </div>
          <div className="nsm-cg">
            {dsKv.map(([k]) => <span key={k}><b style={{ background: mauKv(k) }} />{k}</span>)}
            <span><b className="moi" />Mới mở</span>
            <span className="phu">Chấm to nhỏ theo doanh thu TB/ngày 7 ngày</span>
          </div>
        </div>
      </div>
    </>
  );
}
