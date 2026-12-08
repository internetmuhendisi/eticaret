# 0457 · Haber aracı gönderemezse elle haber

## Amaç

Olay tarifinin 30 dakika kuralı (karar 0253) haber aracına bağlı kalmasın. 2026-12-08'de Toprak Atölye'nin kesinti haberi (olay 373a0f46) araçla gidemedi: site çekirdek 0.85.0'da, durum ucu 0.89.0'la geldiği için satış durumu okunamıyor ve araç "satışta değil" diye reddediyor (kart 0442'nin bilerek koyduğu kural). Satıştaki ama eski sürümdeki bir mağazaya tarifin söylediği haber hiçbir yoldan gidemiyordu; haber sitenin güncellemesini bekliyor.

## Olmazsa olmazlar

- Araç haberi gönderemezse (satış durumu bilinmiyor, site cevap vermiyor ve alıcılar okunmamış, eski çekirdek, gönderici yok) sahip panelinin "Mağaza sahibine haber" penceresi nedeni söyler ve yedek yolu açar: haberin konusu ve metni kopyalanacak hâlde, alıcıların sayısı ve nereden alınacağı (alıcı adresleri ekrana yazılmaz ya da yazılacaksa kararı kullanıcıya sorulur).
- Elle gönderilen haber olaya kaydedilir ("elle gönderildi", an ve neden); olayın haber adımı işaretlenir, 30 dakika ölçümü bu anı sayar.
- Satış durumu bilinmeyen mağazada hangi önemin geçerli olduğu (satıştaki gibi mi sayılır) altyapı sahibine sorulur ya da tarifte yazılır.
- `planlar/olay-ani.md`'nin "Mağaza sahibine haber" bölümüne adım eklenir: "Araç gönderemezse elle gönder": pencerenin hazırladığı metin altyapı sahibinin e-postasından gider, olaya elle kaydedilir.
- Sunucu aracı (`pnpm sunucu-sahip-olay-haberi`) aynı durumda nedeni ve yedek yolu söyler (kart 0456'nın iletisiyle birlikte).
- Testler: gönderilemeyen her nedende pencerenin yedek yolu (jsdom ya da tarayıcı), elle kaydın olaya yazılması (gerçek veritabanı); eski hâlde kırmızı.

## Sınırlar

- Haberin kendiliğinden gitmesi yoktur (tarifin kuralı).
- Satış kuralı (yalnız satıştaki mağazaya araçla) gevşetilmez; yedek yol elledir.

## Bitti sayılır

- [ ] Pencere gönderemeyince nedeni ve kopyalanacak metni veriyor.
- [ ] Elle gönderilen haber olaya kaydediliyor, haber adımı işaretleniyor.
- [ ] Tarife adım eklendi.
- [ ] Testleri var, eski hâlde kırmızı.

## Durum

yapılacak
