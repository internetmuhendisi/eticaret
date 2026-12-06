# 0432 · Tema değişikliği ve kayıt arama testleri birlikte süre aşımına düşüyor

## Amaç

İlk haftalık denetimin raporu (hafta 49, kart 0426) iki birim testinin hatta ara sıra düştüğünü buldu:

- `cekirdek/moduller/tema/testler/tema-degisikligi.test.ts` › aynı anda › "tema değişikliği ile bölüm ekleme birbirini ezmez" (hatlar 46671212006, 46748571920, 46874847408);
- `cekirdek/moduller/urun/testler/kayit-arama.test.ts` › "iki site birbirinin kayıtlarını bulmaz" (hatlar 46748571920, 46874847408).

Üçünde de "Test timed out in 5000ms"; iki hatta ikisi birlikte düştü, sonraki hatlar kod değişmeden geçti. Ortak bir nedenden şüpheleniliyor (ikisi de ek veritabanı ya da kilit bekliyor olabilir); ölçülmedi.

## Olmazsa olmazlar

- Neden ölçülür: süre nerede geçiyor (veritabanı açma, kilit, yük). İkisinin aynı nedenden düştüğü ya da düşmediği yazılır.
- Düzeltme nedene göre yapılır; süre sınırını büyütmek ancak ölçüm haklı çıkarırsa ve gerekçesiyle.
- Aynı kalıbı taşıyan başka test varsa aranır.

## Sınırlar

- Testlerin denetlediği kurallar değişmez.

## Bitti sayılır

- Neden ölçümle yazıldı; düşüş yerelde hattın koşulunda (iki işlemci, yük) üretildi ya da üretilemediği yazıldı.
- Düzeltmeden sonra iki test hattın koşulunda art arda en az on kez geçti.

## Durum

yapılacak
