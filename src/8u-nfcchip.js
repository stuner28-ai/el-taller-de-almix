
/* ============================== PRECIO DEL CHIP NFC ============================== */
/* Las piezas con chip NFC suman al precio lo que cobras por cada sticker (se configura en el Cotizador). */
const NFC_TOOLS = ['nfc', 'nfcstand'];
const nfcChip = () => CUSTOMER ? +(CUSTOMER.nc || 0) : +(store.get('nfcChip') || 0);
const _estimateN = estimate;
estimate = function () {
  const e = _estimateN(); if (!e || !S.tool || !(NFC_TOOLS.includes(S.tool.id) || S.parts.some(p => p.chip))) return e;
  const c = nfcChip(); if (c > 0 && !e.fixed) { e.chip = c; e.price += c; } return e;
};
const _clientPriceN = clientPrice;
clientPrice = function (e) { const v = _clientPriceN(e); if (!e || !e.chip || (CUSTOMER && CUSTOMER.fp && S.tool && CUSTOMER.fp[S.tool.id])) return v; const r = (CUSTOMER && CUSTOMER.r) || 1; return Math.ceil((v + e.chip) / r) * r; };
const _renderQuoteN = renderQuote;
renderQuote = function () {
  _renderQuoteN(); const q = $('#quote'); if (!q) return;
  q.insertAdjacentHTML('beforeend', `<div class="box" style="margin-top:16px"><h3 style="margin-top:0">📶 Chip NFC</h3><p class="note">Lo que le cobras al cliente por cada sticker NFC (el chip más tu ganancia). Se suma solo al precio de las piezas NFC, también en los kits y en tu enlace para clientes.</p>
    <div class="fld" style="max-width:260px"><label class="l">Precio por chip <em>${esc(Settings.currency)}</em></label><input type="number" id="nfcChipIn" min="0" step="any" value="${+(store.get('nfcChip') || 0)}"></div></div>`);
  $('#nfcChipIn').onchange = e => { store.set('nfcChip', Math.max(0, +e.target.value || 0)); toast('Precio del chip guardado ✔ Vuelve a crear tu enlace para clientes para que lo incluya.'); };
};
