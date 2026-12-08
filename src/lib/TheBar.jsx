// ============================================================================
// NEW - 3.181.1: THANH THẺ 1 HÀNG (dùng chung Online · TikTok Shop · Đơn hàng Odoo)
//   Luôn nằm gọn trên 1 hàng — không xuống dòng thành 2 tầng.
//   Thẻ nào không đủ chỗ → gom vào nút "Thêm ▾" ở cuối hàng (thẻ đang chọn luôn được giữ hiện, không bao giờ bị giấu).
//   ds = [[khoa, ten, so?, lopSo?], …]  ·  chon = khoa đang chọn  ·  doi(khoa)
// ============================================================================
import { useLayoutEffect, useRef, useState, useEffect } from 'react';

const fmt = (n) => Number(n).toLocaleString('vi');

export default function TheBar({ ds, chon, doi, nhan = 'Mục' }) {
  const vo = useRef(null);
  const do_ = useRef(null);
  const [soHien, setSoHien] = useState(ds.length);
  const [mo, setMo] = useState(false);
  const khoaDs = ds.map((x) => x[0] + ':' + x[1] + ':' + (x[2] ?? '')).join('|');

  // đo bề rộng từng thẻ (hàng đo ẩn) → tính bao nhiêu thẻ vừa 1 hàng
  useLayoutEffect(() => {
    const tinh = () => {
      const khung = vo.current, hang = do_.current;
      if (!khung || !hang) return;
      const rong = khung.clientWidth;
      const nut = [...hang.children];
      const rongThem = 96;   // chỗ cho nút "Thêm ▾"
      let tong = 0, n = 0;
      for (let i = 0; i < nut.length; i++) {
        const w = nut[i].offsetWidth + 4;
        const conLai = i < nut.length - 1 ? rongThem : 0;
        if (tong + w + conLai > rong) break;
        tong += w; n++;
      }
      setSoHien(Math.max(1, n));
    };
    tinh();
    const ro = new ResizeObserver(tinh);
    if (vo.current) ro.observe(vo.current);
    return () => ro.disconnect();
  }, [khoaDs]);

  useEffect(() => {
    if (!mo) return undefined;
    const dong = (e) => { if (vo.current && !vo.current.contains(e.target)) setMo(false); };
    const phim = (e) => { if (e.key === 'Escape') setMo(false); };
    document.addEventListener('pointerdown', dong); document.addEventListener('keydown', phim);
    return () => { document.removeEventListener('pointerdown', dong); document.removeEventListener('keydown', phim); };
  }, [mo]);

  // thẻ hiện ngoài: soHien thẻ đầu; nếu thẻ đang chọn nằm trong phần gom thì đổi chỗ nó ra ngoài (thay thẻ cuối)
  let ngoai = ds.slice(0, soHien);
  let trong = ds.slice(soHien);
  const iChon = trong.findIndex((x) => x[0] === chon);
  if (iChon >= 0 && ngoai.length) {
    const bo = ngoai[ngoai.length - 1];
    ngoai = [...ngoai.slice(0, -1), trong[iChon]];
    trong = [bo, ...trong.filter((_, i) => i !== iChon)];
  }
  const nutThe = (x, them) => (
    <button key={x[0]} role="tab" aria-selected={chon === x[0]} className={(chon === x[0] ? 'on' : '') + (them ? ' the-muc' : '')}
      onClick={() => { doi(x[0]); setMo(false); }}>
      {x[1]}{x[2] != null && x[2] !== 0 && x[2] !== '' && <i className={x[3] || ''}>{typeof x[2] === 'number' ? fmt(x[2]) : x[2]}</i>}
    </button>
  );
  const soCanh = trong.reduce((s, x) => s + (x[3] === 'canh' && x[2] ? 1 : 0), 0);

  return (
    <div className="odn-the the-bar" role="tablist" aria-label={nhan} ref={vo}>
      {ngoai.map((x) => nutThe(x, false))}
      {trong.length > 0 && (
        <div className="the-them">
          <button className={'the-them-nut' + (mo ? ' mo' : '')} aria-haspopup="menu" aria-expanded={mo} onClick={() => setMo((v) => !v)}>
            Thêm <i className={soCanh ? 'canh' : ''}>{trong.length}</i><span aria-hidden="true">▾</span>
          </button>
          {mo && <div className="the-them-ds" role="menu">{trong.map((x) => nutThe(x, true))}</div>}
        </div>
      )}
      {/* hàng đo ẩn: đủ mọi thẻ, để biết bề rộng thật */}
      <div className="the-do" ref={do_} aria-hidden="true">
        {ds.map((x) => <button key={x[0]} tabIndex={-1}>{x[1]}{x[2] != null && x[2] !== 0 && x[2] !== '' && <i>{typeof x[2] === 'number' ? fmt(x[2]) : x[2]}</i>}</button>)}
      </div>
    </div>
  );
}
