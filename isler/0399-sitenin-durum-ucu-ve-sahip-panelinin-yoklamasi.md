# 0399 · Sitenin durum ucu ve sahip panelinin yoklaması

## Amaç

Sahip paneli her siteye kapının sahip girişinden sorar (karar 0012). Bugün sahip girişinin izni yok, oraya uç yazılamıyor (`cekirdek/kapi/uclar.md`). Bu kart sahip girişinin ilk ucunu, yani sitenin durum ucunu yazar. Sahip panelinin siteleri birkaç dakikada bir sorup son cevapları saklayan yoklamasını da kurar. Öteki kaynaklar da aynı yerde toplanır: kimlik, yayın kaydı, yedek kaydı, açılış kontrolü.

Bölüm: Tek yerden yönetim. Önce 0397 ve 0398 bitmiş olmalı.

## Olmazsa olmazlar

- **Sahip girişi.** Her sitenin kendi anahtarı vardır. Anahtar sitenin ve sahip panelinin gizli bilgi dosyasındadır, kayda girmez. Yeni site kurulurken tarif kurar (`komutlar/kurulus-tarifi.mts`). Anahtarı olmayan, yanlış anahtarlı ve başka sitenin anahtarıyla gelen istek reddedilir. Rol erişim testi sahip girişini de kapsar.
- **Durum ucu.** Yalnız sayı ve tutar döndürür, kişisel veri döndürmez (test).
  - Çalışan sürüm ve parmak izi, açık eklentiler.
  - Hatalı iş sayısı ve türleri (kart 0059).
  - Bekleyen kuyruk ve en eski bekleyen işin yaşı.
  - Satış ve sipariş özeti: bugün ve son yedi gün ciro ile sipariş sayısı, ödeme bekleyen, bakılması gereken, iade. Tutarlar sitenin para biriminde gelir, toplanmaz.
  - Açılış ölçümünün sitedeki maddeleri (kart 0374).
  - Satışa açık mı, bakımda mı.
- **Biçim.** Eski sürümdeki sitelerle de çalışır. Alan eklenebilir, kaldırılamaz (karar 0012). Cevabın şeması sürümlü ve testlidir. Durum ucu olmayan eski sürümlü site "durum ucu yok" görünür, hata vermez.
- **Yoklama.** Sahip paneli birkaç dakikada bir her siteye sorar, istenince hemen yeniler. Bir sitenin yavaşlığı ya da kapalılığı ötekileri bekletmez. Her istek zaman aşımı taşır, siteler aynı anda sınırlı sayıda sorulur. Elli sitede yoklamanın süresi ölçülür. Son cevap ve anı saklanır, kapalı sitenin son bilinen durumu görünür.
- **Öteki kaynaklar.** Okunma yolları sunucu denetimiyle ortaktır, yeniden yazılmaz:
  - kimlik: kayıtlı sürüm, tür, adresler, teslim durumu (kart 0382);
  - yayın kaydı: son yayın, sonuç, geri dönüş;
  - yedek kaydı: gece yedeği, ikinci kopya, son prova;
  - açılış kontrolünün son tam sonucu: `pnpm acilis-kontrolu` her çalışmada sonucu sunucuya yazar.
- **Sunucuya yük.** Yoklama sitenin veritabanına ağır sorgu göndermez. Durum ucunun sorgu sayısı ve süresi büyük mağazada ölçülür.

## Sınırlar

- Ekran 0401'dedir; bu kart veriyi toplar ve saklar.
- Bekçilerin raporu 0400'dedir.

## Bitti sayılır

- Gerçek veritabanıyla: durum ucunun her alanı servisle aynı. Kişisel veri yok. Anahtarsız, yanlış ve başka sitenin anahtarı reddediliyor. Eski biçimdeki cevap okunuyor.
- Yoklama: kapalı ve yavaş site ötekileri bekletmiyor (sahte sitelerle test). Son cevap saklanıyor.
- Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Uç belgesi, rol erişim testi ve tarif güncel. Sunucuda üç sitenin durumu panelin verisinde görünüyor; eski sürümdeki site "durum ucu yok" diyor.
- Testler aynı anda tek tek çalıştırıldı.

## Sonuç (2026-12-03)

- **Sahip girişi ve durum ucu.** Çekirdek 0.89.0, karar 0239. Sahip girişinin ilk ucu sitenin durum ucudur. Her sitenin anahtarı ana anahtardan sunucuda türetilir, yayında kutuya bağlanır, kayda girmez. Kuruluş tarifi anahtarı 0.89.0'dan eski yayında istemez. Uç; sürüm ve parmak izini, eklentileri, hatalı ve bekleyen işleri, satış ve sipariş özetini, açılış ölçümünü ve satış durumunu döndürür. Kişisel veri döndürmez. Cevabın biçimi sürümlüdür, bilinmeyen alan okunur, eksik alan adıyla reddedilir.
- **Yoklama.** Sahip paneli siteleri beş dakikada bir sorar: aynı anda en çok 8 site, istek başına 10 sn. Son cevap ve anı saklanır, kapanan sitenin son bilinen durumu kalır. Kimlik, yayın kaydı, yedek kaydı ve açılış kontrolünün sonucu sunucu kayıtlarından salt okunur okunur. Açılış kontrolü sonucunu her çalışmada sunucuya yazar.
- **Testler.** Gerçek veritabanıyla ve sahte sitelerle (gerçek HTTP sunucuları). Anahtarsız, yanlış ve başka sitenin anahtarı reddedilir. Yavaş, damla damla cevap veren ve kapalı site ötekileri bekletmez. Uç belgesi ve rol erişim testi sahip girişini kapsar. 23 bozma kırmızıya düştü; ayrıntılar `.claude/rules/kurallari-koruyan-kontroller.md`'de. Yerelde birim takımı dört işçiyle 5698/5698 geçti. 31 işçide yerel veritabanının kilit tablosu doluyor (kart 0378).
- **Hat.** 36d490f6'nın hattı (47049916921) yalnız görüntü denetiminde kırmızıydı. Denetim `siteler` adlı her klasörü durduruyor; uç `site-listesi` oldu (0dfbe117), hat 47058362215 yeşil. Örnek Mağaza'nın kimliği 3a304ea1 ile güncellendi, hattı 47070458565 yeşil.
- **Yayın (2026-12-03).** Sahip paneli yayın 4 (0.89.0); önce `yedek-kur` çalıştı, gece betiği değişmişti. Örnek Mağaza yayın 20 (0.89.0): sağlık ucu 0.89.0 diyor, `sunucu-denetle --hizli` yeşil. 09:59 UTC yoklamasında Örnek Mağaza `tamam`, cevap 0.89.0 ve parmak iziyle geldi. Toprak Atölye (0.85.0) `durum-ucu-yok` görünüyor ve dokunulmadı.
- **Elli sitede yoklama (yerel, bir kez geçici ölçümle, testte yok).** Gerçek yoklama işlevi, gerçek veritabanı ve 50 sahte site (gerçek HTTP sunucuları) kullanıldı. Süre siteler sekizerli turlarla sorulduğu için en yavaş cevabın yaklaşık yedi katıdır. Her durumda yoklama aralığının (5 dk) çok altında kalıyor:

  | Durum | Süre (ortanca) |
  |---|---|
  | 50 site, her biri 100 ms'de cevap | 0,76 sn |
  | 50 site, her biri 1 sn'de cevap | 7,0 sn |
  | 45 site 100 ms'de, 3'ü cevapsız, 2'si kapalı | 10,5 sn |
  | 50 sitenin hepsi cevapsız (en kötü durum) | 70 sn |

- **Büyük mağazada durum ucu (yerel, bir kez geçici ölçümle, testte yok).** Kart 0298'in yöntemiyle: servislerle verilen şablon siparişler SQL ile 100.000'e çoğaltıldı ve iki yıla yayıldı. Dağılım %85 teslim, %5 hazırlanıyor, %5 ödeme bekleyen, %3 kısmi iade. Toplam 187 bin kalem ve 378 bin geçmiş satırı; yanında 200 bin arka plan işi var. Her ölçüm bir kez ısındıktan sonra yedi çalışmanın ortancası. Makinenin yük ortalaması 20–26'ydı (32 işlemci).
  - Durumun tamamı 31 sorgu, 66–74 ms.
  - En büyük pay panonun sipariş sayılarıdır (`panoSayilari`): 11 sorgu, 38–66 ms.
  - Açılış ölçümü 9 sorgu, 8–9 ms. Bugünün ve son yedi günün satış özeti 3'er sorgu, 3–5 ms.
  - Hatalı ve bekleyen iş sayımı ile ödeme bekleyen sayımı indeksten okunuyor; her biri 3 ms'nin altında.
  - Yoklama her siteye beş dakikada bir sorduğu için yükü ihmal edilebilir. Ağır sorgu yok, değişiklik gerekmedi.
- **Eksik kalan.** Tema Galerisi sunucuda yok: sunucuda iki site görünüyor, kart üç site istiyordu (kullanıcı kabul etti).

## Durum

yapılacak
