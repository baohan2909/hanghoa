// NEW - 3.212.0: TÍNH HIỆU QUẢ CHIẾN DỊCH — hàm thuần dùng chung màn (HieuQua.jsx) và file xuất (xuat.js)
const n0 = (v) => Number(v) || 0;
// tăng trưởng đối chứng theo từng đợt: [doanh thu, số lượng, số đơn]
export function tangDc(dc, nT) {
  const m = {};
  (dc || []).forEach((c) => {
    const g = (i) => (n0(c.t[i]) > 0 && c.n_sau > 0 ? (n0(c.s[i]) / c.n_sau) / (n0(c.t[i]) / nT) - 1 : 0);
    m[c.b] = [g(0), g(1), g(2)];
  });
  return m;
}
// gộp một nhóm cửa hàng: B = mức trước quy ra số ngày sau · A = thực tế sau · E = mức lẽ ra đạt theo xu hướng chung
export function gop(ds, gdc, nT) {
  let N = 0, B = 0, A = 0, E = 0, hs = 0;
  ds.forEach((x) => {
    const tb = n0(x.t[0]) / nT;
    N += x.n_sau; B += tb * x.n_sau; A += n0(x.s[0]); E += tb * (1 + (gdc[x.bat_dau]?.[0] || 0)) * x.n_sau; hs += n0(x.s[1]);
  });
  return { so: ds.length, N, B, A, E, tbTruoc: N ? B / N : null, tbSau: N ? A / N : null,
    tang: B > 0 ? A / B - 1 : null, xu: B > 0 ? E / B - 1 : null, rieng: B > 0 ? (A - E) / B : null, them: A - E, ptSale: A > 0 ? hs / A : null };
}
// tính từng cửa hàng
export function moiCh(x, gdc, nT) {
  const tb = n0(x.t[0]) / nT, sau = x.n_sau ? n0(x.s[0]) / x.n_sau : null;
  const g = gdc[x.bat_dau]?.[0] || 0;
  return { ...x, tbTruoc: tb, tbSau: sau, tang: tb > 0 && sau !== null ? sau / tb - 1 : null, rieng: tb > 0 && sau !== null ? (sau - tb * (1 + g)) / tb : null,
    them: sau !== null ? (sau - tb * (1 + g)) * x.n_sau : 0, saleNgay: x.n_sau ? n0(x.s[1]) / x.n_sau : null, ptSale: n0(x.s[0]) > 0 ? n0(x.s[1]) / n0(x.s[0]) : null,
    slTruoc: n0(x.t[2]) / nT, slSau: x.n_sau ? n0(x.s[2]) / x.n_sau : null };
}

