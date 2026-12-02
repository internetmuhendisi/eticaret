# 0396 · Galeri ve seçenek yazmalarının bir kısmı ürün kancasını çağırmıyor

## Amaç

Kart 0393'ün bağımsız kontrolü buldu (2026-12-02, kodu okuyarak; çalıştırılarak gösterilmedi). Ürün kancası (`urunDegisti`, kart 0387, karar 0232) galeri ve varyant işlemlerinde yalnız `urunuDenetle`'den çağrılıyor (`cekirdek/moduller/urun/galeri.ts`, `varyant.ts`): galeriye görsel ve video ekleme, galeriyi sıralama, seçenek ekleme, birleşim ekleme ve `varyantlariKaydet`. Şu yazmalar kancayı hiç çağırmıyor: galeri öğesini değiştirme ve silme (`ogeyiBul` kullanır), seçenek değiştirme ve silme, değer ekleme, değiştirme ve silme, birleşim değiştirme ve silme (`secenegiBul`, `degeriBul`, `birlesimiBul`).

Panelde yalnız galeriden görsel silinip ya da alternatif metni değiştirilip kaydedilirse (`panel-galeri.ts` bu iki işlemi çağırır, `urunDegistir` değişiklik yoksa erken döner) ne iz ne iş yazılır; Trendyol'daki ürün değişikliği yalnız zamanlı taramayla, içerik özetinden bulunur. Belgeler tersini söylüyor: `.claude/rules/eklentiler.md` ("galeri ve seçenek yazmalarında `urunDegisti` çağırır") ve iki dosyadaki yorum ("Galeri ve seçenek yazmalarının hepsi buradan geçer").

Bölüm: Dış dünyaya bağlanmak (kart 0387'nin kapsam eksiği).

## Olmazsa olmazlar

- Önce ölçülür: hangi galeri ve varyant yazmasında iz ve iş yazılmadığı gerçek veritabanıyla (bugünkü hâliyle kırmızı test).
- Ürünün galerisini ya da seçeneklerini değiştiren her yazma kancayı ürün kilidi tutulurken, değişikliği yapan işlemin içinde çağırır (kart 0393: kanca yalnız ürün kilidi altında çağrılır).
- Belgeler ve yorumlar gerçek davranışa göre düzelir.

## Sınırlar

- Kancanın kendisi ve eşitleme işi değişmez.
- Fiyat ve stok bu kancaya girmez.

## Bitti sayılır

- Her galeri ve varyant yazması için iz ve iş testte; kanca çağrısı kaldırılınca kırmızı (bozularak denendi).
- Kart 0393'ün sırayı kuran testi yeşil.
- Kontrol tablosu ve eklentiler kuralı güncel.

## Durum

yapılacak
