# 0381 · Satıcısız mağaza işareti

## Amaç

Toprak Atölye örnek mağazadır (kullanıcı kararı, 2026-11-30): arama motorlarına kapalı kalır, hukukçu onayı ve aktarım belgeleri uygulanmaz. Açılış kontrolü (kart 0374) bu iki maddede yalnız "açık" ve "tamam"ı kabul ettiği için kart 0375'in "açılış kontrolü yeşil" şartı karşılanamıyordu. Kullanıcı kararıyla (2026-12-01) kimliğe işaret girer (karar 0227). Kodda adı "satıcısız mağaza"dır (`saticisiz`): "örnek mağaza" projenin demo sitesi Örnek Mağaza ile karışır.

Bölüm: Açılış (on yedinci bölüm). Kart 0375'ten önce.

## Olmazsa olmazlar

- Kimlikte `saticisiz` (varsayılan kapalı), yalnız gerçek mağazada yazılır.
- Açılış kontrolü satıcısız mağazada beyan maddesini "UYGULANMAZ" yazar ve geçmiş sayar, arama motorlarına kapalılığı ölçer; öteki maddeler değişmez.
- Gerçek mağazada kural değişmez.
- Toprak Atölye'nin kimliği işaretlenir.
- Çekirdek sürümü artar, notu yazılır (karar 0205).

## Sınırlar

- Yeni site kurma komutu işareti sormaz.
- Vitrinde "örnek mağaza" yazısı bu kartta değil (kart 0375, panelden).
- Toprak Atölye'nin 0.85.0 yayını bu kartta değil (kart 0375).

## Bitti sayılır

- İşaretli sitede beyan maddesi uygulanmaz, arama motorlarına açıksa kırmızı, öteki maddeler aynen ölçülür, işaretsiz sitede uygulanmayan madde yoktur (testte).
- Demo sitede işaret site doğrulamasında reddedilir (bozuk örneğiyle).
- Kurallar bilerek bozulunca testler kırmızı.

## Ölçülenler (2026-12-01)

- `komutlar/testler/acilis-kurallari.test.ts`: dört yeni test (beyan uygulanmaz ve kapalı site geçer; açık site kırmızı; öteki maddeler aynen kırmızı; işaretsizde uygulanmayan yok). `cekirdek/ayar-semasi/testler/site-klasoru.test.ts`: bozuk örnek `isaretli-demo`.
- Beyan koşulu, gerçek mağazada arama koşulu, her zaman uygulanmama, satıcısız mağazada arama kapalılığı ve şemanın tür kuralı ayrı ayrı bilerek bozuldu, beşi de kırmızıya düştü.
- `pnpm site-dogrula` üç sitede geçti. Komut, çekirdek ortak ve ayar şeması testleri (60 dosya, 1345 test), tür kontrolü ve biçim denetimi temiz.
- `pnpm acilis-kontrolu siteler/toprak-atolye`: beyanlar UYGULANMAZ, arama motoru geçti (kapalı), kırmızı kalanlar ödeme ve kargo, 21 örnek ürün, mağaza sahibinin hesabı (kart 0375'in işi).
- Bağımsız kontrolün bulgularıyla: sürüm 0.84.0'da kalıyordu (0.85.0 ve notu yazıldı), arama motoru maddesi kararın gerekçesini ölçmüyordu (ters yönde ölçülür), uygulanmayan madde son satırda söylenmiyordu (söylenir), "örnek mağaza" adı demo siteyle karışıyordu (ad değişti; çekirdekte site adı taraması da yakaladı).
- İşaretin gerçek satıcılı mağazaya yazılmaması ve kontrolün çıktı biçimi testte yok, yalnız disiplindir.

## Durum

yapılacak
