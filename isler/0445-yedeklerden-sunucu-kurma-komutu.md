# 0445 · Yedeklerden sunucu kurma komutu

## Amaç

Ana sunucu kaybolunca bütün siteleri yeni bir sunucuda yalnız yedeklerden, depodan ve sunucu dışındaki kopyalardan (kart 0444) ayağa kaldıran tek bir komut olmalı. Felaketin ortasında elle adım adım kurmak hem uzun sürer hem hataya açıktır. Aynı komut felaket provasında (kart 0446) geçici bir sunucuda, geçici adreslerle ve dış dünyaya kapalı olarak çalışır.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Önce 0439, 0444 ve 0054 bitmiş olmalı.

## Olmazsa olmazlar

- **Kurulum.** Komut (adı tarifte) sunucuyu var olan kurulum parçalarıyla kurar: `sunucu-kur`, veritabanı ortamları, gizli bilgiler, hata izleme, sahip paneli, ön kapı. Her site için:
  - yedeği seçer (asıl depo ya da ikinci kopya, en yeni ya da verilen an);
  - veritabanını ve dosyaları geri yükler, yedeğin özetiyle karşılaştırır (karar 0240);
  - yayın kaydındaki çekirdek kaydından görüntüyü üretip yayınlar (karar 0252'nin eski sürüm yolu).
- **İki kip.**
  - Gerçek felaket: asıl adresler, onaylı adımlar.
  - Prova: geçici sunucu ve geçici adresler (0439'un kararı), dış etkiler kapalı.
- **Provada dış etkilerin kapalı olması koruma olmalı, disiplin değil:**
  - müşteriye ve mağaza sahibine e-posta gitmez (e-posta anahtarı kurulmaz);
  - ödeme kuruluşuna ve Trendyol'a istek gitmez (anahtarlar kurulmaz, eklenti işleri çalışmaz);
  - arka plan kuyruğundaki zamanlı işler dışarı ulaşamaz;
  - sitelerin arama motoru ayarı kapalı;
  - canlıdaki asıl depoya yazılmaz (yalnız okuyan anahtar);
  - canlı sunucuya ve alan adı kayıtlarına erişen anahtar geçici sunucuda yoktur.

  Her biri ölçülür.
- **Kesilmeye dayanıklılık.** Komut yarıda kalırsa kaldığı yerden sürer. Her adımın süresini yazar.
- **Testler.** Kurallar ve adımların sırası sahte araçlarla, bozuk örnekleriyle testte. Dış etkilerin kapalılığı bozularak kırmızıya düşer.

## Sınırlar

- Canlıdaki sunucuya ve alan adlarına dokunulmaz; gerçek felaket kipi yalnız testte ve kuru çalıştırmada denenir.
- Kuruluş parçalarının kendi davranışı değişmez; yalnız yeniden kullanılır.

## Bitti sayılır

- [x] Komut var, adımları ve dış etkilerin kapalılığı testte, bozmalar kırmızı.
- [x] Kuru çalıştırma bütün sitelerin planını doğru yazıyor.
- [x] Belgeler (`planlar/komutlar.md`, kontrol tablosu) güncellendi.

## Ölçümler

- Kuru çalıştırma 2026-12-08: gizli kopya deneme/20261207T222945Z, Örnek Mağaza (0.96.0, yayın 25), Toprak Atölye (0.85.0, yayın 4), sahip paneli (0.100.0, yayın 14), her birinin en yeni özetli yedeği; adresler felaket alanında. Komut kendini prova kipiyle yeniden başlatır.
- Testler sunucuya bağlanmaz: kurulumun tarifi 43, akış 4 test. Beş bozma kırmızı (kontrol tablosunda).
- Testin ilk hâli kip açıkken komutların ana sunucunun kaydını okuyabildiğini gösterdi: provada varsayılan kayıt felaket sunucusununki oldu, ön kapı engeli ana kaydı açıkça okur.
- Gerçek işler yalnız felaket provasında ölçülür (kart 0446). Bağlama adımı yazılmadı, elle yapılır; komut o adımda nedeniyle durur.

## Durum

çalışılıyor
