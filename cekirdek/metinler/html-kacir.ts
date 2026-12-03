// HTML'e yazılacak düz metnin kaçırılması (kart 0400'de e-posta şablonundan ayrıldı): tek kural, başka içe aktarması
// yoktur. Sahip panelinin bekçi e-postası şablonun bağımlılıklarını (tema, düzen, dosya servisi) taşımadan kullanır.
export const htmlKacir = (metin: string): string =>
  metin
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
