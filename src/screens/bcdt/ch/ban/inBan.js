// NEW: BÀN LÀM VIỆC — tạo tệp PDF rồi mở hộp in (máy tính), mở bảng chia sẻ (iPhone, iPad) hoặc tải về. d: kết quả fn_bc_banlv; ds: các bàn cần in
import { laIos, laChromeMay, taiVe, inThang } from '../../in/moTep.js';
import { docBan } from './pdfBan.js';

export async function tepBan({ ds, d, nguoi }) {
  const { taoPdfBlob } = await import('../../../../lib/bao-cao/pdf.js');
  const luc = new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
  const ten = `Ban lam viec ${ds.length === 1 ? ds[0].ten + ' ' : ''}${d.sn > 1 ? d.tu.slice(8) + '-' + d.tu.slice(5, 7) + ' den ' : ''}${d.ngay.split('-').reverse().join('-')}.pdf`;
  return { blob: await taoPdfBlob(docBan({ ds, d, nguoi, luc })), ten };
}
export async function inBan({ ds, d, nguoi, baoToast }) {
  const w = !laIos() && !laChromeMay() && !/Android/.test(navigator.userAgent) ? window.open('', '_blank') : null;
  try {
    const f = await tepBan({ ds, d, nguoi });
    if (w) { w.location.href = URL.createObjectURL(f.blob); return; }
    if (laIos()) {
      const file = new File([f.blob], f.ten, { type: 'application/pdf' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: f.ten }); return; } catch (e) {
          if (e?.name === 'AbortError') return;
          if (e?.name === 'NotAllowedError') { baoToast?.('Bản in đã xong, bấm In lần nữa để mở.'); return; }
        }
      }
    } else if (laChromeMay()) { try { await inThang(f.blob); return; } catch { /* tải tệp thay thế */ } }
    taiVe(f);
  } catch (e) { w?.close(); baoToast?.('Không tạo được bản in: ' + (e?.message || e)); }
}
