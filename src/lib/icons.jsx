// Điều phối hàng hóa — bộ icon SVG stroke (không dùng bộ icon thường / emoji)
const I = ({ d, ...p }) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" {...p}><path d={d} /></svg>
);
export const IcPulse   = (p) => <I d="M3 12h4l3-8 4 16 3-8h4" {...p} />;
export const IcCart    = (p) => <I d="M4 5h2l2.4 11h9.8l2-8H7.2 M10 20a1 1 0 1 0 0-.01 M17 20a1 1 0 1 0 0-.01" {...p} />;
export const IcCheck   = (p) => <I d="M20 6 9 17l-5-5" {...p} />;
export const IcSplit   = (p) => <I d="M12 3v7 M12 10l-6 8 M12 10l6 8 M4 21h4 M16 21h4" {...p} />;
export const IcTruck   = (p) => <I d="M3 7h11v9H3z M14 10h4l3 3v3h-7 M7 19a1.5 1.5 0 1 0 0-.01 M17 19a1.5 1.5 0 1 0 0-.01" {...p} />;
export const IcGear    = (p) => <I d="M12 8.5A3.5 3.5 0 1 0 12 15.5 3.5 3.5 0 0 0 12 8.5z M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4.4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12a7 7 0 0 0 .1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4.4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5A7 7 0 0 0 19 12z" {...p} />;
export const IcSpark   = (p) => <I d="M12 2l1.8 5.6L19.5 9l-5.7 1.4L12 16l-1.8-5.6L4.5 9l5.7-1.4z M19 16l.8 2.2 2.2.8-2.2.8L19 22l-.8-2.2-2.2-.8 2.2-.8z" {...p} />;
export const IcOut     = (p) => <I d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9" {...p} />;
export const IcDown    = (p) => <I d="M12 3v12 M6 11l6 6 6-6 M4 21h16" {...p} />;
export const IcRefresh = (p) => <I d="M21 12a9 9 0 1 1-2.6-6.4 M21 3v6h-6" {...p} />;
export const IcRadar   = (p) => <I d="M12 12l6-3 M12 3a9 9 0 1 0 9 9 M12 7a5 5 0 1 0 5 5" {...p} />;
export const IcShield  = (p) => <I d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z M9 12l2 2 4-4" {...p} />;
export const IcAlert   = (p) => <I d="M12 3 2 20h20L12 3z M12 10v4 M12 17.5v.01" {...p} />;
export const IcSearch  = (p) => <I d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M21 21l-4.7-4.7" {...p} />;
export const IcBox     = (p) => <I d="M21 8 12 3 3 8v8l9 5 9-5V8z M3 8l9 5 9-5 M12 13v8" {...p} />;
export const IcClock   = (p) => <I d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3.5 2" {...p} />;
export const IcTrophy  = (p) => <I d="M8 4h8v6a4 4 0 0 1-8 0V4z M8 5H4v2a4 4 0 0 0 4 4 M16 5h4v2a4 4 0 0 1-4 4 M12 14v4 M8 21h8 M10 18h4" {...p} />;
export const IcFlash   = (p) => <I d="M13 2 4 14h6l-1 8 9-12h-6l1-8z" {...p} />;
export const IcTarget  = (p) => <I d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z" {...p} />;
export const IcHeart   = (p) => <I d="M12 20s-7-4.6-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.4-9 9-9 9z" {...p} />;
export const IcTower   = (p) => <I d="M9 21V10l3-3 3 3v11 M6 21h12 M9 13h6 M9 17h6 M12 3v2" {...p} />;
export const IcTag     = (p) => <I d="M20 12 12 20l-8-8V4h8l8 8z M8 8a1 1 0 1 0 0-.01" {...p} />;
export const IcSort    = (p) => <I d="M4 6h16 M4 12h11 M4 18h6" {...p} />;
export const IcBrain   = (p) => <I d="M9 4a3 3 0 0 0-3 3v1a3 3 0 0 0-1 5.8V15a3 3 0 0 0 3 3h1V4z M15 4a3 3 0 0 1 3 3v1a3 3 0 0 1 1 5.8V15a3 3 0 0 1-3 3h-1V4z M12 4v14" {...p} />;
export const IcScale   = (p) => <I d="M12 3v18 M8 21h8 M12 6 5 8l2.5 5a3 3 0 0 1-5 0L5 8 M12 6l7 2-2.5 5a3 3 0 0 0 5 0L19 8" {...p} />;
export const IcPuzzle  = (p) => <I d="M10 3h4v3a2 2 0 1 0 4 0h3v4h-3a2 2 0 1 0 0 4h3v4h-4v-3a2 2 0 1 0-4 0v3H6v-4H3v-4h3a2 2 0 1 0 0-4H3V3h7z" {...p} />;
export const IcChat2   = (p) => <I d="M21 12a8 8 0 0 1-8 8H4l2.5-2.5A8 8 0 1 1 21 12z M8 10h8 M8 13.5h5" {...p} />;
export const IcGrid    = (p) => <I d="M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z" {...p} />;
export const IcTool    = (p) => <I d="M14.5 6.5a4 4 0 0 0-5.6 4.9L3 17.3V21h3.7l5.9-5.9a4 4 0 0 0 4.9-5.6l-2.8 2.8-2.5-.7-.7-2.5 2.9-2.6z" {...p} />;
export const IcTeam    = (p) => <I d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.2A6.5 6.5 0 0 1 21.5 20" {...p} />;
export const IcMoRong  = (p) => <I d="M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5" {...p} />;
export const IcThuNho  = (p) => <I d="M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5" {...p} />;
export const IcLoc     = (p) => <I d="M3 5h18l-7 8v6l-4-2v-4L3 5z" {...p} />;
export const IcTui     = (p) => <I d="M5 8h14l-1.2 12H6.2L5 8z M9 8V6.5a3 3 0 0 1 6 0V8" {...p} />;   // NEW - 3.140 TikTok Shop
export const IcTem     = (p) => <I d="M3 12V4h8l10 10-8 8L3 12z M7.5 7.5h.01" {...p} />;   // NEW - 3.186.0 Sale cửa hàng (thẻ giá)
export const IcIn      = (p) => <I d="M7 9V3h10v6 M5 9h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2 M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2 M7 14h10v7H7z" {...p} />;   // NEW - 3.191.0 In báo cáo cửa hàng (máy in)
export const IcGoi     = (p) => <I d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" {...p} />;   // NEW - 3.186.0 TikTok · Liên hệ
export const IcOnline  = (p) => <I d="M3 10l1.5-5h15L21 10 M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0 M5 12.5V20h14v-7.5 M10 20v-4h4v4" {...p} />;   // NEW - 3.153 Bán online
export const IcChiaOnl = (p) => <I d="M3 8.5 10 5l7 3.5v8L10 20l-7-3.5v-8z M3 8.5l7 3.5 7-3.5 M10 12v8 M17.5 3.5a5 5 0 0 1 3.5 3.6 M16.5 6.2a2.4 2.4 0 0 1 1.6 1.7" {...p} />;   // NEW - 3.157 Chia hàng Online
export const IcGuiLen  = (p) => <I d="M12 16V4 M6.5 9.5 12 4l5.5 5.5 M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" {...p} />;
export const IcCot     = (p) => <I d="M4 20h16 M7 16v-5 M12 16V6 M17 16v-8" {...p} />;   // NEW - 3.179 Báo cáo hàng hóa
export const IcChuong  = (p) => <I d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10.3 21a1.94 1.94 0 0 0 3.4 0" {...p} />;   // NEW - 3.219.0 Trung tâm cảnh báo
// NEW - 3.221.0 Phiếu hỗ trợ 247
export const IcHoTro = (p) => <I d="M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M4.9 4.9l4.3 4.3 M14.8 14.8l4.3 4.3 M14.8 9.2l4.3-4.3 M4.9 19.1l4.3-4.3" {...p} />;
export const IcTep = (p) => <I d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" {...p} />;
export const IcCong = (p) => <I d="M12 5v14 M5 12h14" {...p} />;
export const IcMoRa = (p) => <I d="M14 3h7v7 M10 14L21 3 M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" {...p} />;
export const IcNhaDen = (p) => <I d="M3 11l9-7 9 7 M5.5 9.5V20h13V9.5 M12 12.2v4.6 M9.7 14.5h4.6" {...p} />;   // nhà sáng đèn — 3.274.0
