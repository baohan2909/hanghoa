// NEW - 3.240.x: CÂU HỎI CỬA HÀNG — ngăn chi tiết 1 cửa hàng: câu hỏi + câu trả lời (chữ, chip) + nghe lại ghi âm + báo cáo ngày
import { useEffect, useState } from 'react';
import { rpc, loiChu, ngheLai, BO_TEN, TT_TEN, nhanCau, ngayDai, gioPhut, dongHo } from './goi.js';

function NgheAm({ token, cauId, so }) {
  const [ds, setDs] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const mo = async () => {
    setDang(true); setLoi('');
    try { setDs(await ngheLai({ token, cau_id: cauId })); } catch (e) { setLoi(e.message); }
    setDang(false);
  };
  if (!so) return null;
  if (!ds) {
    return (
      <span>
        <button className="sc5-nut" onClick={mo} disabled={dang}>{dang ? 'Đang mở…' : `Nghe ghi âm (${so})`}</button>
        {loi && <em className="pt-giam" style={{ marginLeft: 8 }}>{loi}</em>}
      </span>
    );
  }
  return (
    <div className="ptch-am">
      {ds.length === 0 && <span>Tệp ghi âm chưa sẵn sàng.</span>}
      {ds.map((x, k) => (
        <div key={k}>
          <small>Bản {k + 1}{x.giay ? ` · ${dongHo(x.giay)}` : ''}{x.luc ? ` · ${gioPhut(x.luc)}` : ''}</small>
          <audio controls preload="none" src={x.url} />
        </div>
      ))}
    </div>
  );
}

export default function ChiTiet({ token, boId, onDong }) {
  const [s, setS] = useState({ d: null, loi: '', dang: true });
  useEffect(() => {
    let huy = false;
    setS({ d: null, loi: '', dang: true });
    rpc('fn_pt_ch_xem', { p_token: token, p_bo_id: boId })
      .then((d) => { if (!huy) setS({ d, loi: '', dang: false }); })
      .catch((e) => { if (!huy) setS({ d: null, loi: loiChu(e), dang: false }); });
    return () => { huy = true; };
  }, [token, boId]);
  useEffect(() => {
    const f = (e) => { if (e.key === 'Escape') onDong(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onDong]);

  const d = s.d;
  const bo = d?.bo;
  const tt = bo?.tom_tat || d?.tom_tat_tam;
  return (
    <div className="ptch ptch-man" onMouseDown={(e) => { if (e.target === e.currentTarget) onDong(); }}>
      <aside className="ptch-ngan" role="dialog" aria-label="Chi tiết câu trả lời của cửa hàng">
        <div className="ptch-ngan-dau">
          <div>
            <h3>{bo?.ten_ch || 'Đang tải…'}</h3>
            {bo && (
              <small>
                {bo.ma_ch} · {ngayDai(bo.ngay)} · <span className={'ptch-bo ' + bo.trang_thai}>{BO_TEN[bo.trang_thai] || bo.trang_thai}</span>
                {bo.mo_luc ? ` · mở lúc ${gioPhut(bo.mo_luc)}` : ''}{bo.gui_luc ? ` · gửi lúc ${gioPhut(bo.gui_luc)}` : ''}
                {bo.diem != null ? ` · mức đầy đủ ${Math.round(bo.diem)}%` : ''}
              </small>
            )}
          </div>
          <button className="ptch-dong" onClick={onDong} aria-label="Đóng">×</button>
        </div>
        <div className="ptch-ngan-than">
          {s.dang && <div className="pt-dang">Đang tải…</div>}
          {s.loi && <div className="pt-trong">Không tải được: {s.loi}</div>}
          {tt && (
            <section className="ptch-the ptch-bc">
              <div className="ptch-bc-dau">
                <h2>{tt.tieu_de || 'Báo cáo ngày của cửa hàng'}</h2>
                <span>{bo?.tom_tat ? (tt.nguon === 'AI' ? 'AI tổng hợp' : 'Tổng hợp theo luật') : 'Bản tạm theo luật — cửa hàng chưa gửi báo cáo'}</span>
              </div>
              <ol className="ptch-bc-dong">{(tt.dong || []).map((x, k) => <li key={k}>{x}</li>)}</ol>
              {tt.y?.length > 0 && <div className="ptch-bc-khoi canh"><b>Ý quan trọng</b><ul>{tt.y.map((x, k) => <li key={k}>{x}</li>)}</ul></div>}
              <div className="ptch-bc-khoi"><b>Việc cần hỗ trợ</b>
                {tt.ho_tro?.length ? <ul>{tt.ho_tro.map((x, k) => <li key={k}>{x}</li>)}</ul> : <p>Không đề nghị hỗ trợ.</p>}
              </div>
            </section>
          )}
          {(d?.cau || []).map((c, k) => {
            const tl = c.tl;
            const coChu = tl && (tl.van_ban || tl.chon?.length);
            return (
              <section key={c.id} className={'ptch-ct-cau' + (tl?.canh ? ' canh' : '')}>
                <div className="ptch-cau-dau">
                  <span className="ptch-cau-so">Câu {k + 1}</span>
                  <span className={'ptch-th' + (c.tinh_huong === 'su_co' || c.tinh_huong === 'giam_manh' ? ' canh' : c.tinh_huong === 'tang_manh' ? ' tot' : '')}>{nhanCau(c)}</span>
                  {c.bat_buoc && <span className="ptch-bb">Bắt buộc</span>}
                </div>
                <p className="ptch-ct-hoi">{c.cau_hoi}</p>
                {c.cau_goc && c.cau_goc !== c.cau_hoi && <p className="ptch-ct-goc">Câu theo luật: {c.cau_goc}</p>}
                {tl?.chon?.length > 0 && <div className="ptch-chip-hang nho">{tl.chon.map((t) => <span key={t} className="ptch-chip on nho">{t}</span>)}</div>}
                <p className={'ptch-ct-tl' + (tl?.van_ban ? '' : ' trong')}>{tl?.van_ban || (coChu ? 'Chỉ chọn ý gợi ý, không ghi thêm chữ.' : 'Chưa trả lời.')}</p>
                <div className="ptch-ct-chan">
                  <span className={'ptch-tt ' + (coChu || tl?.so_tep ? tl.trang_thai : 'chua')}>{TT_TEN[coChu || tl?.so_tep ? tl.trang_thai : 'chua']}</span>
                  {tl?.giay ? <span>Thời lượng nói {dongHo(tl.giay)}</span> : null}
                  {tl?.diem != null && coChu ? <span>Mức đầy đủ {tl.diem}%</span> : null}
                  <NgheAm token={token} cauId={c.id} so={tl?.so_tep || 0} />
                </div>
              </section>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
