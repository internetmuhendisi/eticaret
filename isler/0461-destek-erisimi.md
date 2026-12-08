# 0461 · Destek erişimi mağaza sahibine görünür

## Amaç

Altyapı sahibi bugün mağaza paneline iki yoldan girer: kurulumun ilk yöneticisi (`ilk-yonetici`, şifresi bu bilgisayarda) ya da sunucu aracının açıp iş bitince kapattığı geçici yönetici (kart 0048, 0375). İkisi de mağaza sahibinin gözünde ekipte sıradan bir hesaptır: kimin, ne zaman, ne için girdiği görünmez, mağaza sahibi bunu kapatamaz. Toprak Atölye'de kurulumun ilk yöneticisi teslimden sonra da açık kaldı: tam yetkili, iki aşamalı girişi yok, hiç giriş yapılmamış (2026-12-08, yalnız okunarak).

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: erişimin kuralları kararlardan gelir.

**Öncelikli (kullanıcı, 2026-12-08):** Kullanılmayan tam yetkili hesap açık kalmaz. Toprak Atölye'deki kurulum yöneticisi (af6b720a) 2026-12-08 18:14 UTC'de sitenin kendi kapatma yoluyla (`pnpm sunucu-yonetici-kapat`, servis; satır silinmedi, `yonetici.kapatildi` kaydı) devre dışı bırakıldı; yayın yapılmadı (etkin yayın 4, sağlık 0.85.0), açık tam yetkili hesap yalnız mağaza sahibi. Kurulum komutunun kuralı (aşağıda) 0458'den sonra bölümün ilk iş kartı olarak öne alınır.

## Olmazsa olmazlar

- **Tek yol.** Altyapı sahibinin mağaza paneline girişi tek bir destek yolundan olur. Kurallar karar 0261'de: teslimde açık başlar, destek hesabı her şeyi yapabilir ve her işlemi kayıtta "destek" diye işaretlenir, her girişte panelde kayıt ve mağaza sahibine e-posta, kapalıyken olay anında girilmez (olay haberiyle açılması istenir).
- **Kurulum komutu (öncelikli, kullanıcı kararı 2026-12-08).** `pnpm yeni-site-kur` bundan sonra kullanılmayan tam yetkili bir altyapı hesabı bırakmaz. Teknik karar (0261): kurulumun hesabı destek hesabı olarak açılır, yalnız destek yoluyla girilir, iki aşamalı girişi zorunludur, şifre dosyası kalmaz; mağaza sahibinin davetini o gönderir (kapatmak bekleyen daveti düşürürdü, karar 0179). Kurulumun son ölçümü sitede destek hesabı dışında altyapıya ait açık hesap kalmadığını ölçer, bozularak kırmızı.
- **Mağaza sahibine görünür.** Panelde destek erişiminin durumu (açık, kapalı) ve kaydı: kim, ne zaman girdi, ne kadar kaldı, ne değiştirdi (değişiklik kaydıyla bağlı). Destek hesabı ekip listesinde ayrı işaretlenir.
- **Kapatılabilir.** Mağaza sahibi erişimi kapatır ve açar; kapalıyken destek yoluyla girilemez (uçta ve sunucu aracında). Kapatma ve açma kayda girer. Kapalıyken olay anında ne yapılacağı tarifte.
- **Güvenlik.** Destek girişi altyapı sahibinin kendi kimliğine bağlıdır, iki aşamalı giriş zorunludur, oturum kısa sürer. Her girişte mağaza sahibine e-posta gider (karar 0261).
- **Sahip panelinden.** Sahip panelinin site ayrıntısında destek erişiminin durumu görünür; giriş oradan başlar.
- Gerçek veritabanıyla testler: kapalıyken giriş reddi, kayıt, iki site arasında geçmeme; tarayıcıda mağaza sahibinin ekranı iki renkte ve üç genişlikte, klavyeyle.
- Ölçüm geçici deneme sitesinde ve Örnek Mağaza'da. Uç belgesi, rol erişim testi, kontrol tablosu ve yardım içeriği güncellenir.

## Sınırlar

- Toprak Atölye'deki ilk yönetici 2026-12-08'de kapatıldı (yukarıda); bu kart ona yeniden dokunmaz.
- Sunucudan veritabanına doğrudan erişim (sunucu araçları, yedek, prova) bu erişimin dışındadır; tarif bunu mağaza sahibine söyler.

## Bitti sayılır

- [x] Destek yolu, mağaza sahibinin ekranı ve kaydı var; testleri yeşil, kapalılık ve kayıt kuralları bozularak kırmızı. (2026-12-08, çekirdek 0.102.0: sahip panelinin site ayrıntısında "Panele gir" → sitenin sahip ucu → `/yonetim/giris/destek`; değişiklik 0091 ve sahip panelinde 0010; Ayarlar > Destek erişimi, şerit, ekipte "Destek"; on bir bozma kırmızı. "Ne değiştirdi" bugün girişin değişiklik sayısıdır; okunur ayrıntı kart 0466. Sahip panelinin giriş sayfası kod ölçümünde 321 KB'ı buldu; kullanıcı kararıyla kart 0413 bu kartla yapıldı, 237 KB.)
- [x] Kurulum komutu kullanılmayan tam yetkili bir altyapı hesabı bırakmıyor (açmıyor ya da kurulum bitince kapatıyor); kurulumun son ölçümü ve açılış kontrolü bunu ölçüyor, bozularak kırmızı. (2026-12-08, çekirdek 0.102.0: kurulumun hesabı `pnpm sunucu-destek-hesabi-ac` ile şifresiz destek hesabı; hesabın açılış yolu `yoneticiler.acilis_yolu`, değişiklik 0090; açılış kontrolünün "altyapı hesabı" maddesi ve kurulumun denetim adımı aynı kuralla; on bir bozma kırmızı, kilit üç kez. Destek hesabına giriş yolu bu kartın ilk maddesiyle gelir: o güne kadar destek hesabıyla panele girilmez.)
- [x] Uç belgesi, rol erişim testi, kontrol tablosu ve yardım içeriği güncellendi. (İki uç belgesi, izin belgesi, kontrol tablosunun Testler satırı, kural dosyaları; panelde ayrı yardım modülü yok, sayfa ve kart açıklamaları yazıldı.)

## Durum

çalışılıyor
