# 0350 · "Yeni site kur" komutu

## Amaç

Bir müşteri geldiğinde mağazası tek komutla açılır: komut soruları sorar, cevapları özetleyip onay alır, kart 0343'ün tarifiyle siteyi kurar ve yayına açar. Tarif `planlar/komutlar.md`'nin "Yeni site kurmak" bölümüdür.

Bölüm: Yeni mağaza. Önce 0343, 0344, 0345 bitmiş olmalı; ikinci bir mağazayı sunucuya koyduğu için 0068 ve 0132.

## Olmazsa olmazlar

- Sorular (hepsi başta, işin ortasında yeni soru yok; `planlar/komutlar.md` ortak kuralları):
  - mağazanın adı (kod adı ve sipariş öneki addan önerilir), gerçek mağaza mı demo mu;
  - mağaza sahibinin adı ve e-postası;
  - ne sattığı ve kategorileri;
  - alt adres ya da kendi alan adı (kart 0344'ün kuralıyla);
  - başlanacak demo ve örnek ürünlerin gelip gelmeyeceği;
  - kurulacak eklentiler (katalogdan; `/eklenti-ekle` ile aynı tarif ve kurallar, kart 0145; tarifi olmayan eklentide durur);
  - kullanılabilecek temalar ve mağaza sahibinin temayı değiştirip değiştiremeyeceği;
  - varsayılandan farklı olacak ayarlar: şemanın varsayılanı gösterilir, bu site için öneri söylenir.
- Mağaza sahibinin adı ve e-postasının nereye yazıldığı (yalnız kimlik mi, mağaza sahibi hesabı mı, davet mi; teslim tarifiyle ilişkisi) kullanıcıya sorulur; kişisel bilgi site klasörüne ve GitHub'a girmez, girecekse ayrıca kararlaştırılır.
- "Ne sattığı ve kategorileri": demo seçilmişse demonun kategorilerine eklenir mi yerine mi geçer, kullanıcıya sorulur.
- Geri alınamaz adımlardan (alan adı kaydı, gönderme, yayın, e-posta) hemen önce ayrıca onay; gizli bilgi kayda girmez; kontrol geçmezse durur, atlatan seçenek yoktur.
- Komut tarifin tek tanımını okur, yayın, gizli bilgi, yedek, hata izleme, ön kapı ve alan adı için var olan komutları çağırır, adımlarını yeniden yazmaz. Site klasörü kendi çalışma kopyasında yazılır, kaydedilir, hat yeşil beklenir (hat ücretli, gönderme onay ister), yeşil kayıtla yayınlanır.
- Yarıda kalırsa ne yapıldığını ve kaldığı yeri söyler; aynı cevaplarla yeniden çalıştırılınca kaldığı yerden sürer, yapılmış adımı ikinci kez yapmaz. Hiç teslim edilmemiş bir siteyi kaldırmanın yolu vardır (deneme kurulumunun temizliği için): kutular, veritabanı, gizli bilgiler, ön kapı satırı, alan adı kaydı (onayla), site klasörü.
- Sunucunun kapasitesi kurulumdan önce ölçülür (bellek, disk); yeni sitenin iki kutusu sığmıyorsa durur ve söyler (sunucu başka projelerle paylaşılıyor).
- Komutun soruları, özeti ve karar kuralları birim testinde; bütün akış geçici bir demo siteyle deneme adresinde baştan sona bir kez çalıştırılır ve site kaldırılır; sunucu denetimi kaldırmadan önce ve sonra yeşil.
- Bitince `planlar/komutlar.md` "Elle yaparken" yerine "Komutla" bölümü: ilk çalıştırmanın adımları ve öğrenilenler.

## Sınırlar

- Teslim (satışa açma, mağaza sahibinin ilk girişi, teslim e-postası) yapılmaz; kurulan site satışa açık değildir (`planlar/komutlar.md`).
- Sahip paneli yazılmaz.
- Güncelleme komutu yazılmaz.
- Seramik mağazası kart 0352'de kurulur.

## Bitti sayılır

- Birim testleri yeşil, her karar kuralı bilerek bozularak kırmızı.
- Geçici demo site komutla kuruldu, deneme adresinde açıldı, sunucu denetimi, hata izleme denemesi ve ilk yedek geçti, sonra kaldırıldı.
- Yarıda kesilen kurulum kaldığı yerden sürdü (bir kez elle, kartta).
- `planlar/komutlar.md` güncel.

## Notlar

- 2026-11-29, kullanıcı kararı: karar 0212'nin ilk iki maddesi değişti. Mağaza sahibinin adı ve e-postası kurulumda sorulur, panele davet hazırlanır (bağlantı altyapı sahibine dosyayla, 3 gün, komutla yenilenir). Gerçek mağazada başlanacak demo ve örnek ürünler sorulur, demo Demolar ekranının içe aktarmasıyla uygulanır, örnekler işaretli gelir.
- 2026-11-29, sunucu denemesinin bulgusu: kart 0360 çekirdeğin iki dosyasını değiştirdiği için ilk yayın karar 0205'in kuralıyla durdu (0.82.0 Örnek Mağaza'da başka çekirdekle yayında); sunucuya bir şey kurulmadı. Çekirdek 0.82.1 oldu, yeni sitenin kimliği 0.82.1; Örnek Mağaza 0.82.0'da kalır.
- 2026-11-29, sunucu denemesinin sonucu: `deneme-kurulum` (gerçek mağaza, demo2 örnekli) komutla kuruldu, deneme adresinde açıldı; yayın, ilk yönetici, demo içe aktarma, sahip daveti, ilk yedek, hata izleme denemesi (0.82.2, kart 0361'den sonra), sunucu denetimi, yedek provası ve ana dal adımları yapıldı. Yarıda kalma: ilk yayın karar 0205'in kuralıyla durdu, sürüm artırılınca aynı komutla kaldığı yerden sürdü. Yedek provası bir kez kırmızıydı (`arka_plan_isleri: 100 satır, yedekte 99`): yedek 17:09:58'de alındı, arka plan süreci 17:10:08'de zamanlı iş ekledi, prova canlıyı sonradan özetledi (ölçüldü); yeniden çalışınca yeşil (83 tablo, 958 satır, 175 dosya), kalıcı düzeltmesi kart 0363. Sunucu denetimi kaldırmadan önce yeşil, `pnpm site-kaldir deneme-kurulum --onayli` bütün sunucu kayıtlarını kaldırdı (ölçüldü), sonra denetim yeşil.

## Durum

yapılacak
