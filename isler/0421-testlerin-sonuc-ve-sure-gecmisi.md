# 0421 · Testlerin sonuç ve süre geçmişi

## Amaç

Denetçi sebepsiz düşen testleri ve yavaşlayan testleri bulacak. Bunun için her testin hat hat sonucunu ve süresini görmesi gerekir.

Bugün hat bu bilgiyi saklamıyor:
- Vitest ve Playwright yalnız ekrana yazıyor (`reporter: "list"`).
- Hattın sonucunda yalnız düşen tarayıcı testlerinin izi kalıyor (kart 0207).
- Ara sıra düşen testler bugün yalnız biri fark edip kart açınca biliniyor. Örnekler: 0067, 0118, 0149, 0157, 0192, 0202, 0332, 0395, 0407.

Bölüm: Düzenli denetim (yirminci bölüm).

## Olmazsa olmazlar

- **Hat her çalışmada test başına şunları saklar:** dosya, ad, sonuç, süre, kaçıncı denemede geçtiği ve hattın kaydı. Birim, tarayıcı (iki aşama), sahip paneli ve hız ölçümü adımlarının hepsi dahildir.
- **Saklanan veride gizli bilgi ve kişisel veri yoktur.** Testlerin ürettiği rastgele şifreler de yazılmaz; bozuk örnekle denetlenir.
- **Ölçütler `planlar/duzenli-denetim.md`'den alınır.**
  - Sebepsiz düşen test: aynı kodda (aynı kayıt ya da test dosyasına dokunmayan kayıt) bir kez düşüp bir kez geçmiş test.
  - Yavaşlayan test: süresinin son haftalardaki ortancası belirgin artmış ya da sınırına yaklaşmış test. Sınır ve oran tarifte yazılır.
- **Hesap tek yerdedir.** Bir okuyucu son N hattın verisinden bu iki listeyi çıkarır. Testi bilinen bir açık kartla eşleştirebiliyorsa kartın numarasını da yazar.
- **Kuralları elle kurulmuş örneklerle testtedir:** aynı kodda düşüp geçen, kod değiştiği için düşen, süresi artan ve sınıra yaklaşan test.
- **Okuyucu ücretsizdir.** Hattı yeniden çalıştırmaz, saklanan veriyi okur.

## Sınırlar

- Ara sıra düşen testler bu kartta düzeltilmez. Listede ve ilk raporda görünürler.
- Hattın adımları ve süre sınırları değişmez. Yalnız kayıt eklenir; hattın süresine eklediği zaman ölçülür.

## Bitti sayılır

- Hattın bir çalışmasının sonucunda bütün adımların test başına kaydı var. Kayıtta gizli bilgi yok (bozuk örnekle denetlendi).
- Okuyucu son hatlardan iki listeyi çıkarıyor. Bilinen ara sıra düşen kartlardan geçmişte görünenler doğru eşleşiyor.
- Kurallar bozuk örnekleriyle testte, bozmalar kırmızıya düştü.
- Hattın süresine eklenen zaman ölçüldü.
- Kontrol tablosu güncellendi.

## Durum

yapılacak
