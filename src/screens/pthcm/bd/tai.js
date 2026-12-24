// NEW - SQL 386: tải RPC như useTaiPt (chung.js) nhưng tự gọi lại 1 lần khi máy chủ quá thời gian
// (lần gọi đầu sau khi bộ nhớ đệm máy chủ nguội có thể vượt giới hạn 3 giây của vai trò anon; lần sau nhanh hơn nhiều).
import { useEffect, useRef, useState } from 'react';
import { sb } from '../../../lib/supabase.js';
import { thongBao } from '../chung.js';

export function useTaiLai(bat, fn, args, khoa) {
  const [s, setS] = useState({ d: null, loi: '', dang: false });
  const lanRef = useRef(0);
  useEffect(() => {
    if (!bat) return;
    const lan = ++lanRef.current;
    setS((x) => ({ ...x, dang: true, loi: '' }));
    const goi = (con) => sb.rpc(fn, args).then(({ data, error }) => {
      if (lan !== lanRef.current) return;
      if (error && con > 0 && /statement timeout|canceling statement|Failed to fetch|NetworkError/i.test(error.message || '')) { goi(con - 1); return; }
      setS(error ? { d: null, loi: thongBao(error), dang: false } : { d: data, loi: '', dang: false });
    });
    goi(1);
  }, [bat, fn, khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}
