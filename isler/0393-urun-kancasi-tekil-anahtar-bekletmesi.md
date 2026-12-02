# 0393 · Ürün kancasının işi tekil anahtarla işlemin içinde konuyor

## Amaç

Kart 0388'in bağımsız kontrolü buldu (2026-12-01). Stok ve fiyat kancası eşitleme işini 10 saniyelik pencere anahtarıyla, değişikliği yapan işlemin içinde kuyruğa koyuyordu. Aynı pencerede gelen ikinci işlem, birincinin işlemi bitene kadar `INSERT … ON CONFLICT DO NOTHING`'te bekliyordu. Panel kaydı ile sipariş birbirinin stok satırını isteyince kilitlenme oluşuyordu (testle gösterildi, 0388'de düzeldi: karar 0233).

Ürün kancası (kart 0387, `cekirdek/eklentiler/trendyol-baglantisi/kanca.ts` → `ilanlar.ts`, `esitlemeyiIste(islem, "degisiklik")`) aynı kalıbı kullanıyor: pencere anahtarıyla, ürün servisinin işleminin içinde. Ürün yazımları ürün kilidini aldığı için birbirini zaten sırayla bekliyor olabilir; kilitlenmenin ya da gereksiz beklemenin olup olmadığı ölçülmedi.

Bölüm: Dış dünyaya bağlanmak.

## Olmazsa olmazlar

- Önce ölçülür: ürün kancasının tekil anahtarı iki işlemi, ürün kilidinin ötesinde bekletiyor mu; ürün yazan bir işlem başka bir satırı (stok, fiyat) tutarken bu anahtarı bekleyebiliyor mu (sıra kurularak).
- Bekletiyorsa 0388'in yolu uygulanır: iz yalnız eklenir, iş yakında başlayacak iş yoksa konur, iş bitince kalan iz için yenisini koyar.

## Sınırlar

- Ürün eşitlemesinin başka davranışı değişmez.

## Bitti sayılır

- Ölçüm kartta yazılı; bekletme varsa sırayı kuran test eski hâlde kırmızı, düzeltmeyle yeşil.

## Sonuç

Bekletme yok; kod değişmedi, ölçüm ve koruyan test eklendi.

- Ürün kancası (`trendyolUrunDegisti`) yalnız ürün servisinin `yaz`'ından (`servis.ts`: ekleme, değiştirme, silme) ve galeri ile seçenek işlemlerinin `urunuDenetle`'sinden çağrılır; ikisi de önce ortak ürün kilidini alır (`urunKilidiAl`, `pg_advisory_xact_lock(hashtext('urun'))`, bütün ürünler için tek kilit) ve işlem bitene kadar tutar. `esitlemeyiIste(…, "degisiklik")` başka yerden çağrılmaz. Bu yüzden pencere anahtarını koymuş açık bir işlem varken başka bir ürün yazımı kancaya varmadan ürün kilidinde bekler: anahtar ürün kilidinin ötesinde bir bekleme eklemez, bekleyen işlem başka satır tutarak anahtara gelemez.
- Eşitleme işi iz satırlarını işlemsiz, tek tek siler (`esitleme.ts`, `degisiklikleriIsle`); satırı Trendyol'u beklerken tutmaz, kancanın iz yazımı onu beklemez.
- Sırayı kuran test (`cekirdek/eklentiler/trendyol-baglantisi/testler/urunler.test.ts`, "ürün kancasının kilidi"): zaman sabitlenir (iki yazım aynı 30 saniyelik pencerede); birinci işlem p'yi değiştirip (kanca iz ve iş yazar) açık durur; q'yu değiştiren ikinci işlemin beklediği tek kilit `advisory`'dir (yönetici bağlantısıyla `pg_locks`); ikisi bitince iki iz ve tek eşitleme işi vardır. Ürün servisinden ürün kilidi kaldırılınca ikinci işlem kancanın anahtarında (`transactionid`) bekler: üç denemenin üçünde kırmızı.
- Bağımsız kontrol iddiayı kodla doğruladı (kancaya kilitsiz varan yol yok; `isEkle` `ON CONFLICT DO NOTHING` ile, tekil indeks bütün tabloda; eşitlemenin iz silmesi işlemsiz). Bulgularıyla testteki anlamsız stok adımı ve süre sınırı çıkarıldı, zaman sabitlendi (eskiden iki yazım farklı pencereye düşerse bozma yeşil kalabilirdi). Testin kapsamı yalnız `urunDegistir`'dir; galeri ve seçenek yolları aynı `yaz`'dan geçer, ayrıca denenmez. Kapsam dışı bulgusu (bazı galeri ve seçenek yazmaları kancayı hiç çağırmıyor) kart 0396'da.
- Kancanın yanına not yazıldı (`kanca.ts`): kancayı ürün kilidi olmadan çağıracak yeni bir yol 0388'in yolunu almalıdır. Bunun otomatik kontrolü yalnız bu testtir (yalnız ürün servisinin yolları denenir).

## Durum

yapılacak
