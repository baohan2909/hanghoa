#!/usr/bin/env python3
"""NEW - 30/12/2026 (anh Hân): BÁO CÁO 2 — báo cáo cửa hàng, mỗi cửa hàng một đoạn văn. Khổ A4, để in ra giấy.
Dùng: python3 ve.py so.json bai.json ra.pdf [ten_nhan_vien.json]
  so.json  = kết quả hàm số liệu của một khu vực (bảng số do máy vẽ thẳng từ đây, không gõ tay)
  bai.json = lời viết: {"khu_vuc":"Hồ Chí Minh","mo_dau":"...","tot":[["<mã>","lời"]],"chua_tot":[["<mã>","lời"]],"nhin_chung":[["Ý","lời"]],"ghi_chu":"..."}
  ten_nhan_vien.json = danh sách họ tên để soát: có tên người trong bài thì dừng, không vẽ.
Chữ đậm viết giữa hai dấu sao: **như vầy**. Cửa hàng nhiều ý thì xuống dòng bằng \\n để tách đoạn. Thiếu cửa hàng nào trong bài thì dừng và báo tên."""
import json, os, re, sys
from datetime import date
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor as M
from reportlab.lib.styles import ParagraphStyle as PS
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import BaseDocTemplate, Frame, PageTemplate, Paragraph, Table, TableStyle, Spacer, KeepTogether, HRFlowable

O = os.path.dirname(os.path.abspath(__file__)); PH = next((p for p in (os.path.join(O, '../../public/fonts'), O, '/usr/share/fonts/truetype/liberation') if os.path.exists(os.path.join(p, 'BeVietnamPro-Regular.ttf')) or 'liberation' in p))
KIEU = {'R': 'BeVietnamPro-Regular.ttf', 'B': 'BeVietnamPro-Bold.ttf'} if 'liberation' not in PH else {'R': 'LiberationSans-Regular.ttf', 'B': 'LiberationSans-Bold.ttf'}
for k, f in KIEU.items(): pdfmetrics.registerFont(TTFont(k, os.path.join(PH, f)))
CHU, MO, XANH, KE, NEN = M('#17233B'), M('#5B6675'), M('#1F5F61'), M('#C9D1D8'), M('#E8EFEE'); THU = ['Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy']
ng = lambda v: f'{round((v or 0) / 1000):,}'.replace(',', '.'); g1 = lambda v: f'{v or 0:.1f}'.replace('.', ',')

def ten(t):   # tên gọn, bỏ mã tỉnh và phần đuôi: "Đồng Nai 07 - Nhơn Trạch 2" -> Nhơn Trạch 2, "TNH Gò Dầu - Tây Ninh" -> Gò Dầu
    t = re.sub(r'\s*\((CH|DB)\)$', '', t); ma = re.match(r'^[A-ZĐ]{3} ', t); t = re.sub(r'^[A-ZĐ]{3} ', '', t)
    if ' - ' in t: a, b = t.split(' - ', 1); t = a if ma else b
    return t.strip()

def dam(s): return re.sub(r'\*\*(.+?)\*\*', r'<font name="B">\1</font>', s.replace('&', '&amp;').replace('<', '&lt;'))

def soat(so, bai, nv):
    loi = []; ma = {c['ma']: ten(c['ten']) for c in so['ch']}; co = [m for m, _ in bai['tot'] + bai['chua_tot']]
    loi += [f'Thiếu lời của {ma[m]}' for m in ma if m not in co] + [f'Mã lạ {m}' for m in co if m not in ma] + [f'Trùng {m}' for m in set(co) if co.count(m) > 1]
    chu = ' '.join([bai['mo_dau'], bai.get('ghi_chu') or ''] + [x[1] for x in bai['tot'] + bai['chua_tot'] + bai['nhin_chung']])
    for n in nv or []:
        p = n.split(); cum = {n, ' '.join(p[-2:]), ' '.join(p[-3:])} if len(p) > 2 else {n}
        for c in cum:
            if len(c.split()) > 1 and c in chu and c not in ma.values(): loi.append(f'Có tên người: {c}')
    loi += [f'Chữ máy: {m}' for m in re.findall(r'(?:CH|DB|SA)\d{5}|NS\d{5}', chu)]
    return loi

def ve(so, bai, ra):
    n = date.fromisoformat(so['ngay']); nd = n.strftime('%d/%m/%Y'); thu = 'Chủ nhật' if n.weekday() == 6 else 'Thứ ' + THU[n.weekday()]; kv = so['khu_vuc']; kt = bai['khu_vuc']
    td = lambda a, b: (lambda x, y: f'{x:%d}–{y:%d/%m}' if x.month == y.month else f'{x:%d/%m}–{y:%d/%m}')(date.fromisoformat(a), date.fromisoformat(b)); tuan = td(kv['tuan_tu'], kv['tuan_den'])
    L, T, W = 48, 46, A4[0] - 96; P = lambda s, **k: PS('x', fontName='R', fontSize=10.6, leading=15.6, textColor=CHU, **k) if s == 'th' else PS('y', **k)
    th = P('th', spaceAfter=7.5); th2 = P('th', spaceAfter=2.5); h1 = PS('h1', fontName='B', fontSize=20, leading=25, textColor=CHU, spaceAfter=4); ph = PS('ph', fontName='R', fontSize=9.4, leading=13, textColor=MO, spaceAfter=6); h2 = PS('h2', fontName='B', fontSize=14, leading=18, textColor=XANH, spaceBefore=9, spaceAfter=6, keepWithNext=1); gc = PS('gc', fontName='R', fontSize=9, leading=12.6, textColor=MO, spaceBefore=4, spaceAfter=2)
    s = [Paragraph(f'{kt}: báo cáo cửa hàng', h1), Paragraph(f'{thu}, ngày {nd}. Đơn vị tiền: nghìn đồng. Doanh thu là phần bán tại cửa hàng, đội sale và online ghi riêng.', ph), HRFlowable(width='100%', thickness=1.6, color=XANH, spaceBefore=0, spaceAfter=9), Paragraph(dam(bai['mo_dau']), th)]
    o = lambda t, b=0, a=2, m=CHU: Paragraph(f'<font name="{"B" if b else "R"}">{t}</font>', PS('o', fontSize=8.7, leading=10.8, textColor=m, alignment=a)); d = lambda t, a=2: Paragraph(t, PS('d', fontName='B', fontSize=8, leading=9.8, textColor=CHU, alignment=a))
    dong = [[d('Cửa hàng', 0), d('Doanh thu'), d('Hàng chính'), d('Hàng sale'), d(f'TB ngày tuần {tuan}'), d('Số đơn'), d('Nhân sự'), d('Giờ công'), d('Doanh thu / giờ công'), d('Online'), d('Đội sale')]]
    for c in so['ch']: dong.append([o(ten(c['ten']), 1, 0), o(ng(c.get('dt')), 1), o(ng(c.get('chinh'))), o(ng(c.get('sale'))), o(ng(c.get('tb_tuan_truoc'))), o(c.get('don') or 0), o(c.get('nguoi') or 0), o(g1(c.get('gio'))), o('có đội sale' if c.get('doi') else ng(c.get('dt_gio'))), o(ng(c.get('online'))), o(ng(c.get('doi')))])
    cot = [100, 44, 40, 42, 50, 29, 33, 34, 57, 39, 39]; k = W / sum(cot); b = Table(dong, [x * k for x in cot], repeatRows=1)
    b.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, 0), NEN), ('VALIGN', (0, 0), (-1, 0), 'BOTTOM'), ('VALIGN', (0, 1), (-1, -1), 'MIDDLE'), ('LINEBELOW', (0, 1), (-1, -1), 0.5, KE), ('TOPPADDING', (0, 0), (-1, -1), 4.1), ('BOTTOMPADDING', (0, 0), (-1, -1), 4.6), ('LEFTPADDING', (0, 0), (-1, -1), 3), ('RIGHTPADDING', (0, 0), (-1, -1), 3)])); s.append(b)
    gop = [ten(c['ten']) for c in so['ch'] if c.get('gom_nguoi_doi')]; s.append(Paragraph('Online là doanh thu TikTok tạm tính của cửa hàng trong ngày.' + (f' {", ".join(gop)}: ngày này người của đội sale vẫn làm và hàng bán ghi vào cửa hàng, nên nhân sự và giờ công gồm cả người của đội.' if gop else ''), gc))
    m = {c['ma']: c for c in so['ch']}
    def cua(c, loi):
        x = m[c]; q = ng(x.get('dt')); q = f'{q} trong cửa hàng, đội sale {ng(x["doi"])}' if x.get('doi') else q; v = dam(loi).split('\n'); return [Paragraph(f'<font name="B">{ten(x["ten"])}: {q}.</font> {v[0]}', th if len(v) == 1 else th2)] + [Paragraph(z, th if i == len(v) - 2 else th2) for i, z in enumerate(v[1:])]
    for tieu, ds in (('Cửa hàng bán tốt', bai['tot']), ('Cửa hàng bán chưa tốt', bai['chua_tot'])):
        if ds: s += [Paragraph(tieu, h2)] + [z for x in ds for z in cua(*x)]
    if bai['nhin_chung']: s += [Paragraph('Nhìn chung các cửa hàng', h2)] + [Paragraph(f'<font name="B">{a}.</font> {dam(t)}', th) for a, t in bai['nhin_chung']]
    if bai.get('ghi_chu'): s.append(Paragraph(dam(bai['ghi_chu']), gc))
    tong = [0]
    def chan(cv, doc):
        cv.saveState(); cv.setFont('R', 8); cv.setFillColor(MO); cv.drawString(L, 26, f'Nón Sơn, {kt}, {nd}'); cv.drawRightString(A4[0] - L, 26, f'Trang {doc.page}/{tong[0]}' if tong[0] else ''); cv.restoreState()
    def dung(tep):
        dc = BaseDocTemplate(tep, pagesize=A4, title=f'{kt}: báo cáo cửa hàng {nd}', author='Nón Sơn'); dc.addPageTemplates(PageTemplate(frames=[Frame(L, 42, W, A4[1] - 42 - T, 0, 0, 0, 0)], onPage=chan)); import copy; dc.build(copy.deepcopy(s)); return dc.page
    tong[0] = dung(ra); dung(ra); return tong[0]

if __name__ == '__main__':
    so, bai = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])); nv = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else []; loi = soat(so, bai, nv)
    if loi: print('CHƯA VẼ:\n- ' + '\n- '.join(loi)); sys.exit(1)
    print(sys.argv[3], ve(so, bai, sys.argv[3]), 'trang')
