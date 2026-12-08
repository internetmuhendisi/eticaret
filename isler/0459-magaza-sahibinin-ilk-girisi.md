# 0459 · Mağaza sahibinin ilk girişi ve karşılama

## Amaç

Mağaza sahibi panele ilk kez davet bağlantısıyla girer: şifresini ve iki aşamalı girişini kurar. Bugün davetin süresi dolduysa yenilemek sunucu aracıyla mümkün (karar 0212), ama teslim tarifinde yazılı değil. İlk girişte de panel mağaza sahibini hiçbir açıklamayla karşılamıyor. Pano açılış adımlarını gösterir (kart 0186), ama mağaza sahibine panelin ne olduğunu, kimin neyi yaptığını söylemez.

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: karşılamanın içeriği ve kararları oradan gelir.

## Olmazsa olmazlar

- **Davetin yenilenmesi.** Komut var (`pnpm sunucu-sahip-daveti`, karar 0212): süresi dolmuş ya da hiç kullanılmamış davet yenilenir, eski bağlantı geçmez, kayda girer; davetin göndereni destek hesabıdır (karar 0261), ölçülür. Hesap zaten açıksa davet yenilenmez ve bunu söyler (`hesap-var`). Teslim tarifine adım olarak yazılır.
- **İlk giriş.** Davet kabulü, şifre ve iki aşamalı giriş (doğrulama uygulaması ve yedek kodlar) baştan sona.
- **Karşılama (karar 0261).** Tek kart, 3–4 madde: panelin ne işe yaradığı, ilk yapılacaklar, yayını ve güncellemeleri bizim yaptığımız, destek erişimi (kart 0461). Hesap başına bir kez kendiliğinden görünür, kapatılabilir, Yardım'dan yeniden açılır.
- **Ölçüm.** Geçici bir deneme sitesinde (satıştaki gerçek türde) mağaza sahibi gibi baştan sona gerçek tarayıcıyla: davet e-postasındaki bağlantı, kabul, kurulum, ilk giriş, karşılama, ikinci girişte karşılamanın olmaması. Telefon ve bilgisayarda, iki renkte tarama, klavyeyle.
- Gerçek veritabanıyla testler: davet yenileme kuralları, karşılamanın hesap başına bir kez görünmesi.
- Uç belgesi, kontrol tablosu ve yardım içeriği güncellenir.

## Sınırlar

- Toprak Atölye'ye dokunulmaz: mağaza sahibi 2026-12-01'de girdi, iki aşamalı girişi kurulu (yalnız okunarak ölçüldü, 2026-12-08). Karşılama ona güncellemeyle gider (kart 0465).
- Giriş sayfalarının görünüşü kart 0306'da, yanlış kod uyarısı kart 0055'te.
- Davetin kendisi (karar 0179) değişmez.

## Bitti sayılır

- [ ] Davet yenileme komutu ve teslim tarifindeki adımı var; testleri yeşil, başlıca kuralları bozularak kırmızı.
- [ ] Karşılama taslağa göre var; testleri yeşil.
- [ ] Geçici deneme sitesinde mağaza sahibinin ilk girişi baştan sona ölçüldü, site kaldırıldı ve kayıtlarının kalmadığı ölçüldü.
- [ ] Kontrol tablosu ve yardım içeriği güncellendi.

## Ölçümler

- Kullanıcı kararları (2026-12-08, karar 0262): karşılamayı yeniden açmanın yeri üstteki Yardım menüsü (tek öğesi "Karşılamayı yeniden aç"); karşılama ilk gösterildiğinde "görüldü" sayılır; "güncellemeleri biz yaparız" maddesi yeniliklerin panelde bildirimle söylendiğini yazar (Yenilikler sayfası kart 0462).
- Davet yenileme: komut (`pnpm sunucu-sahip-daveti`) ve teslim tarifindeki adımı (`planlar/komutlar.md`, teslim 4. adım; `planlar/teslim-sonrasi.md` 1. bölüm) zaten vardı (karar 0212). Göndereni destek hesabı olan davet kart 0461'in testinde (`sunucuda-yonetici.test.ts`); bekleyen davetin yenilenmesi, ekipteki e-postanın (`ekipte`) yenilenmemesi kart 0350'nin testlerinde. Bu kart süresi dolmuş davetin yenilenmesini ekledi (`davet.test.ts`).
- Sunucudaki ölçüm (kullanıcı kararları, 2026-12-08): geçici gerçek mağazanın kod adı `ilk-giris-denemesi`; kullanıcı ona ayrı Resend anahtarı açar (`.env`'de `EPOSTA_ANAHTARI_ILK_GIRIS_DENEMESI`), Toprak Atölye'nin anahtarına dokunulmaz. Davet bağlantısı tarayıcıya sunucu aracının davet dosyasından verilir (`~/.altyapi/davet/`); e-postanın kuyruğa girip gönderildiği sitenin kaydından ölçülür. Ölçüm 2026-12-09 gündüz, Toprak Atölye'nin gece güncellemesinden sonra; önce 0.103.0'ın hattı yeşil geçer.

## Durum

yapılacak
