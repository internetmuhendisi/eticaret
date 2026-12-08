# 0054 · İki aşamalı giriş anahtarının kaybı fark edilsin

## Amaç

`IKI_ASAMA_ANAHTARI` kaybolursa (dosya silinir, site başka sunucuya geri yüklenir) sonraki yayın sessizce yeni anahtar üretir. Kurulu yöneticilerin gizlisi açılmaz, kod girişleri 500 döner, sağlık ucu yeşil kalır (kart 0028'in bağımsız kontrolü, kod okuyarak, karar 0044). Yedek kod özetleri de aynı anahtara bağlıdır. Anahtar veritabanı yedeğine girmez, gizli bilgilerin yedeği de yoktur.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Felaket provasından (kart 0446) önce: siteler başka sunucuya yedekten kurulunca yöneticiler giremez.

## Olmazsa olmazlar

- Önce ölçülür: anahtar değişince yayın, sağlık ucu ve giriş ne yapıyor.
- Veritabanında kurulu iki aşamalı giriş varken anahtar yeniden üretilmez, yayın durur ve sebebini söyler.
- `pnpm sunucu-denetle` eksik anahtarı yakalar.
- Anahtarın güvenli yedeği için yol kullanıcıya sorulur (ürün kararı değil, işletme kararı; önerisiyle).

## Sınırlar

- Anahtar yenileme aracı bu karta girmez.

## Bitti sayılır

- Anahtar silinince yayın duruyor, denetim kırmızı. Sunucuda ölçüldü.
- Bozuk ya da farklı anahtarla sağlık ve yayın sonucu kullanıcıdan önce görülüyor. Ölçüldü.

## Ölçümler

- Önce ölçüldü (ana daldaki kod, gerçek veritabanı): anahtar değişince sağlık ucu 200 ve `veritabani: "ayakta"` verir, iki aşamalı girişten söz etmez; yeni sağlık testlerinin dördü eski kodda kırmızı. Üretme betiği dosya yoksa (`durum=yok`) koşulsuz yeni anahtar üretir; yayın onu çağırır (`siteVeritabaniniHazirla`).
- Sağlık ucu `ikiAsamaAnahtari` alanını söyler: en yeni 50 kurulu girişten (silinmemiş yönetici) biri anahtarla açılıyorsa `ayakta`, hiçbiri açılmıyorsa ya da anahtar yoksa `kapali`, hata bir kez kaydedilir; cevap 200 kalır (ön kapı siteyi bakıma almaz). Yayının, sahip panelinin yayınının ve sunucu denetiminin ortak kuralı (`saglikHatasi`) `kapali`'yı hata sayar; alanı söylemeyen eski çekirdek durmaz. Sahip panelinin sağlığı bu ölçümü yapmaz (veritabanında site yöneticisi yok).
- Üretme betiği yeniden üretilmeyen değer (iki aşamalı giriş anahtarı) eksikken sitenin veritabanında kurulu giriş varsa durur ve anahtarı gizli kopyadan (karar 0259) geri koymayı söyler; sayımı sitenin kendi kullanıcısı yapar (karar 0206), sayılamazsa durur; veritabanı kutusu, sitenin veritabanı ya da tablo yoksa üretir. Gerçek bash ve sahte docker'la sekiz durum (`komutlar/testler/gizli-bilgi.test.ts`).
- Bozmalar: eski sağlık ucu 4 testte, denetimin çağrılmaması ve kurulu girişte durmama ayrı ayrı kırmızı. komutlar, sahip-paneli ve izleme testleri 1651/1651 yeşil.
- Anahtarın güvenli yedeği: karar 0259 (kullanıcı kararı, kart 0444).
- Kalan: sunucuda ölçüm (anahtar silinince yayının durması ve denetimin kırmızısı). Yeni sağlık ucu yalnız yeni çekirdekte vardır; felaket provasının geçici sunucusunda ölçülür (kart 0446).
- Felaket provasında (kart 0446, 2026-12-08) ölçülemedi: siteler felaketten önceki çekirdekleriyle (0.85.0, 0.96.0) kuruldu, sağlık ucu alanı söylemiyor. Ölçülen: gizli kopyadan gelen dört anahtarın SHA-256 özeti canlıdakiyle aynı. Kalan ölçüm, 0.101.0 ve sonrasını taşıyan ilk sitede (Örnek Mağaza'nın güncellemesi) yapılır: anahtar geçici olarak başka adla taşınır, sağlık ucu `kapali` ve yayın durur, anahtar geri konur.

## Durum

çalışılıyor
