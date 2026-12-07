# 0426 · İlk haftalık denetim

## Amaç

Bölümün son işi. Denetim kendi zamanında, kimse başlatmadan bir kez gerçekten çalışır. Raporu sahip panelinde görünür, özeti e-postayla gelir, bulguları kart olarak açılır. Kullanıcının koşulları ölçülür: sunucu ve siteler yorulmadı, satıştaki mağazaya dokunulmadı.

Bölüm: Düzenli denetim (yirminci bölüm). Bölümün son işi.

## Olmazsa olmazlar

- **Zamanlanmış çalışma.** Denetim kendiliğinden çalışır, elle başlatılmaz.
- **Bilinen bulgularla ölçüm.** Denetçinin işe yaradığı, bugün bilinen açık kartlarla ölçülür. Rapor şunları bulmalı ya da var olan kartıyla eşleştirmeli:
  - hattın geçmişinde görünen ara sıra düşen testler (0067, 0118, 0149, 0157, 0192, 0202, 0332, 0395, 0407);
  - kural ve kod uyumsuzlukları (0056, 0162, 0205, 0297).

  Bulamadıkları rapordan sonra ayrı ayrı yazılır, nedenleri ölçülür.
- **Bilerek kaybedilmiş koruma.** Denetimden önce ayrı bir dalda bilerek zayıflatılmış bir koruma "koruma kayıp" olarak bulunur. Dal sonra silinir, ana dala hiçbir şey girmez.
- **Yük ve dokunmama.** Denetim süresince şunlar ölçülür:
  - sunucunun yükü (bekçilerin işlemci ve bellek raporu);
  - sitelerin sağlığı (bekçi turları);
  - satıştaki mağazaya giden istekler (ön kapının günlüğü, denetimin ortamının adresinden: sıfır).
- **Raporun yerleri.**
  - Rapor sahip panelinde görünüyor.
  - E-posta altyapı sahibine geldi.
  - Bulgular kart olarak kararlaştırılan yere yazıldı, var olanlar yeniden açılmadı.
- **Süre ve ücret.** Denetimin süresi 90 dakikanın altında (karar 0249). Ücret ölçülür.
- **Herkese açık günlük.** İlk çalışmanın günlüğü elle de okunur: yalnız sayı taşır, bulgunun ayrıntısı yoktur.

## Sınırlar

- Bulgular bu kartta düzeltilmez. Hangilerinin önce yapılacağına kullanıcı rapora bakarak karar verir.
- Denetimin parçaları ancak ölçüm bir eksik bulursa değişir. Eksik ayrı kart olur ya da ilgili kart yeniden açılır.

## Bitti sayılır

- Zamanlanmış ilk çalışma kendiliğinden bitti.
- Rapor panelde var, e-posta geldi.
- Bilinen bulguların hangilerinin bulunduğu ve bulunmayanların nedeni yazıldı.
- Bilerek kaybedilmiş koruma yakalandı.
- Ana sunucunun yükü ve sitelerin sağlığı denetim süresince olağan. Satıştaki mağazaya denetimden istek gitmedi.
- Çalışmanın günlüğünde bulgu ayrıntısı yok (elle okundu, günlük taraması yeşil).
- Süre ve ücret ölçüldü.
- Kullanıcı raporu gördü.

## Ölçümler

- **İlk rapor elle başlatılan çalışmadan (2026-12-06, hat 47690776959, hafta 49).** Zamanlanmış ilk çalışma 13 Aralık pazar 00.00 UTC'dedir; bu kartın "kendiliğinden bitti", yük ve satıştaki mağaza maddeleri onu bekler. Süre 769 sn (12,8 dk; sınır 90 dk), denetçi 1,03 USD, 415 hat okundu, günlük taraması temiz. 109 bulgu: kritik 1, yüksek 10, orta 81, düşük 17; 65'i var olan karta eşleşti, 44'ü eşleşmedi. Rapor panelde görüldü; e-posta geri döndü (kart 0430).
- **Eşleşmeyen 44 bulgunun incelemesi:** dört kart açıldı (0432 tema ve kayıt arama testleri birlikte süre aşımı, 0433 iki birim testi süre sınırının dibinde, 0434 okuyarak bulunan dört kural uyumsuzluğu, 0435 denetçinin kart eşleştirmesi). Kart gerekmeyenler: kritik koruma kaybı kart 0427'nin konusu; hız ölçümünün 8 düşüşünü kartlar 0218, 0248, 0295, 0329, 0392 düzeltti; tarayıcı düşüşlerinin 27 Kasım'dakiler dışındakiler tarayıcı testlerinin canlı derlemeye geçişinden önceki hatlarda (0251 ailesi; her birinin günlüğü okunmadı), 27 Kasım'daki ikisi kartlar 0341–0342 (çözüldü), 0332 ve 0333'te (açık); dört yavaşlayan giriş testi 60 sn sınırın çok altında; örnek birim testinin tek ve eski düşüşü; `kullanimlar.json` düşüşünü kart 0408 düzeltti.
- **Bilinen bulgular:** bulunan ya da eşleşen 0067, 0149, 0157, 0395, 0056. 0332 bulundu ama eşleşmedi (kart 0435). Bulunmayanlar ve nedenleri: 0118, 0192, 0202 ve 0407'nin düşüşü kartlarına göre yalnız yerel çalışmalarda görüldü (hattın geçmişinde yok; 0407 hatta 47 sn sürüyor, 120 sn sınırının %39'u, yavaşlayan eşiğinin altında). 0162, 0205 ve 0297 okumayla bulunacak türden; bu hafta okunan kural dosyası yalnız `.claude/rules/bilesenler.md` (haftada bir kural dosyası okunur), üçü başka kural dosyalarına bağlı. Mekanik denetim üçünü de ölçmüyor.
- **Bilerek kaybedilmiş koruma (2026-12-06):** zamanlanmış denetim yalnız ana dalda çalışır, ayrı daldaki bozulmuş koruma ona hiç girmez; ölçüm bu yüzden denetimin bozma parçasıyla, ayrı dalda yapıldı. `deneme-0426-kayip-koruma` dalında `cekirdek/moduller/vergi/testler/yuvarlama.test.ts`'ten yarım kuruşu denetleyen üç beklenti silindi. `pnpm bozma-orneklemesi --kod vergi-yarim-kurus`: dalın açıldığı ana dal kaydında (afa1d868) "kırmızı 1", zayıflatılmış dalda "koruma kayıp 1" (kritik); kaynak dosya bozmadan sonra eski hâline döndü. Ana dala hiçbir şey girmedi. Dal ve çalışma kopyası altyapı sahibince silindi (2026-12-06).
- **İkinci elle çalışma (2026-12-07, kullanıcının isteğiyle zamanlanmış görevin iş akışından, hat 47813217049, hafta 50).** Kullanıcı zamanlanmış 13 Aralık çalışmasını beklemeden bu çalışmayla kartın kapanmasını istedi; zamanlanmış çalışmanın kendisine sonra kendisi bakacak. Süre 755 sn (12,6 dk), denetçi 1,33 USD (159 sn), 420 hat okundu (6'sı okunamadı), günlük taraması temiz. 115 bulgu: kritik 1, yüksek 10, orta 82, düşük 22. Rapor sahip panelinde; e-postası "gönderildi" (hizmet kabul etti; teslim, kart 0430 yayınlanınca görülür; hafta 49'un e-postası geri dönmüştü).
- **Ayıklama (hafta 50):** 68 bulgu var olan karta eşleşti (0056 47 satır, 0428 12, 0432 2, 0067, 0157, 0149, 0395, 0294, 0433, 0249). Denetimin önerdiği 47 yeni kartın ikisi gerçekten yeni, kart 0448'de (sahip panelinde elle yazılmış iki başlık, bayat klavye testi cümlesi; ikisi de kodda doğrulandı). Kart gerekmeyenler: okumanın öteki iki bulgusu kart 0434'ün ilk iki maddesi (bugün ihlal yok: sahip panelinde ertelenen odak, sitelerde vitrin klasörü yok); tarayıcı düşüşlerinin 21'i tarayıcı testlerinin canlı derlemeye geçişinden önce (hat 45699117254 öncesi, kart 0251 ailesi); 27 Kasım'daki iki düşüş kartlar 0332 ve 0341–0342; hız ölçümünün yedi düşüşü kartlar 0218, 0295, 0392 ile düzeldi; `kullanimlar.json` (kart 0408) ve örnek birim testinin tek eski düşüşü; yavaşlayan dokuz tarayıcı testi 60 sn sınırının en çok %30'unda; sınırına yaklaşan iki birim testi kart 0433'e not; kritik koruma kaybı kart 0427'nin (not). Denetçinin eşleştiremedikleri kart 0435'e not.
- **Denetimin kendisinde bulunan eksik:** iş akışı önceki raporu vermiyor, bulguların hepsi "yeni" görünüyor, "süren" ve "düzelen" hiç hesaplanmıyor: kart 0449.
- **Yük ve dokunmama (hafta 50, 11.45–11.59 UTC):** bekçinin dört turunda sunucunun işlemci, bellek, disk, kutular ve zamanlayıcılar kontrolü yeşil; iki sitenin "site açık" ve sertifika kontrolü yeşil. Toprak Atölye'nin e-posta, kuyruk ve hatalı iş kontrolleri "ölçülemedi": site 0.85.0'da, durum ucu yok (denetimle ilgisiz). Satıştaki mağazaya (Toprak Atölye) giden istek ön kapının günlüğüyle sayılamadı: ön kapıda erişim günlüğü yok. Denetimin iş akışı ve komutları yalnız sahip paneline (raporun ucu) ve GitHub'a gider, hiçbir site adresi taşımaz (kod okunarak).
- **Kalan (kullanıcı kararıyla sonraya):** zamanlanmış ilk çalışmanın kendiliğinden bitmesi (13 Aralık), e-postanın gelen kutusunda görülmesi (kart 0430'un yayını ve adresin engel listesinden çıkması), raporu kullanıcının görmesi.

## Durum

yapılacak
