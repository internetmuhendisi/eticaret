# 0470 · Sayfa başlığı ve açıklaması panelde düzenlenir

## Amaç

Temel paket sayfa başlığı ve açıklamasının ürün, kategori ve sayfa bazında düzenlenmesini ister: boşsa şablondan üretilir. Bugün başlık ve açıklama yalnız şablondan ve kaydın kendi açıklamasından üretilir (`cekirdek/moduller/gorunurluk/sayfa-bilgisi.ts`). Panelde bunları değiştirecek bir alan yok.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0469 bitmiş olmalı: hangi kayıtlarda düzenleneceği ve sınırları kararlardan gelir.

## Olmazsa olmazlar

- Ürün, kategori, marka, etiket, blog yazısı, sabit sayfa ve ana sayfada (Mağaza bilgileri) arama başlığı ve arama açıklaması alanı (karar 0266): veri modeli, servis, uç, panel ekranı. Boşken bugünkü şablon kuralı aynen çalışır. Sabit sayfanın bugünkü `aciklama` alanı arama açıklamasına dönüşür.
- Kural tek yerde (`sayfa-bilgisi.ts`): sekme başlığı kalıbı, açıklamanın kısaltılması, mağaza adı. Vitrin, site haritası ve yapılandırılmış veri aynı değeri okur.
- Panelde arama sonucunun önizlemesi ve uzunluk göstergesi. 60 ve 160 harf uyarıdır; 120 ve 320 harfi aşan değer alanın hatasıyla döner (karar 0266).
- Değişiklik kaydına girer. Kayda uygun olmayan metin (gizli bilgiye benzeyen, denetim karakterli) reddedilir.
- Gerçek veritabanıyla testler: dolu ve boş alan, değişiklik, silinen kayıt, iki site. Rol erişim testi ve uç belgesi. Tarayıcıda klavyeyle düzenleme ve vitrinde sonuç, iki renkte ve üç genişlikte tarama.
- Taslakla karşılaştırma, yardım içeriği ve kontrol tablosu.

## Sınırlar

- Yapılandırılmış veri (0379) ve paylaşım önizlemesi (0471) bu kartta yok.
- Adres adının düzenlenmesi değişmez (kart 0135, 0330).

## Bitti sayılır

- [ ] Seçilen her kayıtta alan var, boşken şablon çalışıyor; testleri yeşil, şablona düşme bozulunca kırmızı.
- [ ] Panelde önizleme ve sınır; tarayıcı testi ve tarama yeşil.
- [ ] Taslakla karşılaştırıldı, yardım içeriği ve kontrol tablosu güncellendi.

## Durum

yapılacak
