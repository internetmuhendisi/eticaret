# 0460 · Mağaza sahibinin sınırları ekranda ve uçlarda

## Amaç

Mağaza sahibi kendi mağazasında her şeyi yönetir, ama sahip panelini, öteki siteleri, yayını ve sunucunun ayarlarını göremez (karar 0014). Bu sınırların bir kısmı bugün testte ölçülüyor: rol erişim testi her yönetici izninin her uçtaki sonucunu dener, sahip girişinin izni mağaza panelinde açılmaz (kart 0399). Ama sınırların tamamı tek listede yazılı değil. Mağaza sahibinin gözünden, gerçek tarayıcıyla ve gerçek istekle hiç ölçülmedi.

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: sınırların listesi tariftedir.

## Olmazsa olmazlar

- **Liste.** Tarifteki her sınır için bir ölçüm: sahip panelinin adresleri ve uçları, öteki sitelerin panelleri ve uçları (başka sitenin oturum çerezi, başka sitenin kimliğiyle istek), sitenin durum ucu ve olay haberi ucu (yalnız sahip anahtarı), yayın ve güncelleme (panelde böyle bir şey olmaması), site klasöründeki ayarlar (kimlik, çekirdek sürümü, eklentilerin açıklığı, satışa açılış, asıl adres) ve mağaza ayarlarından altyapıya ait olanlar.
- **Ekranda.** Mağaza sahibinin rolüyle panelin her sayfası gezilir: altyapıya ait hiçbir ayar ve bağlantı görünmez, altyapı adı yalnız giriş sayfasında ve alt köşede (karar 0004).
- **Uçlarda.** Gerçek istekle, mağaza sahibinin geçerli oturumuyla sahip panelinin ve öteki sitenin uçlarına; hepsi reddedilir ve hiçbir şey yazılmaz.
- **Kapı.** Bulunan her açık hemen kapatılır, testi bozularak kırmızı. Ölçüm ayrıca tek seferlik değil, kontrol hattında kalan bir test olur.
- Ölçüm geçici deneme sitesinde ve Örnek Mağaza'da yapılır.

## Sınırlar

- Toprak Atölye'ye yazılmaz, yayın yapılmaz; gerekirse yalnız okunur.
- Yeni rol ya da izin eklenmez; mağaza sahibinin rolü (tam yetki) değişmez.

## Bitti sayılır

- [ ] Sınırların listesi tarifte, her biri bir testle eşleşiyor.
- [ ] Mağaza sahibinin rolüyle tarayıcıda ve gerçek istekle ölçüm yeşil; bulunan açıklar kapatıldı, bozularak kırmızı.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
