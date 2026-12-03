# 0046 · Veritabanı geri dönüş notlarında uygulanan kaydı

## Amaç

Geri dönüş notları "silinerek geri alınır" diyor (`0001`, `0002`, `0003`) ama uygulanan değişiklik kaydının (`uygulanan_degisiklikler`) ne olacağını söylemiyor. Yalnız tablolar silinirse kayıt yerinde kalabilir; sonraki yayında değişiklik uygulanmaz ve o tabloları kullanan uçlar hata verir. Bu kod okunarak çıkarıldı, ölçülmedi (kart 0026'nın bağımsız kontrolü).
Bölüm: Tek yerden yönetim (2026-12-02'de bu bölüme alındı). Güncelleme komutu bozulan siteyi kendiliğinden eski sürüme döndürecek (kart 0403); geri dönüşün veritabanı tarafı doğru olmalı. 0403'ten önce yapılır.

## Olmazsa olmazlar

- Önce ölçülür: tablo elle silinince sonraki güncellemede ne oluyor.
- Geri dönüşün nasıl yapılacağı tek yerde yazılır (`.claude/rules/veritabani.md`), notlar oraya dayanır. Uygulanmış değişiklik dosyaları değiştirilmez.

## Sınırlar

- `pnpm geri-don` komutunun davranışı bu işte değişmez, ölçüm bir hata gösterirse ayrı kart yazılır.

## Bitti sayılır

- Ölçümün sonucu karta ya da karar kaydına yazıldı.
- Geri dönüş yolu belgede yazıyor.

## Sonuç

- Ölçüm (2026-12-04, yerel veritabanında geçici site, bütün değişiklikler uygulanmış, 87 kayıt):
  - Yalnız `yonetici_oturumlari` silindi: sonraki güncelleme hata vermeden geçti, kayıt 87 kaldı, tablo açılmadı, tabloyu okuyan sorgu düştü. Kartın kaygısı doğru: bozulma sessizdir.
  - Tabloyla birlikte ikinci kayıt silindi: güncelleme sıra hatasıyla durdu (`kayitHatalari`), hiçbir değişiklik uygulanmadı.
  - Yalnız son kayıt (`0085`) silindi: güncelleme onu yeniden çalıştırdı, var olan tabloda durdu, hiçbir şey uygulanmadı.
- Asıl geri dönüş tabloları silmez: `pnpm geri-don` veritabanına dokunmaz, "geri alınabilir" eski kodun yeni veritabanıyla çalışması demektir (karar 0035). Bu, eski notların "silinerek geri alınır" cümlesiyle çelişiyordu; yol tek yerde yazıldı: `.claude/rules/veritabani.md`, "Geri dönüş". Uygulanmış dosyalar değişmedi, `pnpm geri-don` değişmedi.
- Bağımsız kontrolün bulgularıyla belge düzeldi: yedekten geri yükleme eski koda dönmez (veriyi yedekten getirip etkin yayının koduyla ileri taşır), sahip panelinin geri dönüşü yoktur, elle geri almayı tarif eden eski notlar yedi değil yirmiye yakındır. İki ayrı sorun kart oldu: "yedekten" notlu değişiklikten sonra eski koda dönüş yolu yok (kart 0414), `0084`'ün notu koşullu "geri alınabilir" (kart 0415).

## Durum

yapılacak
