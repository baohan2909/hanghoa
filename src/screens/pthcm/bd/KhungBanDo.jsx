// NEW - SQL 386: khung bản đồ Leaflet cho thẻ "Bản đồ" — vẽ vòng tròn cửa hàng, vòng 1/2/3 km.
// NEW - 3.241.0: nền mặc định là ảnh vệ tinh Esri World Imagery (+ đường, tên địa danh); nút chuyển Vệ tinh / Đường phố.
// Tạo bản đồ một lần khi mở thẻ, dọn hẳn (map.remove) khi rời thẻ.
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { NEN, datNen, nenDaLuu, luuNen } from './nenBanDo.js';

// ds: [{ ma, lat, lng, ... }] · kieu(c) -> kiểu circleMarker · tip(c) -> HTML chú thích khi rê chuột
// chon: mã cửa hàng đang xem (vẽ vòng 1/2/3 km) · vung: { lan, ds } yêu cầu thu phóng vừa nhóm cửa hàng
export default function KhungBanDo({ ds, kieu, tip, chon, onChon, vung, children }) {
  const elRef = useRef(null);
  const mRef = useRef(null);
  const gRef = useRef(null);
  const vRef = useRef(null);
  const fitRef = useRef('');
  const onChonRef = useRef(onChon);
  onChonRef.current = onChon;
  const nenRef = useRef(null);
  const [nen, setNen] = useState(nenDaLuu);

  useEffect(() => {
    const map = L.map(elRef.current, { preferCanvas: true, zoomControl: true, attributionControl: true, minZoom: 5, maxZoom: 20, zoomSnap: 0.5 });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    map.setView([10.79, 106.66], 11);
    gRef.current = L.layerGroup().addTo(map);
    vRef.current = L.layerGroup().addTo(map);
    map.on('click', () => onChonRef.current?.(null));
    mRef.current = map;
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => map.invalidateSize()); ro.observe(elRef.current); }
    return () => { ro?.disconnect(); map.remove(); mRef.current = null; gRef.current = null; vRef.current = null; nenRef.current = null; };
  }, []);

  // nền bản đồ (vệ tinh / đường phố)
  useEffect(() => {
    const map = mRef.current;
    if (!map) return;
    nenRef.current = datNen(map, nenRef.current, nen);
    luuNen(nen);
  }, [nen]);

  // vòng tròn cửa hàng
  useEffect(() => {
    const g = gRef.current;
    if (!g) return;
    g.clearLayers();
    ds.filter((c) => c.lat != null && c.lng != null)
      .map((c) => ({ c, s: kieu(c) }))
      .sort((x, y) => y.s.radius - x.s.radius)
      .forEach(({ c, s }) => {
        const on = c.ma === chon;
        const m = L.circleMarker([c.lat, c.lng], { ...s, ...(on ? { color: '#14213A', weight: 3.5, dashArray: null } : {}), bubblingMouseEvents: false });
        m.bindTooltip(tip(c), { direction: 'top', offset: [0, -6], className: 'ptbd-tip', opacity: 1 });
        m.on('click', () => onChonRef.current?.(c.ma));
        m.addTo(g);
        if (on) m.bringToFront();
      });
  }, [ds, kieu, tip, chon]);

  // vòng 1 / 2 / 3 km quanh cửa hàng đang xem
  useEffect(() => {
    const v = vRef.current;
    if (!v) return;
    v.clearLayers();
    const c = ds.find((x) => x.ma === chon);
    if (!c || c.lat == null) return;
    [3, 2, 1].forEach((km) => {
      L.circle([c.lat, c.lng], { radius: km * 1000, color: '#1E5F63', weight: 1.3, dashArray: '6 5', fillColor: '#3FB6A8', fillOpacity: km === 1 ? 0.08 : 0.03, interactive: false }).addTo(v);
      L.marker([c.lat + km / 111.2, c.lng], { interactive: false, icon: L.divIcon({ className: 'ptbd-km', html: `<span>${km} km</span>`, iconSize: [44, 18], iconAnchor: [22, 9] }) }).addTo(v);
    });
  }, [ds, chon]);

  // chọn cửa hàng -> đưa vào giữa, phóng đủ to để thấy vòng 1 / 2 / 3 km (khai báo trước để thu phóng theo nhóm được ưu tiên)
  useEffect(() => {
    const map = mRef.current;
    const c = chon ? ds.find((x) => x.ma === chon) : null;
    if (!map || !c || c.lat == null) return;
    if (map.getZoom() < 13) map.setView([c.lat, c.lng], 13.5); else map.panTo([c.lat, c.lng]);
  }, [chon]);   // eslint-disable-line react-hooks/exhaustive-deps

  // thu phóng vừa các cửa hàng (khi đổi bộ lọc) hoặc vừa một nhóm được yêu cầu (cụm / cặp)
  useEffect(() => {
    const map = mRef.current;
    if (!map) return;
    const nguon = vung?.ds?.length ? vung.ds : ds;
    const pts = nguon.filter((c) => c.lat != null && c.lng != null).map((c) => [c.lat, c.lng]);
    const khoa = vung?.ds?.length ? 'v' + vung.lan : 'd' + ds.map((c) => c.ma).join(',');
    if (!pts.length || fitRef.current === khoa) return;
    fitRef.current = khoa;
    if (pts.length === 1) map.setView(pts[0], vung ? 14 : 13);
    else map.fitBounds(pts, { padding: [36, 36], maxZoom: vung ? 15 : 14 });
  }, [ds, vung]);

  return (
    <div className="ptbd-map">
      <div ref={elRef} className="ptbd-map-o" />
      <div className="ptbd-nen" role="group" aria-label="Nền bản đồ">
        {NEN.map(([k, t]) => <button key={k} type="button" className={nen === k ? 'on' : ''} onClick={() => setNen(k)}>{t}</button>)}
      </div>
      {children}
    </div>
  );
}
