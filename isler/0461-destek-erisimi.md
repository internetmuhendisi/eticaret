# 0461 · Destek erişimi mağaza sahibine görünür

## Amaç

Altyapı sahibi bugün mağaza paneline iki yoldan girer: kurulumun ilk yöneticisi (`ilk-yonetici`, şifresi bu bilgisayarda) ya da sunucu aracının açıp iş bitince kapattığı geçici yönetici (kart 0048, 0375). İkisi de mağaza sahibinin gözünde ekipte sıradan bir hesaptır: kimin, ne zaman, ne için girdiği görünmez, mağaza sahibi bunu kapatamaz. Toprak Atölye'de kurulumun ilk yöneticisi teslimden sonra da açık kaldı: tam yetkili, iki aşamalı girişi yok, hiç giriş yapılmamış (2026-12-08, yalnız okunarak).

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: erişimin kuralları kararlardan gelir.

**Öncelikli (kullanıcı, 2026-12-08):** Toprak Atölye'de açık kalan kurulum yöneticisinin ne olacağı bu kartta ilk karar olarak verilir. O güne kadar hesaba dokunulmaz (satıştaki mağazaya yazılmaz). 0458'den sonra bölümün ilk iş kartı olarak bu kart öne alınabilir.

## Olmazsa olmazlar

- **Tek yol.** Altyapı sahibinin mağaza paneline girişi tek bir destek yolundan olur. Kurulumun ilk yöneticisi teslimde kalmaz; nasıl kapanacağı ya da destek yoluna nasıl çevrileceği tarifte.
- **Mağaza sahibine görünür.** Panelde destek erişiminin durumu (açık, kapalı) ve kaydı: kim, ne zaman girdi, ne kadar kaldı, ne değiştirdi (değişiklik kaydıyla bağlı). Destek hesabı ekip listesinde ayrı işaretlenir.
- **Kapatılabilir.** Mağaza sahibi erişimi kapatır ve açar; kapalıyken destek yoluyla girilemez (uçta ve sunucu aracında). Kapatma ve açma kayda girer. Kapalıyken olay anında ne yapılacağı tarifte.
- **Güvenlik.** Destek girişi altyapı sahibinin kendi kimliğine bağlıdır, iki aşamalı giriş zorunludur, oturum kısa sürer. Kararlarda e-posta seçildiyse her girişte mağaza sahibine bildirim gider.
- **Sahip panelinden.** Sahip panelinin site ayrıntısında destek erişiminin durumu görünür; giriş oradan başlar.
- Gerçek veritabanıyla testler: kapalıyken giriş reddi, kayıt, iki site arasında geçmeme; tarayıcıda mağaza sahibinin ekranı iki renkte ve üç genişlikte, klavyeyle.
- Ölçüm geçici deneme sitesinde ve Örnek Mağaza'da. Uç belgesi, rol erişim testi, kontrol tablosu ve yardım içeriği güncellenir.

## Sınırlar

- Toprak Atölye'deki ilk yönetici bu kartta kapatılmaz: o hesabın ne olacağı kullanıcıya sorulur, satıştaki mağazaya yazmak kart 0465'in işidir.
- Sunucudan veritabanına doğrudan erişim (sunucu araçları, yedek, prova) bu erişimin dışındadır; tarif bunu mağaza sahibine söyler.

## Bitti sayılır

- [ ] Destek yolu, mağaza sahibinin ekranı ve kaydı var; testleri yeşil, kapalılık ve kayıt kuralları bozularak kırmızı.
- [ ] Kurulum komutu teslimden sonra açık kalan bir altyapı hesabı bırakmıyor; açılış kontrolü ya da sunucu denetimi bunu ölçüyor.
- [ ] Uç belgesi, rol erişim testi, kontrol tablosu ve yardım içeriği güncellendi.

## Durum

yapılacak
