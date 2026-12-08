# 0461 · Destek erişimi mağaza sahibine görünür

## Amaç

Altyapı sahibi bugün mağaza paneline iki yoldan girer: kurulumun ilk yöneticisi (`ilk-yonetici`, şifresi bu bilgisayarda) ya da sunucu aracının açıp iş bitince kapattığı geçici yönetici (kart 0048, 0375). İkisi de mağaza sahibinin gözünde ekipte sıradan bir hesaptır: kimin, ne zaman, ne için girdiği görünmez, mağaza sahibi bunu kapatamaz. Toprak Atölye'de kurulumun ilk yöneticisi teslimden sonra da açık kaldı: tam yetkili, iki aşamalı girişi yok, hiç giriş yapılmamış (2026-12-08, yalnız okunarak).

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: erişimin kuralları kararlardan gelir.

**Öncelikli (kullanıcı, 2026-12-08):** Kullanılmayan tam yetkili hesap açık kalmaz. Toprak Atölye'deki kurulum yöneticisi (af6b720a) 2026-12-08 18:14 UTC'de sitenin kendi kapatma yoluyla (`pnpm sunucu-yonetici-kapat`, servis; satır silinmedi, `yonetici.kapatildi` kaydı) devre dışı bırakıldı; yayın yapılmadı (etkin yayın 4, sağlık 0.85.0), açık tam yetkili hesap yalnız mağaza sahibi. Kurulum komutunun kuralı (aşağıda) 0458'den sonra bölümün ilk iş kartı olarak öne alınır.

## Olmazsa olmazlar

- **Tek yol.** Altyapı sahibinin mağaza paneline girişi tek bir destek yolundan olur.
- **Kurulum komutu (öncelikli, kullanıcı kararı 2026-12-08).** `pnpm yeni-site-kur` bundan sonra kullanılmayan tam yetkili bir altyapı hesabı bırakmaz: ilk yöneticiyi ya hiç açmaz (işini destek yolu ya da geçici yönetici yapar) ya da kurulum bitince sitenin kapatma yoluyla kapatır, şifre dosyasını siler. Hangisi olduğu tarifte; ikisinde de kurulumun son ölçümü sitede altyapıya ait açık hesap kalmadığını ölçer, bozularak kırmızı. Mağaza sahibinin daveti ilk yöneticiye bağlıysa (karar 0212) davetin göndereni yeniden düşünülür.
- **Mağaza sahibine görünür.** Panelde destek erişiminin durumu (açık, kapalı) ve kaydı: kim, ne zaman girdi, ne kadar kaldı, ne değiştirdi (değişiklik kaydıyla bağlı). Destek hesabı ekip listesinde ayrı işaretlenir.
- **Kapatılabilir.** Mağaza sahibi erişimi kapatır ve açar; kapalıyken destek yoluyla girilemez (uçta ve sunucu aracında). Kapatma ve açma kayda girer. Kapalıyken olay anında ne yapılacağı tarifte.
- **Güvenlik.** Destek girişi altyapı sahibinin kendi kimliğine bağlıdır, iki aşamalı giriş zorunludur, oturum kısa sürer. Kararlarda e-posta seçildiyse her girişte mağaza sahibine bildirim gider.
- **Sahip panelinden.** Sahip panelinin site ayrıntısında destek erişiminin durumu görünür; giriş oradan başlar.
- Gerçek veritabanıyla testler: kapalıyken giriş reddi, kayıt, iki site arasında geçmeme; tarayıcıda mağaza sahibinin ekranı iki renkte ve üç genişlikte, klavyeyle.
- Ölçüm geçici deneme sitesinde ve Örnek Mağaza'da. Uç belgesi, rol erişim testi, kontrol tablosu ve yardım içeriği güncellenir.

## Sınırlar

- Toprak Atölye'deki ilk yönetici 2026-12-08'de kapatıldı (yukarıda); bu kart ona yeniden dokunmaz.
- Sunucudan veritabanına doğrudan erişim (sunucu araçları, yedek, prova) bu erişimin dışındadır; tarif bunu mağaza sahibine söyler.

## Bitti sayılır

- [ ] Destek yolu, mağaza sahibinin ekranı ve kaydı var; testleri yeşil, kapalılık ve kayıt kuralları bozularak kırmızı.
- [ ] Kurulum komutu kullanılmayan tam yetkili bir altyapı hesabı bırakmıyor (açmıyor ya da kurulum bitince kapatıyor); kurulumun son ölçümü ve açılış kontrolü bunu ölçüyor, bozularak kırmızı.
- [ ] Uç belgesi, rol erişim testi, kontrol tablosu ve yardım içeriği güncellendi.

## Durum

yapılacak
