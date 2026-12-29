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
