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
- **Prova ile çakışmama.** O gece ve ertesi gece prova zamanında ve yeşil. Prova sunucusunun belleği ve işlemcisi denetim boyunca sınırın içinde. Denetim kullanıcısı yedek anahtarlarına erişmedi.

## Sınırlar

- Bulgular bu kartta düzeltilmez. Hangilerinin önce yapılacağına kullanıcı rapora bakarak karar verir.
- Denetimin parçaları ancak ölçüm bir eksik bulursa değişir. Eksik ayrı kart olur ya da ilgili kart yeniden açılır.

## Bitti sayılır

- Zamanlanmış ilk çalışma kendiliğinden bitti.
- Rapor panelde var, e-posta geldi.
- Bilinen bulguların hangilerinin bulunduğu ve bulunmayanların nedeni yazıldı.
- Bilerek kaybedilmiş koruma yakalandı.
- Ana sunucunun yükü ve sitelerin sağlığı denetim süresince olağan. Satıştaki mağazaya denetimden istek gitmedi.
- Prova o gece zamanında çalıştı ve yeşil.
- Süre ve ücret ölçüldü.
- Kullanıcı raporu gördü.

## Durum

yapılacak
