import { useState } from 'react';
import { sb } from '../lib/supabase.js';
import { laMatMang } from '../lib/mang.js';

export default function Login({ onOk }) {
  const [u, setU] = useState(''); const [p, setP] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [hien, setHien] = useState(false);

  const vao = async () => {
    if (!u || !p) { setErr('Nhập mã đăng nhập và mật khẩu'); return; }
    setBusy(true); setErr('');
    // NEW - 3.176: ô nhập không tự đổi chữ khi đang gõ (gõ tiếng Việt có dấu không bị vỡ); gửi chữ in hoa như cũ
    // 3.282.2: máy chớp mạng thì tự gửi lại sau 1, 3, 6 giây rồi mới báo
    let data, error;
    for (const cho of [1000, 3000, 6000, 0]) {
      ({ data, error } = await sb.rpc('fn_dang_nhap', { p_user: u.trim().toUpperCase(), p_pass: p }));
      if (!error || !laMatMang(error) || !cho) break;
      setErr('Mạng chập chờn, đang thử lại…'); await new Promise((ok) => setTimeout(ok, cho));
    }
    setBusy(false); setErr('');
    if (error && laMatMang(error)) { setErr('Máy này chưa kết nối được tới máy chủ. Kiểm tra mạng của máy rồi bấm Đăng nhập lại.'); return; }
    if (error) { setErr(error.message.replace(/^.*?: /, '')); return; }
    if (!data?.token) { setErr(/khóa/i.test(data?.loi || '') ? data.loi : 'Sai mã đăng nhập hoặc mật khẩu'); return; }
    onOk(data);
  };

  return (
    <div className="login-wrap">
      <div className="login-card">
        <h1>ĐIỀU PHỐI HÀNG HÓA</h1>
        <div style={{ color: 'var(--ink-2)', fontSize: 13, marginTop: 4 }}>
          Đề nghị & điều chuyển hàng hóa — Nón Sơn
        </div>
        <div className="field">
          <label htmlFor="u">Mã đăng nhập</label>
          <input id="u" className="mono" value={u} autoCapitalize="characters" autoComplete="username"
            style={{ textTransform: 'uppercase' }}
            onChange={(e) => setU(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && vao()} placeholder="Mã CH hoặc mã quản lý" />
        </div>
        <div className="field">
          <label htmlFor="p">Mật khẩu</label>
          <div style={{ position: 'relative' }}>
            <input id="p" type={hien ? 'text' : 'password'} value={p} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck="false"
              style={{ width: '100%', paddingRight: 64 }} onChange={(e) => setP(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && vao()} />
            <button type="button" aria-pressed={hien} aria-label={hien ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setHien((x) => !x)}
              style={{ position: 'absolute', right: 2, top: 2, bottom: 2, padding: '0 12px', border: 0, background: 'none', color: '#1E5F63', font: '600 13px var(--font-body)', cursor: 'pointer' }}>{hien ? 'Ẩn' : 'Hiện'}</button>
          </div>
        </div>
        {err && <div className="login-err">{err}</div>}
        <button className="btn btn-primary" style={{ width: '100%', marginTop: 18, justifyContent: 'center' }}
          onClick={vao} disabled={busy}>{busy ? 'Đang kiểm tra…' : 'Đăng nhập'}</button>
      </div>
    </div>
  );
}
