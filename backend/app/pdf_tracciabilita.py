from datetime import datetime
from typing import Any

from fpdf import FPDF


def _testo(valore: Any) -> str:
    return str(valore or "").encode("latin-1", "replace").decode("latin-1")


def _riga(pdf: FPDF, testo: Any, h: float = 4.8) -> None:
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(pdf.epw, h, _testo(testo), new_x="LMARGIN", new_y="NEXT")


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
    pdf.set_x(pdf.l_margin)
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(107, 29, 42)
    pdf.cell(0, 7, _testo(testo), new_x="LMARGIN", new_y="NEXT")
    pdf.set_draw_color(216, 213, 206)
    pdf.line(pdf.l_margin, pdf.get_y(), pdf.w - pdf.r_margin, pdf.get_y())
    pdf.ln(2)
    pdf.set_text_color(31, 36, 33)
    pdf.set_font("Helvetica", "", 9)


def _timestamp_sec(valore: Any) -> float | None:
    if isinstance(valore, datetime):
        return valore.timestamp()
    if isinstance(valore, str) and valore:
        try:
            return datetime.fromisoformat(valore.replace("Z", "+00:00")).timestamp()
        except ValueError:
            return None
    return None


def _scrivi_anagrafica(pdf: FPDF, dati: dict[str, Any]) -> None:
    m = dati["massa"]
    pdf.set_font("Helvetica", "B", 15)
    pdf.set_text_color(107, 29, 42)
    _riga(pdf, f"EnoSmart - Tracciabilita Lotto {m['codice_lotto']}", h=8)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(92, 99, 95)
    pdf.cell(0, 5, f"Generato il {datetime.now().strftime('%d/%m/%Y %H:%M')}", new_x="LMARGIN", new_y="NEXT")
    _titolo_sezione(pdf, "Dati del lotto")
    _riga(
        pdf,
        f"Codice: {m['codice_lotto']} | Tipo: {m['tipo']} | Colore: {m.get('colore', 'ROSSO')} | Stato: {m['stato']}\n"
        f"Vitigno: {m['vitigno']} ({m['annata']}) | Volume: {m['volume_litri']} L | "
        f"Serbatoio: {m.get('serbatoio_codice') or 'N/D'}",
        h=5,
    )
    if dati.get("masse_origine"):
        _riga(pdf, f"Masse origine (blend): {', '.join(dati['masse_origine'])}", h=5)
    if m.get("note"):
        _riga(pdf, f"Note: {m['note']}", h=5)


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
    fmt = "{:.4f}" if campo == "densita" else "{:.2f}"
    pdf.text(pdf.l_margin, y0 + 3, fmt.format(v_max))
    pdf.text(pdf.l_margin, y0 + h, fmt.format(v_min))

    span = (v_max - v_min) or 1.0
    n_tot = max(1, len(serie) - 1)
    ts_list = [_timestamp_sec(r["rilevato_il"]) for r in serie]
    t_min, t_max = ts_list[0], ts_list[-1]
    usa_tempo = t_min is not None and t_max is not None and t_max > t_min

    punti = []
    for i in indici:
        frac = ((ts_list[i] - t_min) / (t_max - t_min)) if (usa_tempo and ts_list[i] is not None) else (i / n_tot)
        punti.append((x0 + frac * w, y0 + h - ((valori_tutti[i] - v_min) / span) * (h - 2) - 1, i))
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


def _scrivi_telemetria_e_picchi(pdf: FPDF, dati: dict[str, Any]) -> None:
    riep = dati.get("riepilogo_telemetria") or {}
    serie = dati.get("telemetria") or []
    _titolo_sezione(pdf, "Telemetria e grafici cinetici")

    if not riep.get("totale_letture"):
        pdf.cell(0, 5, "Nessuna lettura telemetrica registrata per questo lotto.", new_x="LMARGIN", new_y="NEXT")
        return

    _riga(
        pdf,
        f"Letture totali: {riep['totale_letture']} | Allarmi fuori soglia: {riep['allarmi_fuori_soglia']}\n"
        f"Temperatura min/max/media: {riep.get('temp_min')} / {riep.get('temp_max')} / {riep.get('temp_media')} C | "
        f"Densita min/max: {riep.get('densita_min')} / {riep.get('densita_max')}",
        h=5,
    )
    pdf.ln(2)
    _disegna_grafico_serie(pdf, serie, "temperatura", "Andamento Temperatura", " C", (180, 35, 24))
    _disegna_grafico_serie(pdf, serie, "densita", "Andamento Densita", "", (107, 29, 42))

    top_temp = sorted(serie, key=lambda r: float(r["temperatura"]), reverse=True)[:5]
    top_dens = sorted(serie, key=lambda r: float(r["densita"]), reverse=True)[:5]
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(31, 36, 33)
    pdf.cell(0, 5, "Letture con temperatura piu alta (top 5):", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 8.5)
    for r in top_temp:
        stato = " [FUORI SOGLIA]" if r.get("fuori_soglia") else ""
        _riga(pdf, f"- {_formatta_data(r['rilevato_il'])} | {r['serbatoio_id']}: {r['temperatura']} C (densita {r['densita']}){stato}", h=4.5)

    pdf.ln(1)
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(0, 5, "Letture con densita piu alta (top 5):", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 8.5)
    for r in top_dens:
        stato = " [FUORI SOGLIA]" if r.get("fuori_soglia") else ""
        _riga(pdf, f"- {_formatta_data(r['rilevato_il'])} | {r['serbatoio_id']}: densita {r['densita']} ({r['temperatura']} C){stato}", h=4.5)


def _scrivi_analisi_lavorazioni_esiti(pdf: FPDF, dati: dict[str, Any]) -> None:
    _titolo_sezione(pdf, f"Analisi di laboratorio ({len(dati.get('analisi') or [])})")
    for a in dati.get("analisi") or []:
        stato = " [SUPERATA]" if a.get("superata") else ""
        note = f" | Note: {a['note']}" if a.get("note") else ""
        _riga(
            pdf,
            f"- {a['id']} (v{a['versione']}){stato} {_formatta_data(a['rilevata_il'])} | "
            f"Alcol {a['grado_alcolico']}%, pH {a['ph']}, Ac. tot {a['acidita_totale']}, "
            f"Ac. vol {a['acidita_volatile']}, SO2 tot/lib {a['so2_totale']}/{a['so2_libera']}, "
            f"Zuccheri {a['zuccheri_residui']}{note}",
            h=4.5,
        )
    if not dati.get("analisi"):
        pdf.cell(0, 5, "Nessuna analisi registrata.", new_x="LMARGIN", new_y="NEXT")

    _titolo_sezione(pdf, f"Lavorazioni ({len(dati.get('lavorazioni') or [])}) ed Esiti ({len(dati.get('esiti') or [])})")
    for lav in dati.get("lavorazioni") or []:
        extra = f" | {lav.get('serbatoio_origine')} -> {lav.get('serbatoio_destinazione')}" if lav["tipo"] == "TRAVASO" else ""
        if lav.get("prodotto"):
            extra += f" | {lav['prodotto']} ({lav.get('quantita')} {lav.get('unita_misura')})"
        if lav.get("descrizione"):
            extra += f" | {lav['descrizione']}"
        _riga(pdf, f"- [LAV] {_formatta_data(lav['eseguita_il'])} | {lav['tipo']}{extra}", h=4.5)
    for e in dati.get("esiti") or []:
        extra = " | ".join(filter(None, [e.get("lotto_confezionamento"), e.get("acquirente"), e.get("nuova_massa_id"), e.get("motivo")]))
        _riga(pdf, f"- [ESITO] {_formatta_data(e['registrato_il'])} | {e['tipo']} ({e['volume_totale_litri']} L){' | ' + extra if extra else ''}", h=4.5)


def _scrivi_timeline(pdf: FPDF, dati: dict[str, Any]) -> None:
    eventi = dati.get("timeline") or []
    _titolo_sezione(pdf, f"Cronologia completa ({len(eventi)} eventi)")
    for ev in eventi:
        operatore = f" ({ev['operatore']})" if ev.get("operatore") else ""
        _riga(pdf, f"- {_formatta_data(ev['avvenuto_il'])} [{ev['categoria']}] {ev['titolo']}{operatore}", h=4.5)


def genera_pdf_tracciabilita(dati: dict[str, Any]) -> bytes:
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()
    _scrivi_anagrafica(pdf, dati)
    _scrivi_telemetria_e_picchi(pdf, dati)
    _scrivi_analisi_lavorazioni_esiti(pdf, dati)
    _scrivi_timeline(pdf, dati)
    return bytes(pdf.output())


