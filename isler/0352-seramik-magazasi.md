# 0352 · Seramik mağazası "Yeni site kur" ile seramik.eticaretmagazasi.com'da

## Amaç

Bölümün sonunda altyapının ilk yeni mağazası komutla açılır: bir seramik mağazası, `seramik.eticaretmagazasi.com` adresinde, bu sunucuda. Komutun gerçek bir mağazada ilk çalışmasıdır; öğrenilenler tarife işlenir.

Bölüm: Yeni mağaza. Bölümün son işi. Önce bu bölümün öteki kartları bitmiş olmalı.

Seramik satışa açılacak gerçek bir mağazadır; satışa açılış bir sonraki bölümdedir (Açılış). Bu bölümde kurulur ve yayına açılır, satışa kapalı kalır (kullanıcı kararı, 2026-11-28).

## Olmazsa olmazlar

- Komut çalışmadan önce kullanıcıdan cevaplar alınır: mağaza adı, sahibinin adı ve e-postası, ne sattığı ve kategorileri, başlanacak demo ve örnek ürünler, eklentiler, temalar, ayarlar, logo ve mağaza bilgileri. Türü gerçek mağazadır. Seramik için sektör demosu yoksa hangi demoyla başlanacağı ya da demosuz başlanacağı sorulur.
- Satışa kapalıdır: gerçek ödeme alınmaz, teslim yapılmaz, mağaza sahibine teslim e-postası gitmez. Gerçek e-posta gönderimi (0060) ve yasal metinler (0063) Açılış bölümündedir; bu bölümde e-posta gönderen adresi ve yasal metinler yer tutucuyla kalır, bunun vitrinde nasıl göründüğü ve ziyaretçinin sipariş verip veremeyeceği kurulumdan önce kullanıcıya söylenir. 0093 (dosyaların yedeği) bu bölümde biter; bitmeden siteye dosya yüklenmez.
- `pnpm yeni-site-kur` (kart 0350) baştan sona çalışır; komutun yaptığı dışında elle adım yapılmaz. Elle bir adım gerekirse komut durur, eksik komuta eklenir ya da nedeniyle kartın sonucuna yazılır.
- Kurulumdan önce ve sonra sunucunun bellek ve işlemci kullanımı ölçülür; üç sitenin (Örnek Mağaza, seramik, yayındaysa Tema Galerisi) kutuları birlikte sınırların altında.
- Kurulumdan sonra: `seramik.eticaretmagazasi.com` şifreli açılıyor, arama motoru kuralı kart 0344'ün kararındaki gibi, sağlık ucu kimlikteki sürümü söylüyor; sunucu denetimi, veri ayrımı (iki site birbirinin veritabanına, dosyalarına ve gizli bilgilerine ulaşamıyor; `pnpm sunucu-veritabani-denemesi`, `pnpm sunucu-gizli-denemesi`), hata izleme denemesi, panel denemesi, gece yedeği tanımlı ve ilk yedek alındı (geri yükleme provası 0068 bittiyse).
- Tarayıcıyla gezinti, telefon ve bilgisayarda: vitrinin ana sayfası, kategori, ürün, sepet ve ödeme adımı (gerçek ödeme yok), panel girişi, Demolar ekranı; Örnek Mağaza'nın hiçbir şeyi değişmedi.
- Örnek Mağaza'nın yayını ve sunucu denetimi kurulumdan sonra da yeşil.
- `planlar/komutlar.md`'ye ilk gerçek kurulumun adımları ve öğrenilenler yazılır.

## Sınırlar

- Teslim ve satışa açılış Açılış bölümündedir: mağaza satışa açılmaz, sahibine e-posta gitmez; 0060 ve 0063 bu karta karıştırılmaz.
- Örnek Mağaza'ya ve Tema Galerisi'ne dokunulmaz.

## Bitti sayılır

- Site komutla kuruldu, `seramik.eticaretmagazasi.com`'da açılıyor.
- Denetimlerin ve gezintinin her adımı kartta yeşil.
- Örnek Mağaza etkilenmedi (ölçüldü).
- Tarif güncel.

## Sonuç (2026-11-29)

Kullanıcının cevapları: mağaza Toprak Atölye, sahibi Deniz Arslan (panel daveti; e-posta kayda girmez), kategoriler Kupa, Tabak, Kâse, Vazo, Saksı; demo1 örnek ürünlerle; eklenti stoğa gelince haber ver; bütün temalar, başlangıç Yumuşak Mevsim, sahibi değiştirebilir; TL, KDV %20, kargoya verme 3 gün; logoyu sahibi yükler. Kullanıcı kararı: geri alınamaz her adımda ayrı onay.

- **Kod adı:** "seramik" çekirdekte sözcük olarak geçtiği için (demo1'in "Seramik Saksı" ürünü, iki test) doğrulama adımında `site-adi-yok.test.ts` ile durdu. Kullanıcı kararıyla kod adı `toprak-atolye`, asıl adres `seramik.eticaretmagazasi.com` (karar 0202 izin verir). Kuru çalıştırma bunu yakalamadı (kart 0364).
- **Elle yapılan iki adım (kart 0364):** komut site kaydını (4e9183b7) ana dala aldı ama göndermedi; `git push origin main` elle yapıldı (kart 0364 ile birlikte, 32a07e1b). Hat 46296924767 yeşil (53 dk); komut hiç çalışmamış hattı beklemeye devam ettiği için durum dosyasındaki kayıt elle 32a07e1b yapıldı.
- **Komutla:** alan adı (A ve AAAA, vekil kapalı), ilk yayın (0.82.2, yayın 1), ilk yönetici (altyapı sahibi), demo1 içe aktarma (21 örnek ürün, işaretli), sahip daveti (bağlantı altyapı sahibinin dosyasında), yedek (ilk veritabanı yedeği ve 305 dosya), hata izleme denemesi, sunucu denetimi, panel denemesi ve yedek provası (83 tablo, 1265 satır) yeşil. Asıl adres IPv4 ve IPv6'da şifreli açılıyor (sertifika 89 gün), arama motorlarına kapalı, deneme adresi 308 ile yönleniyor, sağlık ucu deneme adresinde 0.82.2 diyor.
- **Kaynak:** kurulumdan önce 7,7 GB belleğin 1,46 GB'ı, sonra 1,85 GB'ı kullanılıyor; yük 0,1'den 0,4'e; disk %9. Site kutusu 218 MB, arka plan 141 MB (sınır 1 GB). Tema Galerisi yayında değil.
- **Gezinti** (`sunucu/olusan/gezinti-0352.mts`, kayda girmez; telefon 390 ve bilgisayar 1280): ana sayfa, demo1 kategorisi, Kupa ve ürün sayfası 200, yana kayma ve kod hatası yok; ödeme adımı açılıyor ve "açık bir ödeme yöntemi yok" diyor (banka hesabı yok, kapıda ödeme kapalı: sipariş verilemez); panel girişi asıl adreste, Demolar ekranında demo1 kurulu. **Sepet kırmızı:** sepet ucu `422 vergi-bolgesi-yok` (mağaza adresi boş, kart 0365). Kullanıcı kararı: adresi mağaza sahibi girer, sepet gezintisi ondan sonra yeniden çalışır.
- **Örnek Mağaza:** kurulum boyunca değişiklik kaydına satır düşmedi, yalnız zamanlı işler çalıştı, vitrini 200; sunucu denetiminde yayını yeşil.
- **Veri ayrımı:** `pnpm sunucu-gizli-denemesi` yeşil (Örnek Mağaza ile geçici site; Toprak Atölye'nin kendi dosyaları denenmez). `pnpm sunucu-veritabani-denemesi` ölçüm yapmadan kırmızı: çekirdek 0.82.2, Örnek Mağaza 0.82.0, deneme görüntüyü Örnek Mağaza'nın sürümüyle etiketliyor (kart 0366). Hiçbir siteye dokunulmadı.
- **Açık kalanlar:** sepet gezintisi (adres girilince), veritabanı ayrımı denemesi (kart 0366), komutun ana dal adımı.
- **Adres ve sepet (2026-11-30):** kullanıcı kararıyla mağaza adresi mağaza sahibi gibi panelden, geçici tam yetkili yöneticiyle uydurma bir adresle girildi (Kütahya / Merkez, "Çini Sokak No: 7 (uydurma adres)", 43100; `sunucu/olusan/adres-0365.mts`, kayda girmez): kapı 200, veritabanında yalnız `magazaAdresi` değişti, adres vitrinin alt kısmında görünüyor. Gezinti yeniden çalıştı, bütün adımlar yeşil: sepet telefon ve bilgisayarda ürünle ve "Ödemeye geç"le açılıyor (kargo "Ücretsiz": kargo ücreti girilmemiş), ödeme adımı "ödeme yöntemi yok" diyor, Örnek Mağaza değişmedi. Komutun ana dal adımı 54723c72 ile yapıldı. Açık kalan: veritabanı ayrımı denemesi (kart 0366).
- **Veri ayrımı (2026-11-30, kart 0366):** `pnpm sunucu-veritabani-denemesi` düzeltmeyle sunucuda yeşil, 10 ölçüm. Örnek Mağaza 0.82.0'da kaldığı için deneme ona dokunmadı ve iki geçici siteyle (`vt-deneme-2`, `vt-deneme`) ölçtü: iki yönde ötekinin veritabanına girilemiyor, gizli bilgi yenilemesi yalnız kendi sitesini etkiliyor. Toprak Atölye'nin kendi veritabanıyla ayrı bir deneme yapılmadı; aynı kurulum yolundan açıldığı için bu ölçüm onun yerine geçer. Gizli bilgi denemesi 2026-11-29'da yeşildi. Sonrasında sunucu denetimi yeşil, iki site 200.

## Durum

yapılacak
