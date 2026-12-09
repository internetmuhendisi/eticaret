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

- [x] Seçilen her kayıtta alan var, boşken şablon çalışıyor; testleri yeşil, şablona düşme bozulunca kırmızı. (Altı tür ve ana sayfa; değişiklik 0093, çekirdek 0.104.0. Yirmi bir bozma kırmızıya düştü, liste kontrol tablosunda.)
- [x] Panelde önizleme ve sınır; tarayıcı testi ve tarama yeşil. (`arama-motoru.test.ts`: ürün ve kategori klavyeyle, vitrinde sonuç, iki renkte ve üç genişlikte tarama. Marka, etiket, blog yazısı, sabit sayfa ve ana sayfanın vitrindeki sonucu tarayıcıda ölçülmez, servis ve kural testlerindedir.)
- [x] Taslakla karşılaştırıldı, yardım içeriği ve kontrol tablosu güncellendi. (Taslakla farklar: ürün ekranında sekme şeridi yok, bölümler alt alta (taslağın kısaltması); önizlemede site ikonu ve fiyat, puan satırı yok: tarif önizlemeyi site adı, adres, başlık ve açıklama diye tanımlar, yapılandırılmış veri kart 0379'dadır. Taslaktaki "fiyat, stok ve puan arama motoruna gider" notu bugün doğru olmadığı için yazılmadı. Panelde ayrı yardım modülü yok; bölümün açıklaması, ipuçları ve kapalı site notu yazıldı, kural dosyaları ve uç belgesi güncellendi.)

## Durum

yapılacak
