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

## Ölçümler (2026-12-09)

- Liste tariftedir (`planlar/teslim-sonrasi.md` 2. bölüm), her satır testiyle eşli.
- Uçlar (`cekirdek/kapi/testler/magaza-sahibinin-sinirlari.test.ts`, iki geçici deneme sitesi): başka sitenin mağaza sahibinin geçerli oturumu bu sitenin 200'ü aşkın yönetici ucunun hepsinde `oturum-yok`, değişiklik kaydı değişmez; mağaza sahibinin yazan her uca (134) altyapı ayarları ve kimlikle gövdesi hiçbir uçta 5xx vermez, site klasörü, mağaza ayarları ve değişiklik kaydı değişmez; şemalar ayrık (altyapının 37 ayarı, kimliğin 9 alanı), servis her birinin adını reddeder; çalışırken dosya yazan kod yalnız dosya servisi ve arka plan sürecinin nabzı.
- Sahip paneli (`sahip-paneli/kapi/testler/magaza-sahibi.test.ts`): mağaza sahibinin oturumu iki çerez adıyla panelin 13 sayfasında girişe yönlenir, 18 ucun hiçbirini açmaz (sağlık ve çıkış oturumsuz da başarı döner, yazmaz), sahip veritabanının hiçbir tablosunda satır sayısı değişmez.
- Ekran (`cekirdek/testler/uctan-uca/magaza-sahibinin-sinirlari.test.ts`): mağaza sahibi panelin her sayfasını ve ayrıntı ekranlarını gezer; altyapı adı yalnız menünün alt köşesinde, çekirdek sürümü, sahip panelinin adı ve altyapı araçlarının adı yok, sitenin kendisi ve tema demosu dışına bağlantı yok, altyapı ayarının adını taşıyan form alanı yok.
- Canlıda yalnız okuyarak: Örnek Mağaza'nın durum ucu anahtarsız ve uydurma anahtarla 401; sahip panelinin site listesi oturumsuz 401, ana sayfası girişe 307. Örnek Mağaza'nın canlı sürümünde olay haberi ucu henüz yok (404). Hiçbir siteye yayın yapılmadı.
- Açık bulunmadı. Dokuz bozma ayrı ayrı denendi, her biri hedeflenen testi kırmızıya düşürdü: sitenin oturum anahtarı denetimi, servisin bilinmeyen ayar reddi, şemaya altyapı ayarı eklenmesi, site klasörüne yazan kod, mağaza bilgileri ucunun altyapı ayarını yazması, sahip uçlarının oturum denetimi, sahip panelinin sayfa kapısı, panelde menü dışında altyapı adı, panelde çekirdek sürümü. İkisi `denetim/korumalar.json`'da (`sahip-paneli-uc-oturumu`, `magaza-ayari-altyapi-adi`), örnekleme komutuyla 2/2 kırmızı.
- Geçici deneme sitesinde gerçek tarayıcıyla ölçüm 0459'un sunucudaki ölçümüyle birlikte yapılabilir; bu kartın testleri hatta kalır.

## Durum

yapılacak
