# 0403 · Site güncelleme komutu

## Amaç

Bir siteyi yeni çekirdek sürümüne geçirmenin tarifi yazılı (`planlar/komutlar.md`, 2. bölüm). Bugüne kadar Örnek Mağaza'da elle, yayın komutuyla yapıldı. Bu kart tarifi tek sitelik komuta çevirir:

- önce koşullara bakar;
- yedek alır;
- yayınlar ve sağlığını ölçer;
- gözlem süresi boyunca izler;
- bir sorun çıkarsa yalnız o siteyi eski sürüme döndürür.

Bölüm: Tek yerden yönetim. Önce 0402, 0046 ve 0355 bitmiş olmalı.

## Olmazsa olmazlar

- **Tek tanım.** Adımlar kuruluş tarifi gibi tek tanımda durur: komutu, öncekileri, denetimi, geri alışı. Plandaki tablo bu tanımın metnidir.
- **Önkoşullar.** Bunlardan biri tutmazsa komut durur:
  - Site açık, son bekçi raporu yeşil, çalışan sürüm kimliktekiyle aynı.
  - Hedef sürüm deneme sitesinde (karar 0007) sorunsuz çalışıyor ve bekleme süresi doldu: 24 saat, güvenlik güncellemesinde 1 saat (karar 0236). Bu koşul atlanmaz.
  - Hedef sürümün sitelerden istediği yapıldı (kart 0402'nin özeti).
  - Site klasörü hedef sürümün şemasından geçiyor. Sitenin kendi testleri hedef sürümle geçiyor.
- **Sıra.**
  1. Kimlik değişikliği kaydedilir ve kontrol hattından geçer (kart 0041'in kuralı).
  2. Yayından hemen önce yedek alınır.
  3. Yayın, sağlık kontrolü, gözlem süresi gelir. Gözlem süresinde bekçinin kontrolleri ve hata izleme aracındaki yeni hatalar izlenir.
  4. Kayıt yazılır.
  Satıştaki mağaza yalnız sitenin güncelleme saatinde güncellenir (site ayarı, varsayılan 02.00–05.00; karar 0236).
- **Bozulursa.**
  - Sağlık ya da gözlem geçmezse yalnız bu site önceki yayına döner (`pnpm geri-don`). Öteki sitelere dokunulmaz.
  - "Yedekten" notlu değişiklik getiren sürüme komut kendiliğinden geçmez; yayın açık onay ister (`--yedekten-onayli`). Böyle bir sürüm bozulursa eski koda dönülmez, ileri düzeltilir (karar 0244, kart 0414).
  - Kimliğin ana daldaki durumu ne olacağı kararlaştırılır ve yazılır.
- **Yarıda kalma.** Komut yarıda kalırsa kaldığı yerden sürer ya da güvenle durur (kart 0350'nin yolu). Yayın kilidi tutulur. Aynı anda iki güncelleme olmaz.
- **İz.** Her çalıştırma yayın kaydına, sahip panelinin okuduğu güncelleme kaydına ve tarihçeye yazılır.
- **Mağaza sahibi.** Yalnız sürüm notunda göreceği bir yenilik varsa panelde bildirim alır, e-posta gitmez (karar 0236).
- **Önce elle.** `planlar/komutlar.md`'nin kuralıyla komut, Tema Galerisi'nin (0.76.0) güncellemesinde önce tarifle bir kez elle izlenir. Öğrenilenler tarife yazılır.

## Sınırlar

- Birden çok sitenin sırası 0404'tedir; bu komut bir seferde bir site güncelleyen birimdir (değişmez kural 3).
- Büyük sürümde site klasörüne yapılacak değişiklik komutun dışındadır: komut onu gösterir ve durur.

## Bitti sayılır

- Her adımın karar kuralı, bozulma ve geri dönüş yolu sahte sunucuda test edildi: sağlık geçmeyince yalnız o site dönüyor, "yedekten" notunda dönmüyor ve söylüyor, yarıda kalınca sürüyor. Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Sunucuda deneme sitesinde bir kez baştan sona çalıştı. Bilerek bozulan bir yayında yalnız o site geri döndü, öteki siteler etkilenmedi (ölçüldü).
- Plan ve kural tablosu ("Site komutları" satırı) güncel.
- Ağır testler aynı anda tek tek çalıştırıldı.

## Durum

çalışılıyor
