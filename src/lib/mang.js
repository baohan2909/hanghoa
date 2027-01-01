// NEW - 3.282.1: nhận ra lỗi do máy mất mạng (Chrome, Safari, Firefox mỗi nơi báo một câu)
export const laMatMang = (e) => /failed to fetch|networkerror|load failed|network connection was lost|network request failed/i.test(e?.message || String(e || ''));
