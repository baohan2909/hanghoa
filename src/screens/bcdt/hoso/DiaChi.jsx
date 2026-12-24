// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — địa chỉ + bản đồ nhỏ (Leaflet, nền Esri dùng chung nenBanDo.js) + Chỉ đường / Mở Google Maps
//   Toạ độ: cua_hang chuẩn hoá bằng _fn_pt_bd_toa (như mọi bản đồ trong app); địa chỉ: pt_ch_ho_so (NS-MAP).
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fmt, n0, kmCach } from '../../pthcm/chung.js';
import { NEN, nenDaLuu, luuNen, datNen } from '../../pthcm/bd/nenBanDo.js';
import { Muc, Seg, Trong } from './ThanhPhan.jsx';

function BanDoNho({ lat, lng, ten }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const lopRef = useRef(null);
  const [nen, setNen] = useState(nenDaLuu());
  useEffect(() => {
    if (!ref.current || lat == null || lng == null) return undefined;
    const map = L.map(ref.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, tap: false }).setView([lat, lng], 16);
    mapRef.current = map;
    lopRef.current = datNen(map, null, nenDaLuu());
    L.circle([lat, lng], { radius: 120, color: '#D6006C', weight: 1, fillColor: '#D6006C', fillOpacity: 0.08, interactive: false }).addTo(map);
    L.circleMarker([lat, lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#D6006C', fillOpacity: 1 }).bindTooltip(ten || '', { direction: 'top', offset: [0, -8] }).addTo(map);
    const t = setTimeout(() => map.invalidateSize(), 80);
    return () => { clearTimeout(t); map.remove(); mapRef.current = null; };
  }, [lat, lng, ten]);
  const doiNen = (k) => { setNen(k); luuNen(k); if (mapRef.current) lopRef.current = datNen(mapRef.current, lopRef.current, k); };
  return (
    <div className="bchs-bd-khung">
      <div ref={ref} className="bchs-bd" role="img" aria-label={'Bản đồ vị trí ' + (ten || '')} />
      <div className="bchs-bd-nen"><Seg nho ds={NEN} chon={nen} dat={doiNen} /></div>
    </div>);
}

export default function DiaChi({ ch, rong }) {
  const coToa = ch.lat != null && ch.lng != null;
  const lech = coToa && ch.hs_lat != null ? kmCach({ lat: n0(ch.lat), lng: n0(ch.lng) }, { lat: n0(ch.hs_lat), lng: n0(ch.hs_lng) }) : null;
  const dich = coToa ? `${ch.lat},${ch.lng}` : '';
  const chiDuong = coToa ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dich)}`
    : ch.dia_chi ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ch.dia_chi)}` : '';
  const moMap = coToa ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dich)}`
    : ch.dia_chi ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ch.dia_chi)}` : '';
  return (
    <Muc id="bchs-diachi" ten="Địa chỉ và bản đồ" phu={ch.ten_nsmap && ch.ten_nsmap !== ch.ten ? `Tên trên NS-MAP: ${ch.ten_nsmap}` : 'Vị trí cửa hàng trên bản đồ'}>
      <div className={'bchs-dc' + (rong ? ' rong' : '')}>
        <div className="bchs-dc-trai">
          <p className="bchs-dc-chu">{ch.dia_chi || 'Chưa có địa chỉ trong hồ sơ NS-MAP.'}</p>
          <div className="bchs-dc-nut">
            {chiDuong && <a className="bchs-nut" href={chiDuong} target="_blank" rel="noopener noreferrer">Chỉ đường</a>}
            {moMap && <a className="bchs-nut-phu" href={moMap} target="_blank" rel="noopener noreferrer">Mở Google Maps</a>}
          </div>
          {coToa && <p className="bchs-ghi">Toạ độ {fmt(n0(ch.lat), 5)}, {fmt(n0(ch.lng), 5)}</p>}
          {lech != null && lech > 0.3 && <div className="bchs-bao">Toạ độ của cửa hàng lệch {fmt(lech, 1)} km so với toạ độ trên NS-MAP — cần kiểm lại vị trí ở màn Bản đồ cửa hàng.</div>}
        </div>
        {coToa ? <BanDoNho lat={n0(ch.lat)} lng={n0(ch.lng)} ten={ch.ten} /> : <Trong chu="Cửa hàng chưa có toạ độ — Quản trị cập nhật vị trí ở màn Bản đồ cửa hàng." />}
      </div>
    </Muc>);
}
