# 0417 · 0084'ten sonraki kanal değerlerinin eski kodda okunması

## Amaç

Kart 0415 yalnız 0084'ün koşulunu ölçtü. Bağımsız kontrol, 0084'ten sonraki değişikliklerin de eski koda bilmediği değerler getirdiğini gördü:

- 0086 sipariş geçmişine kanala özgü nedenler ekliyor: `kanalda-kargoya-verildi`, `kanalda-teslim-edildi`, `stok-tamamlandi`. İadeye de `kanalda-iade` nedenini ekliyor.
- 0080 ve 0082 panel bildirim türleri ekliyor: `hatali-is`, `trendyol-ret`.

Geri dönüşün hedefi 0084'ü içeren ama 0086'yı içermeyen bir yayınsa koşul sorulmaz. Eski kod bu değerleri görür. Ne yaptığı ölçülmedi.

Bulunduğu yer: kart 0415'in bağımsız kontrolü (2026-12-04). Böyle bir ara sürümün herhangi bir sitede yayınlanıp yayınlanmadığı da bilinmiyor.

## Olmazsa olmazlar

- Önce ölçülür. 0084 ile 0086 arasındaki ve 0080 ile 0082'den önceki sürümlerden hangilerinin bir sitede yayınlandığı yayın kayıtlarından okunur.
- Okunan her sürüm için, yeni değerleri taşıyan veritabanında o kodun sipariş ayrıntısı, geçmişi, iadeleri ve bildirim zili açılıp açılmadığı ölçülür. Ölçüm kart 0415'in yolunu izler.
- Sonuca göre iki yoldan biri seçilir:
  - koşul kaydına (`komutlar/geri-donus-kosullari.mts`) ölçülmüş bir kayıt eklenir, testiyle;
  - ya da eski kodun bu değerlerle doğru çalıştığı gösterilir.

## Sınırlar

- Uygulanmış dosyaların metni değişmez.
- 0084'ün koşulu kart 0415'tedir.

## Bitti sayılır

- Ölçümün sonucu kartta.
- Her güvensiz durum geri dönüşte duruyor (test) ya da güvenli olduğu ölçülmüş.

## Durum

yapılacak
