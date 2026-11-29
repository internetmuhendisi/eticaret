# demo2 planı: elektronik mağazası, VOLTIS (kart 0349)

Paket `cekirdek/demolar/demo2/` (biçimi karar 0203, 0209). Bu dosya kart sürerken kararları ve içeriği tutar; kart
bitince paketin belgesi `cekirdek/demolar/demo2/KURALLAR.md` olur.

## Kullanıcı kararları (2026-11-29)

1. Katalog kullanıcının görsel paketindeki 12 ürünle kurulur (iki ürünün renk seçeneği, birinin ikinci görseli).
2. Önerilen tema Keskin Çizgi.
3. Ana sayfa demo1 gibi dolu, elektroniğe göre; marka logoları yok (tek marka VOLTIS).
4. Afiş, kategori kutusu ve blog kapağı görselleri ürün görsellerinden türetilir: ürün, markanın renklerindeki
   (grafit, beyaz, elektrik mavisi) düz zeminlere yerleştirilir, yazısız.
5. Kategoriler dört ve düz: Ses, Şarj ve Güç, Bilgisayar Aksesuarları, Akıllı Yaşam. Alt kategori çekirdekte
   desteklenmiyor; kart 0356 ile gelir ve Bilgisayar Aksesuarları "Klavye ve mouse" ile "Kamera ve bağlantı"ya bölünür.
6. Görsellerin kaynağı: kullanıcının yapay zekâyla ürettiği görseller, kullanım hakkı kullanıcıda (altyapı sahibi).

## Katalog

| Ürün | Kategori | Görsel | Gösterdiği |
|---|---|---|---|
| VOLTIS Lumo TWS Kablosuz Kulaklık | Ses | kablosuz-kulaklik-tws | fırsat (bitişli indirim), ana sayfa yorumu |
| VOLTIS Aura 700 Kafa Üstü Kulaklık | Ses | kulaklik-kafa-ustu, -katli | iki görsel, ilgili ürünler |
| VOLTIS Tempo S Bluetooth Hoparlör | Ses | bluetooth-hoparlor (gri), -mavi | renk seçeneği, birleşimin görseli, düşük stok |
| VOLTIS Orbit Akıllı Saat | Akıllı Yaşam | akilli-saat (siyah), -gumus | renk seçeneği, tükenmiş birleşim |
| VOLTIS 65W GaN Şarj Adaptörü | Şarj ve Güç | sarj-adaptoru-65w | süren indirim |
| VOLTIS Volt 10000 Powerbank | Şarj ve Güç | powerbank-10000 | yorumlar |
| VOLTIS Trio 3'ü 1 Arada Şarj Standı | Şarj ve Güç | sarj-standi-3in1 | ilgili ürünler |
| VOLTIS K75 Mekanik Klavye | Bilgisayar Aksesuarları | mekanik-klavye | |
| VOLTIS Glide Kablosuz Mouse | Bilgisayar Aksesuarları | kablosuz-mouse | |
| VOLTIS Hub 7'si 1 Arada USB-C Çoklayıcı | Bilgisayar Aksesuarları | usb-c-hub-7in1 | |
| VOLTIS View 1080p Web Kamerası | Bilgisayar Aksesuarları | webcam-1080p | düşük stok |
| VOLTIS Akıllı Priz | Akıllı Yaşam | akilli-priz | tükenmiş ürün |

Özellikler (dört tür): Garanti süresi (sayı, ay), Bağlantı (liste, filtrede), Suya dayanıklı (evet-hayır),
Kutu içeriği (metin). Elektroniğe özgü bilgi var olan özellik yapısıyla verilir; yeni çekirdek alanı yok.

## Yapılacaklar

- [x] Türetilen görseller (kayan afiş 3, kampanya 3, görselli kampanya 2, geniş afiş, yan afiş, kategori 4, blog 3)
- [x] Paket: tanım, katalog, menüler, düzen, sayfalar, blog, kuponlar
- [x] Paketin belgesi (`cekirdek/demolar/demo2/KURALLAR.md`), boyut ölçümü (5,0 MB, görüntüye girmez)
- [x] Demo testleri (`cekirdek/moduller/demo/testler/demo2.test.ts`), bozmalar
- [x] Gezinti görselleri, vitrin taraması ve taslakla karşılaştırma
- [ ] Hız ölçümü: ürün sayfası kırmızı, kart 0358 (kullanıcı kararı: 0349 beklemez)
- [x] Karar 0210, kontrol tablosu
- [x] Bağımsız kontrol (bulgular düzeldi), bütün birim takımı (332 dosya yeşil, --maxWorkers=4), ana dala alma
