# 0456 · Olay aracının haber hatası "Olay kapanamadı" diyor

## Amaç

`pnpm sunucu-sahip-olay-haberi` haber gönderemeyince "Olay kapanamadı (yer:satista-degil)" yazıyor (2026-12-08, olay 373a0f46, Toprak Atölye). Olay kapatılmıyordu; ileti `sahip-paneli/sunucuda.ts`'in olay hatalarının ortak "is-kurali" metninden geliyor. Yanlış ileti, kesinti sırasında okuyanı yanlış yöne götürür.

## Olmazsa olmazlar

- Aracın her işi (aç, haber, kapat) kendi işini söyleyen iletiyle hata verir.
- Haberin bilinen kodları (`satista-degil`, `demo-site`, `alici-yok`, `alici-bilinmiyor`) ne yapılacağını söyleyen düz cümleyle yazılır; örneğin satış durumu bilinmeyen eski çekirdekli sitede "sitenin satış durumu okunamadı" denir.
- Test: haber işinin hatası "kapanamadı" yazmaz.

## Sınırlar

- Haberin kuralı (yalnız satıştaki mağazaya) değişmez.

## Bitti sayılır

- [ ] Üç işin hatası kendi iletisiyle.
- [ ] Haberin kodları düz cümleyle.
- [ ] Testi var, eski hâlde kırmızı.

## Durum

yapılacak
