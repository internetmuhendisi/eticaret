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

### POST /kapi/herkese-acik/sifre-degistir

Altyapı sahibinin şifre değiştirmesi (kart 0408). Sahip panelinde rol ve izin kaydı yoktur: uç herkese açık girişte tanımlıdır, oturumu kendisi sorar (`oturumuIste`, sahip çerezleriyle); oturumu açık olmayan istek `oturum-yok` alır, servis çağrılmaz. Girdi `{ mevcutSifre, yeniSifre, kod }` (kod telefondaki 6 haneli zamanlı kod), sınır `siki`. Kural çekirdeğin `yoneticiSifreDegistir`'idir: şu anki şifre girişin, kod kod girişinin deneme sınırına sayılır. Doğruysa şifre değişir, bütün oturumlar ve yarım girişler kapanır, bu cihaz için yeni oturum çerezleri yazılır; veri `{}`. Yanlış şifrede `dogrulama` (`mevcutSifre`, `sifre-yanlis`), yanlış kodda `dogrulama` (`kod`, `kod-yanlis`), sınır dolunca `istek-siniri`.

### GET /kapi/herkese-acik/site-listesi

Yayındaki sitelerin verisi (kart 0399, karar 0239): kimlik özeti, yayın (etkin yayın, sürümü, son kayıt, geri dönüş), yedek (son gece yedeği, ikinci kopya, prova ve sorunlar), açılış kontrolünün son sonucu ve yoklamanın son cevabı (`sonuc`, `ayrinti`, `denemeZamani`, `sureMs`, `cevap`, `cevapZamani`). Site sorulamazsa son geçerli cevap ve anı kalır. Oturumu açık olmayan istek `oturum-yok` alır (`oturumuIste`, `sahip-paneli/kapi/oturum-denetimi.ts`). Girdi yok, sınır `genel`. Veri `{ siteler: SiteVerisi[] }` (`sahip-paneli/yoklama/veri.ts`).

### POST /kapi/herkese-acik/yoklama

Siteleri hemen yeniden sorar (kart 0399). Oturum ister. Girdi `{}`, sınır `siki`. Bitince veri `{ durum: "bitti", siteler, sureMs, sonuclar }` (sonuç başına site sayısı); süren yoklama varsa `cakisma`.

### POST /kapi/herkese-acik/denetim-raporu

Haftalık denetimin raporu (kart 0425, karar 0249). GitHub'ın zamanlanmış işinden gelir (`komutlar/haftalik-denetim.mts`): dış kuruluş ucudur (`disKurulus`, sınır `bildirim`), çerez okumaz, sahte istek denetimi uygulanmaz. Doğruluk `Authorization: Bearer <anahtar>`'dandır: anahtar sunucudaki `DENETIM_RAPOR_ANAHTARI` ile (dışarıdan gelen gizli bilgi, dosyası `denetim_rapor_anahtari`) özetleri sabit sürede karşılaştırılarak denetlenir; anahtar yoksa, sunucuda kurulmamışsa ya da tutmazsa `oturum-yok`. Anahtar şemadan önce sorulur: anahtarsız istek raporun yapısını öğrenemez. Gövde raporun şemasıdır (`sahip-paneli/denetim/rapor-bicimi.ts`), en çok 2 MB; uymazsa `dogrulama`. Aynı rapor (şemanın sırasıyla yazılmış JSON'unun SHA-256 özeti) ikinci kez yeni satır yazmaz. Veri `{ durum: "kaydedildi" | "vardi", kimlik }`. Sitelerin hiçbir verisine dokunmaz.

### POST /kapi/herkese-acik/eposta-olayi

E-posta hizmetinin (Resend) teslim olayı (kart 0430, karar 0254). Resend sunucudan gönderir: dış kuruluş ucudur (`disKurulus`, sınır `bildirim`), çerez okumaz, sahte istek denetimi uygulanmaz. Gövde çözülmeden metin olarak alınır (`govde: "metin"`): doğruluk Svix imzasındandır (`svix-id`, `svix-timestamp`, `svix-signature`; `sahip-paneli/eposta-teslimi/imza.ts`), anahtar sunucudaki `EPOSTA_OLAY_ANAHTARI` (dışarıdan gelen gizli bilgi, dosyası `eposta_olay_anahtari`, kurulumu `pnpm sunucu-sahip-eposta-olay-anahtari`). Anahtar yoksa ya da geçersizse (`whsec_` ve en az 16 bayta çözülen base64 değilse), başlık eksikse, imza tutmazsa ya da zamanı 5 dakikadan eski ya da ileriyse `oturum-yok`, hiçbir şey yazılmaz; imza gövdeden önce sorulur. Geçerli imzalı olayda veri `{ durum }`: `yazildi` (durum sahip panelinin e-postasına yazıldı), `vardi` (aynı Svix kimliği daha önce yazıldı), `taninmayan-tur` (teslimle ilgisiz olay), `bekletildi` (iletinin satırı henüz yok: olay saklanır, satır yazılınca uygulanır, bir gün içinde gelmezse silinir; aynı hesabın sitelerinin iletisi de böyledir), `bozuk` (gövde olayın biçiminde değil); hepsi 200'dür, Resend yeniden göndermez. Olayın gövdesi saklanmaz.

### GET /kapi/herkese-acik/denetim-raporu-indir

Bir denetim raporunun JSON'u (kart 0425): kartları dala yazan komut okur (`komutlar/denetim-dali.mts --rapor`). Oturum ister (`oturumuIste`). Girdi `{ kimlik }`, sınır `genel`. Dosya indirilir (`denetim-<hafta>.json`, `private, no-store`); olmayan rapor `bulunamadi`.

### POST /kapi/herkese-acik/olay-ac

Elle olay açar (kart 0441, karar 0257; gizli bilgi, kişisel veri ve bekçinin görmediği her şey). Oturum ister (`oturumuIste`). Girdi `{ baslik, tur, onem, siteler, baslangic }`: tür ve önem `sahip-paneli/olaylar/kayit.ts`'tedir, siteler yer anahtarlarıdır ("<ortam>/<kod adı>" ya da "sunucu"), başlangıç sahip panelinin saat diliminde yerel zaman ("" boş). Sınır `genel`. Veri `{ kimlik }`. Boş, uzun ya da e-posta veya telefon taşıyan başlıkta `dogrulama` (`baslik`; `too_small`, `too_big`, `kisisel-veri`), okunamayan ya da gelecekteki zamanda `dogrulama` (`baslangic`; `zaman-gecersiz`, `gelecekte`).

### POST /kapi/herkese-acik/olay-degistir

Açık olayın önemini, sitelerini, başlangıç ve kanamanın durduğu anını ya da bir adımın işaretini değiştirir (kart 0441). Oturum ister. Girdi `{ kimlik, surum, onem?, siteler?, baslangic?, durma?, adim?: { kod, isaretli } }`; `surum` ekranın gördüğü sürümdür. Sınır `genel`. Veri `{ surum }` (yeni sürüm). Arada değişen olayda `cakisma` ([{ alan: "", kod: "olay-degisti" }]), kapanmış olayda `is-kurali` ([{ alan: "", kod: "olay-kapandi" }]), "kapat" adımında `is-kurali` ([{ alan: "", kod: "kapanis-notuyla" }]: kapanış notuyla işaretlenir), olmayan olayda `bulunamadi`, zamanda olay-ac'taki `dogrulama`.

### POST /kapi/herkese-acik/olay-kapat

Kapanış notunu yazar ve olayı kapatır (kart 0441). Oturum ister. Girdi `{ kimlik, surum, neOldu, neden, yapilanlar, etkisi, acilanKartlar }`. Sınır `genel`. Veri `{}`. Boş, uzun ya da e-posta veya telefon taşıyan alanda `dogrulama` (alanın adı; `too_small`, `too_big`, `kisisel-veri`), hiçbir şey yazılmaz. Kapanmış olay değişmez (veritabanının tetikleyicisi); `cakisma`, `is-kurali` ve `bulunamadi` olay-degistir'deki gibi.

### POST /kapi/herkese-acik/destek-girisi

Sitenin mağaza paneline destek girişi ister (kart 0461, karar 0261). Oturum ister (iki aşamalı girişten geçmiş). Girdi `{ yer, neden }`: `yer` `<ortam>/<kod adı>`, `neden` boş olmayan, en çok 300 harf düz metin. Sınır `siki`. İstek sitenin `POST /kapi/sahip/destek-girisi` ucuna bu siteye özel anahtarla, hesabın e-postasıyla gider. Veri `{ adres, bitis }`: tek kullanımlık giriş adresi (yalnız sitenin `/yonetim/giris/destek#` adresiyse döner), panel saklamaz. Hatalar: `dogrulama`, `bulunamadi` (site sunucuda yok), `is-kurali` (`site-kapali`, `destek-kapali`, `adres-yok`, `eposta-kullanimda`, `destek-ucu-yok`: sitenin çekirdeği ucu bilmiyor), `hizmet-kullanilamiyor`, `oturum-yok`, `istek-siniri`.

### POST /kapi/herkese-acik/olay-haberi

Mağaza sahibine olay haberini gönderir ve olayın kaydına yazar (kart 0442, karar 0253, 0258). Oturum ister. Girdi `{ olay, surum, yer, tur, konu, metin }`: `yer` olayın etkilediği yerlerden satıştaki bir gerçek site (satış durumu yoklamanın son cevabından) (`<ortam>/<kod adı>`), `tur` `acilis`, `guncelleme` ya da `kapanis`, konu en çok 120 harf ve tek satır, metin en çok 2000 harf. Sınır `genel`. Site açıksa haber sitenin `POST /kapi/sahip/olay-haberi` ucuna gider (panel ve e-posta; sitenin göndericisi yoksa e-postayı sahip paneli gönderir), kapalıysa e-posta sahip panelinden son okunan alıcılara gider ve panel satırı site açılınca yazılır. Veri `{ kimlik, panel: "yazildi" | "bekliyor" | "yok", eposta: "site" | "sahip-paneli", alici }`. Hatalar: `dogrulama` (`kisisel-veri`, `yer-tutucu`: köşeli parantezli şablon yeri kalmış, `olayin-sitesi-degil`), `bulunamadi` (olay ya da site), `cakisma` (`olay-degisti`), `is-kurali` (`demo-site`, `satista-degil`: satışta değil ya da satış durumu bilinmiyor, sitenin ucu da reddedebilir, `alici-bilinmiyor`, `eposta-gidemez`, `eposta-gidemedi`), `oturum-yok`.

### POST /kapi/herkese-acik/olay-haberi-alicilari

Haber penceresinin alıcı bilgisi (kart 0442, karar 0258). Oturum ister. Girdi `{ yer }`. Site açıksa alıcılar sitenin `GET /kapi/sahip/olay-haberi-alicilari` ucundan okunur ve saklanır, değilse son okunan liste. Veri `{ sayi, kaynak: "site" | "kayit" | "yok", an }`; adresler dönmez. Hatalar: `bulunamadi`, `is-kurali` (`demo-site`, `satista-degil`), `oturum-yok`.

### POST /kapi/herkese-acik/prova-sonucu

Prova sunucusunun bir provanın sonucunu yazması (kart 0411, karar 0248). Oturum ve çerez yoktur: istek `Authorization: Bearer <prova anahtarı>` taşır; anahtar sahip panelinin ana anahtarından türer (`provaAnahtari`, `sahip-paneli/prova/sonuc.ts`), yanlış ya da eksikse ve ana anahtar yoksa `oturum-yok`, hiçbir şey yazılmaz. Girdi `provaSonucuSemasi`: `{ site, yedek, sonuc, sebep, tablolar, satirlar, dosyalar, farklar, sureMs }` (site `<ortam>/<kod adı>`, farklar en çok 20 satır, tablo adlarıyla, içeriksiz). Sınır `genel`. Satır `prova_sonuclari`'na yazılır, 90 günden eskiler silinir; veri `{}`.
