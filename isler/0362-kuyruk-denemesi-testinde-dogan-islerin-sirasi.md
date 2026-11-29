# 0362 · Kuyruk denemesi testinde doğan işlerin sırası

## Amaç

Kart 0360'ın testi ("önündeki işlerin çalışırken koyduğu işler de beklenir") hatta iki kez art arda kırmızıya düştü (hat 46277265880, iki deneme: `expected NaN to be greater than or equal to 6`). Arka plan döngüsü testin başında çalışıyor; test "doğuran" işleri eklerken döngü onları alıp çalıştırıyor, doğan işlerin bir kısmı ölçümün ilk sayımından önce kuyruğa giriyor. Ölçüm onları öndeki iş sayıyor, satır `onde=6 … dogan 600` yerine `onde=511 4 sn` oluyor ve test satırı tanımıyor. Ölçümün kendisi doğru çalışıyor (doğanları öndeki iş sayıp bekledi), testin beklediği sıra yanlış.

## Olmazsa olmazlar

- Doğuran işler işlerini ancak ölçüm ilk sayımı yaptıktan sonra koyar; sıra saate bağlı olmaz.
- Testin iki beklentisi aynı kalır: satırda `onde=6` ve doğan sayısı, deneme işlerinin pencereye sığması.
- Düzeltme yavaş makineyi taklit eden gecikmeyle (eklemeler arasında 300 ms) yeşil kalır; kapı kaldırılınca aynı gecikmeyle kırmızıya düşer.

## Sınırlar

- Çekirdeğin kodu (ölçümün kendisi) değişmez: çekirdek sürümü ve yayındaki görüntü aynı kalır.
- Testin süre sınırları ve ölçümün ayarları gevşetilmez.
- Kart 0154 ve 0247'nin (tema değişikliği testinin süresi) işine karışılmaz.

## Bitti sayılır

- Test gecikmesiz ve 300 ms gecikmeyle art arda yeşil.
- Kapı kaldırılınca 300 ms gecikmeyle kırmızı.
- Kurallar tablosunda Yerel ortam denemesi satırına not yazıldı.
- Kontrol hattı yeşil.

## Notlar

- Sebep ölçüldü: ana daldaki testte doğuran işlerin eklemeleri arasına 300 ms konunca 3/3 `onde=508–520 4 sn` ile hattaki hatanın aynısı; gecikmesiz 5/5 `onde=6 … dogan 600`.
- Düzeltme: doğuran iş bir kapıyı bekler; kapı, ölçüme verilen veritabanında ikinci `select` (ikinci sayım) çağrılınca açılır. İlk denemede kapı ikinci `execute`'a (saat sorusu) bağlıydı, denetimin güvensiz sorgu kuralı (`execute` yalnız şablon alır) durdurdu; kuralın etrafından dolanmadan `select`'e taşındı.
- Ölçümler (yerel, çalışma kopyasında): dosya gecikmesiz 2/2 yeşil; 300 ms gecikmeyle 3/3 `onde=6 5 sn dogan 600` yeşil; kapı kaldırılınca 300 ms ile 2/2 `onde=503–507` kırmızı; kart 0360'ın eski kuralı (yoklama ilk sayımın sınırıyla) kapılı testte 3/3 kırmızı (`basarili=bekliyor`; önceden 4/5).
- Tür kontrolü ve denetim 0 ile çıktı.
- Bağımsız kontrol: bulgu yok (kapının sırası, Proxy, iş süresi, öteki testler, beklentiler). Notları: kapı `kuyrukDenemesi`'ndeki `select` sırasına bağlıdır, ilk sayımdan önce yeni bir `select` eklenirse sorun sessizce döner (yalnız disiplin); doğan sayısı artık hep 600'dür, beklenti sıkılaştırılabilir (bu kartta yapılmadı).

## Durum

çalışılıyor
