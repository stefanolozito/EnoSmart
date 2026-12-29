from datetime import datetime
from typing import Any

from fpdf import FPDF


def _testo(valore: Any) -> str:
    return str(valore or "").encode("latin-1", "replace").decode("latin-1")


def _formatta_data(valore: Any) -> str:
    if isinstance(valore, datetime):
        return valore.strftime("%d/%m/%Y %H:%M")
    if isinstance(valore, str) and valore:
        try:
            return datetime.fromisoformat(valore.replace("Z", "+00:00")).strftime("%d/%m/%Y %H:%M")
        except ValueError:
            return _testo(valore)
    return "N/D"


def _titolo_sezione(pdf: FPDF, testo: str) -> None:
    pdf.ln(3)
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(107, 29, 42)
    pdf.cell(0, 7, _testo(testo), new_x="LMARGIN", new_y="NEXT")
    pdf.set_draw_color(216, 213, 206)
    pdf.line(pdf.l_margin, pdf.get_y(), pdf.w - pdf.r_margin, pdf.get_y())
    pdf.ln(2)
    pdf.set_text_color(31, 36, 33)
    pdf.set_font("Helvetica", "", 9)


def _scrivi_anagrafica(pdf: FPDF, dati: dict[str, Any]) -> None:
    m = dati["massa"]
    pdf.set_font("Helvetica", "B", 15)
    pdf.set_text_color(107, 29, 42)
    pdf.cell(0, 9, _testo(f"EnoSmart - Tracciabilita Lotto {m['codice_lotto']}"), new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(92, 99, 95)
    pdf.cell(0, 5, f"Generato il {datetime.now().strftime('%d/%m/%Y %H:%M')}", new_x="LMARGIN", new_y="NEXT")
    _titolo_sezione(pdf, "Dati del lotto")
    pdf.multi_cell(
        0, 5,
        _testo(
            f"Codice: {m['codice_lotto']} | Tipo: {m['tipo']} | Stato: {m['stato']}\n"
            f"Vitigno: {m['vitigno']} ({m['annata']}) | Volume: {m['volume_litri']} L | "
            f"Serbatoio: {m.get('serbatoio_codice') or 'N/D'}"
        ),
    )
    if dati.get("masse_origine"):
        pdf.multi_cell(0, 5, _testo(f"Masse origine (blend): {', '.join(dati['masse_origine'])}"))
    if m.get("note"):
        pdf.multi_cell(0, 5, _testo(f"Note: {m['note']}"))


def _disegna_grafico_serie(
    pdf: FPDF,
    serie: list[dict[str, Any]],
    campo: str,
    titolo: str,
    unita: str,
    colore: tuple[int, int, int],
) -> None:
    if not serie:
        return
    if pdf.get_y() + 48 > pdf.h - pdf.b_margin:
        pdf.add_page()

    valori_tutti = [float(r[campo]) for r in serie]
    idx_picco = max(range(len(valori_tutti)), key=lambda i: valori_tutti[i])
    v_min, v_max = min(valori_tutti), valori_tutti[idx_picco]
    passo = max(1, len(serie) // 220)
    indici = sorted({0, len(serie) - 1, idx_picco, *range(0, len(serie), passo)})

    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(31, 36, 33)
    ts_picco = _formatta_data(serie[idx_picco]["rilevato_il"])
    pdf.cell(0, 5, _testo(f"{titolo} - Picco max: {v_max}{unita} ({ts_picco})"), new_x="LMARGIN", new_y="NEXT")

    x0, y0 = pdf.l_margin + 15, pdf.get_y() + 1
    w, h = pdf.w - pdf.l_margin - pdf.r_margin - 16, 28
    pdf.set_draw_color(200, 200, 200)
    pdf.rect(x0, y0, w, h)

    pdf.set_font("Helvetica", "", 7)
    pdf.set_text_color(92, 99, 95)
    pdf.text(pdf.l_margin, y0 + 3, f"{v_max:.4g}")
    pdf.text(pdf.l_margin, y0 + h, f"{v_min:.4g}")

    span = (v_max - v_min) or 1.0
    n_tot = max(1, len(serie) - 1)
    punti = [
        (x0 + (i / n_tot) * w, y0 + h - ((valori_tutti[i] - v_min) / span) * (h - 2) - 1, i)
        for i in indici
    ]
    pdf.set_draw_color(*colore)
    pdf.set_line_width(0.45)
    for (x1, y1, _), (x2, y2, _) in zip(punti, punti[1:]):
        pdf.line(x1, y1, x2, y2)

    px, py = next((px, py) for px, py, i in punti if i == idx_picco)
    pdf.set_fill_color(*colore)
    pdf.ellipse(px - 1.2, py - 1.2, 2.4, 2.4, style="F")
    pdf.set_line_width(0.2)
    pdf.set_y(y0 + h + 2)
    pdf.cell(w / 2 + 15, 4, _formatta_data(serie[0]["rilevato_il"]))
    pdf.cell(0, 4, _formatta_data(serie[-1]["rilevato_il"]), align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(2)


