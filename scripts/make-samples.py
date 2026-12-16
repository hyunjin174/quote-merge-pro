#!/usr/bin/env python3
"""견적서 통합 변환기 테스트용 한국어 견적서 샘플 4종 생성.

- 텍스트 PDF  : samples/샘플_견적서_대성철거.pdf
- 스캔 이미지 : samples/샘플_견적서_우성환경_스캔.png  (PDF 렌더 → PNG)
- HWPX       : samples/샘플_견적서_한빛설비.hwpx
- HWP5       : samples/샘플_견적서_한빛설비.hwp       (rhwp convert)

사용: python3 scripts/make-samples.py
"""
import json
import os
import subprocess
import tempfile

import pymupdf
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

HERE = os.path.dirname(os.path.abspath(__file__))
SAMPLES = os.path.normpath(os.path.join(HERE, "..", "samples"))
FONT_PATH = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
FONT_BOLD = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
pdfmetrics.registerFont(TTFont("NotoKR", FONT_PATH))


def draw_quote_pdf(path, vendor, bizno, phone, site, date, rows, note=""):
    """텍스트 레이어가 있는 A4 견적서 PDF를 reportlab으로 그린다."""
    c = canvas.Canvas(path, pagesize=A4)
    W, H = A4
    left, right = 18 * mm, W - 18 * mm

    c.setFont("NotoKR", 22)
    c.drawCentredString(W / 2, H - 28 * mm, "견  적  서")

    c.setFont("NotoKR", 9.5)
    c.drawString(left, H - 40 * mm, f"공급자: {vendor}   사업자등록번호: {bizno}   연락처: {phone}")
    c.drawString(left, H - 45.5 * mm, f"현장: {site}")
    c.drawRightString(right, H - 40 * mm, f"견적일: {date}")
    c.drawRightString(right, H - 45.5 * mm, "견적 유효기간: 30일")

    cols = ["품명", "규격", "단위", "수량", "단가", "금액", "비고"]
    widths = [38 * mm, 30 * mm, 12 * mm, 14 * mm, 22 * mm, 28 * mm, 30 * mm]
    # 폭 합 = 174mm (좌우 여백 18mm 씩 → 174mm)
    xs = [left]
    for w in widths:
        xs.append(xs[-1] + w)

    top = H - 56 * mm
    row_h = 8.2 * mm
    header_h = 9 * mm

    def hline(y, lw=0.6):
        c.setLineWidth(lw)
        c.setStrokeColor(colors.HexColor("#1f2937"))
        c.line(left, y, right, y)

    def vlines(y_top, y_bottom):
        c.setLineWidth(0.4)
        c.setStrokeColor(colors.HexColor("#6b7280"))
        for x in xs:
            c.line(x, y_top, x, y_bottom)

    # 헤더
    c.setFillColor(colors.HexColor("#eef2ff"))
    c.rect(left, top - header_h, right - left, header_h, fill=1, stroke=0)
    c.setFillColor(colors.black)
    c.setFont("NotoKR", 9.5)
    for i, col in enumerate(cols):
        c.drawCentredString((xs[i] + xs[i + 1]) / 2, top - header_h + 2.6 * mm, col)
    hline(top, 1.1)
    hline(top - header_h, 0.7)

    y = top - header_h
    c.setFont("NotoKR", 9.2)
    total = 0
    for r in rows:
        name, spec, unit, qty, price, amount, memo = r
        total += amount
        y -= row_h
        c.drawString(xs[0] + 2 * mm, y + 2.4 * mm, name)
        c.drawString(xs[1] + 1.5 * mm, y + 2.4 * mm, spec)
        c.drawCentredString((xs[2] + xs[3]) / 2, y + 2.4 * mm, unit)
        c.drawRightString(xs[4] - 2 * mm, y + 2.4 * mm, f"{qty:,}")
        c.drawRightString(xs[5] - 2 * mm, y + 2.4 * mm, f"{price:,}")
        c.drawRightString(xs[6] - 2 * mm, y + 2.4 * mm, f"{amount:,}")
        c.drawString(xs[6] + 2 * mm, y + 2.4 * mm, memo)
        hline(y, 0.4)

    # 합계 / 부가세
    c.setFont("NotoKR", 9.5)
    vat = round(total * 0.1)
    y -= row_h
    c.drawString(xs[0] + 2 * mm, y + 2.4 * mm, "합계")
    c.drawRightString(xs[6] - 2 * mm, y + 2.4 * mm, f"{total:,}")
    hline(y, 0.5)
    y -= row_h
    c.drawString(xs[0] + 2 * mm, y + 2.4 * mm, "부가세")
    c.drawRightString(xs[6] - 2 * mm, y + 2.4 * mm, f"{vat:,}")
    hline(y, 0.4)
    y -= row_h
    c.setFont("NotoKR", 10.5)
    c.drawString(xs[0] + 2 * mm, y + 2.2 * mm, "총 견적금액")
    c.drawRightString(xs[6] - 2 * mm, y + 2.2 * mm, f"{total + vat:,}")
    hline(y, 0.8)

    # 세로선 (헤더 위 ~ 마지막 행)
    vlines(top, y)

    if note:
        c.setFont("NotoKR", 8.8)
        c.drawString(left, y - 8 * mm, note)
    c.showPage()
    c.save()


def make_pdf_sample():
    out = os.path.join(SAMPLES, "샘플_견적서_대성철거.pdf")
    rows = [
        ("내부 마감재 철거", "벽체·천장", "㎡", 320, 9500, 3040000, "2~5층"),
        ("바닥 타일 철거", "600각", "㎡", 185, 7800, 1443000, ""),
        ("폐기물 수집·운반", "5톤 덤프", "㎥", 85, 78000, 6630000, "상차 포함"),
        ("목공 폐기물 처리", "혼합", "톤", 12, 145000, 1740000, ""),
        ("철근 절단 및 반출", "H빔", "식", 1, 850000, 850000, ""),
        ("방수층 제거", "우레탄 2회", "㎡", 96, 11000, 1056000, ""),
    ]
    draw_quote_pdf(
        out,
        "대성철거산업",
        "312-45-67890",
        "041-123-4567",
        "보령시 동대동 리모델링 101동",
        "2026-12-16",
        rows,
        "※ 상기 견적은 현장 확인 후 변동될 수 있습니다.",
    )
    return out


def make_image_sample():
    pdf_tmp = os.path.join(SAMPLES, "_tmp_wuseong.pdf")
    rows = [
        ("석면 함유 자재 해체", "슬레이트", "㎡", 240, 18500, 4440000, ""),
        ("지정폐기물 운반", "5톤", "㎥", 40, 95000, 3800000, ""),
        ("폐기물 처리", "소각", "톤", 8, 210000, 1680000, ""),
        ("공사장 청소", "인력", "일", 12, 160000, 1920000, ""),
        ("임시 가설펜스 설치", "2m", "m", 60, 28000, 1680000, ""),
    ]
    draw_quote_pdf(
        pdf_tmp,
        "우성환경",
        "214-56-78901",
        "041-234-5678",
        "천안시 물류창고 신축현장",
        "2026-12-16",
        rows,
        "※ 지정폐기물 처리 확인서 포함.",
    )
    out = os.path.join(SAMPLES, "샘플_견적서_우성환경_스캔.png")
    doc = pymupdf.open(pdf_tmp)
    page = doc[0]
    pix = page.get_pixmap(matrix=pymupdf.Matrix(2.4, 2.4), alpha=False)
    pix.save(out)
    doc.close()
    os.remove(pdf_tmp)
    return out


def make_hwpx_hwp_sample():
    hwpx = os.path.join(SAMPLES, "샘플_견적서_한빛설비.hwpx")
    hwp = os.path.join(SAMPLES, "샘플_견적서_한빛설비.hwp")
    spec = {
        "version": "1",
        "title": "견적서",
        "blocks": [
            {"type": "paragraph", "text": "견 적 서"},
            {"type": "paragraph", "text": "공급자: 한빛설비  사업자등록번호: 134-22-33445  대표: 김한빛  연락처: 041-345-6789"},
            {"type": "paragraph", "text": "현장: 보령시 상가 급수·배수 보수  견적일: 2026-12-16"},
            {
                "type": "table",
                "rows": [
                    ["품명", "규격", "단위", "수량", "단가", "금액", "비고"],
                    ["급수관 교체", "PB 20mm", "m", "120", "14,000", "1,680,000", "지하→3층"],
                    ["배수관 보수", "PVC 75mm", "m", "45", "22,000", "990,000", ""],
                    ["보일러 교체", "콘덴싱 25kW", "대", "2", "1,850,000", "3,700,000", ""],
                    ["수전 교체", "양변기 포함", "개", "6", "185,000", "1,110,000", ""],
                    ["배관 단열재 시공", "EPDM 13t", "m", "165", "6,500", "1,072,500", ""],
                    ["합계", "", "", "", "", "8,552,500", ""],
                    ["부가세", "", "", "", "", "855,250", ""],
                ],
            },
            {"type": "paragraph", "text": "※ 상기 견적은 자재 단가 변동 시 조정될 수 있습니다."},
        ],
    }
    with tempfile.TemporaryDirectory() as td:
        sp = os.path.join(td, "spec.json")
        with open(sp, "w", encoding="utf-8") as f:
            json.dump(spec, f, ensure_ascii=False)
        subprocess.run(["rhwp", "scaffold", sp, "-o", hwpx, "--json"], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["rhwp", "convert", hwpx, hwp, "--verify", "--json"], check=True, stdout=subprocess.DEVNULL)
    return hwpx, hwp


def main():
    os.makedirs(SAMPLES, exist_ok=True)
    paths = [make_pdf_sample(), make_image_sample(), *make_hwpx_hwp_sample()]
    for p in paths:
        print(p, os.path.getsize(p))


if __name__ == "__main__":
    main()
