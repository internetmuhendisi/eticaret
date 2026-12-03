# 0409 · Sahip panelinin hız ölçümünün giriş isteği sınıra takılabiliyor

## Amaç

Sahip panelinin hız ölçümü (`sahip-paneli/testler/hiz/hiz.test.ts`) kısa şifreyle gönderir ve "E-posta ya da şifre yanlış" uyarısını bekler. Yorumu "sunucuya istek gitmez" der, ama istek sunucuya gidiyor: kart 0408'in ilk tarayıcı testi aynı bilgisayardan birkaç giriş daha isteyince giriş ucunun sıkı sınırı (dakikada 5) doldu, ölçüm "Çok fazla deneme yapıldı" görüp düştü (ölçüldü). Kart 0408 kendi testini ayrı istemci adresine aldı; ölçümün kendisi sınıra yakın durmaya devam ediyor (önceki testler 2, ölçüm 3 giriş isteği).

## Olmazsa olmazlar

- Ölçümün etkileşimi öteki testlerin giriş isteklerinden bağımsız olsun (kendi istemci adresi ya da sunucuya gitmeyen bir etkileşim); yorum gerçek davranışı yazsın.
- Düzeltme geri alınınca, önceki testler sınırı doldurduğunda ölçüm kırmızıya düşsün.

## Sınırlar

- Giriş ucunun sınırı değişmez.

## Bitti sayılır

- Sahip takımı, önce giriş ucuna beş istek gönderen geçici bir testle birlikte çalışınca hız ölçümü yeşil.

## Durum

yapılacak
