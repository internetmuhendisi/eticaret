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

## Ölçümler

2026-12-05:
- **Kayıt.** Hat 47412721589 (ea271fe6) yeşil. Sonucundaki kayıtta beş adımın hepsi var: birim 5994, tarayıcı 417, geliştirme 6, sahip paneli 14, hız 18 test. Hepsi ilk denemede geçti.
- **Gizli bilgi.** Kayıtta e-posta, telefon, IBAN, anahtar ya da rastgele şifreye benzeyen değer yok. Bulunan üç e-postalı ad testlerin kendi örnekleri (`ornek.test`). Bozuk örnek birim testindedir.
- **Süre.**
  - Kayıt ve saklama adımları birlikte 2 saniyenin altında.
  - Raporcunun payı yerelde 543 testte açık ve kapalı üçer kez ölçüldü. Süreler iki durumda da 5,3–7,6 sn arasında karışık çıktı, fark ölçülemedi.
  - Hattın kendisi 88 dakika sürdü (öncekiler 61–80 dk). Testsiz adımlar da yaklaşık %40 yavaştı (biçim 1,3 dk, Docker 2,0 dk). Kayıtsız 47374856916 da aynı ölçüdeydi, yani fark makineden geliyor.
- **Okuyucunun ilk çalışması (300 hat)** beş sorun gösterdi:
  - site-adi-yok yanlış "sebepsiz" çıktı;
  - bilinen kartlardan (0067, 0149, 0157, 0332, 0395) hiçbiri bulunmadı;
  - yan pencere testi yanlış karta (0192) eşlendi;
  - ürün sayfasının hız ölçümü kartsız kaldı;
  - 300 hat sınırı pencereyi kısalttı.
- **Düzeltmeler** (karar 0250): düzeltilmeden geçen test, tarama testleri, adla sınanan kart eşleşmesi, sınırsız pencere. 0249'a testin adı yazıldı.
- **İkinci çalışma.** Bütün geçmiş okundu (409 deneme, 4 Kasım–4 Aralık). 39 sebepsiz düşen test çıktı; beş bilinen kart, 0203 (bitti), 0249 ve 0231 eşleşti. 0118, 0202 ve 0407'nin düşüşü hat geçmişinde görünmüyor.
- **Bilinen sınır.** Kodu düzelten ama ne hattı ne testi anan kayıt yanlış alarm verir. Örneği 45138354024: hız ölçümü kod sınırı yüzünden düştü, kart 0295 düzeltti.

## Durum

yapılacak
