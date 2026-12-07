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

- [ ] Komut var, adımları ve dış etkilerin kapalılığı testte, bozmalar kırmızı.
- [ ] Kuru çalıştırma bütün sitelerin planını doğru yazıyor.
- [ ] Belgeler (`planlar/komutlar.md`, kontrol tablosu) güncellendi.

## Durum

yapılacak
