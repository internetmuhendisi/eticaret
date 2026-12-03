// Değişiklik dosyasının ilk satırındaki geri dönüş notu (karar 0022), örneğin:
// -- Geri dönüş: geri alınabilir. Tablo silinerek geri alınır.
// Güncelleme komutu (guncelle.ts) ve sürüm notlarının okunur bilgisi (kart 0402) aynı kuralı kullanır. Dosya yüklenirken
// hiçbir şey okumaz: sahip panelinin paketlenmiş koduna da girer.
export const geriDonusNotu = /^-- Geri dönüş: (geri alınabilir|yedekten)(\.|$)/;
