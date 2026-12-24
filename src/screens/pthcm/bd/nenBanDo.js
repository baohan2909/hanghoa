// NEW - 3.241.0: NỀN BẢN ĐỒ dùng chung (thẻ Bản đồ Phân tích khu vực + màn Bản đồ cửa hàng)
//   · Vệ tinh (mặc định): ảnh Esri World Imagery + lớp đường giao thông + tên địa danh của Esri (xem được tên đường trên ảnh)
//   · Đường phố: CARTO Voyager (OpenStreetMap)
// Lựa chọn lưu trên máy (localStorage 'ns_nen_bd'), dùng chung cho mọi bản đồ trong app.
import L from 'leaflet';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const GHI_ESRI = 'Ảnh vệ tinh © <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> — Nguồn: Esri, Maxar, Earthstar Geographics, cộng đồng GIS';
const GHI_OSM = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, © <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>';

export const NEN = [
  ['ve', 'Vệ tinh'],
  ['duong', 'Đường phố'],
];

const tao = {
  ve: () => [
    L.tileLayer(ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 19, maxZoom: 20, attribution: GHI_ESRI }),
    L.tileLayer(ESRI + 'Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 19, maxZoom: 20, opacity: 0.85 }),
    L.tileLayer(ESRI + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 19, maxZoom: 20 }),
  ],
  duong: () => [
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxNativeZoom: 19, maxZoom: 20, attribution: GHI_OSM }),
  ],
};

export const nenDaLuu = () => { try { const v = localStorage.getItem('ns_nen_bd'); return tao[v] ? v : 've'; } catch { return 've'; } };
export const luuNen = (k) => { try { localStorage.setItem('ns_nen_bd', k); } catch { /* */ } };

// gỡ lớp nền cũ, gắn lớp nền mới (giữ thứ tự: ảnh → đường → tên) — trả về danh sách lớp để lần sau gỡ
export function datNen(map, cu, khoa) {
  (cu || []).forEach((l) => map.removeLayer(l));
  const ds = (tao[khoa] || tao.ve)();
  ds.forEach((l) => l.addTo(map));
  return ds;
}
