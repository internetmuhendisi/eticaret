# Sahip panelinin uç belgesi

Sahip panelinin kapısındaki her uç burada yazar (kart 0398, karar 0237). Sahip paneli çekirdeğin kapısını kullanır: yanıt zarfı, hata kodları, istek sınırları ve sahte istek denetimi `cekirdek/kapi/uclar.md`'deki gibidir. Uygulamadaki her adresin burada, burada yazan her adresin uygulamada olduğunu `sahip-paneli/kapi/testler/uc-belgesi.test.ts` denetler.

Giriş uçları çekirdeğin yönetici giriş uçlarının aynısıdır (`cekirdek/moduller/oturum/iki-asamali-giris.ts`): veritabanı sahip panelininkidir, çerezler `sahipOturumu`'nun adlarıyladır (`__Host-sahip-*`, `cekirdek/kayitlar/oturum.ts`). Şifremi unuttum ve kayıt ucu yoktur (karar 0236).

### POST /kapi/herkese-acik/giris

Şifre aşaması. Girdi `{ eposta, sifre }`, sınır `siki`. Doğruysa oturum açılmaz, ara adımın çerezi yazılır; veri `{ sonraki: "kod" | "kurulum" }`. Yanlışta `giris-hatasi`.

### POST /kapi/herkese-acik/kod

Kurulu hesabın kod aşaması. Girdi `{ kod }` (zamanlı kod ya da yedek kod), sınır `siki`. Doğruysa oturum çerezleri yazılır, ara adım silinir. Ara adım yoksa `oturum-yok`, kurulum bitmemişse `is-kurali`, yanlış kodda `giris-hatasi`.

### POST /kapi/herkese-acik/kurulum-onay

İki aşamalı girişin kurulumu. Girdi `{ kod }`, sınır `siki`. İlk kod doğruysa kurulum biter, oturum açılır; veri `{ yedekKodlari }` (bir kez gösterilir).

### POST /kapi/herkese-acik/cikis

Oturumu ve ara adımı kapatır, çerezleri siler. Girdi `{}`, sınır `genel`; oturumsuz istek de geçer.

### GET /kapi/herkese-acik/saglik

Uygulamanın ve veritabanının durumu, çekirdeğin sürümü (`saglikDurumu`). Veritabanına ulaşılamazsa `hizmet-kullanilamiyor`. Yayın komutu ve sunucu denetimi kullanır.
