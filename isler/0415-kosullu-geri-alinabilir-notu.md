# 0415 · Koşullu "geri alınabilir" notu (0084)

## Amaç

`0084_dis-kanal-siparisi` notu "geri alınabilir. Dış satış kanalının siparişi yoksa." diyor. Değişiklik `siparisler.eposta` ve `oturum_kimligi` alanlarının zorunluluğunu kaldırır. Trendyol siparişi (e-postasız, oturumsuz) olan bir sitede 0.86.0'dan eskiye `pnpm geri-don` ile dönülebilir, çünkü geri dönüş yalnız "geri alınabilir" sözcüğünü okur, koşulu görmez. Eski kod bu siparişleri nasıl okur, ölçülmedi. Eski kodun panelden girdiği siparişler de `kaynak` alanında varsayılan "vitrin"i alır.

Bulunduğu yer: kart 0046'nın bağımsız kontrolü (2026-12-04). Bugün Trendyol siparişi alabilen site Örnek Mağaza'dır (0.86.0 ve sonrası).

## Olmazsa olmazlar

- Önce ölçülür: Trendyol siparişi olan veritabanında 0.85.0'ın kodu sipariş listesini, ayrıntısını ve panoyu açabiliyor mu.
- Sonuca göre geri dönüş bu durumda durur (ör. yayın kaydının notu "yedekten" sayılır) ya da notun geri alınabilir olduğu ölçümle gösterilir. Uygulanmış dosyanın metni değişmez.

## Sınırlar

- Öteki değişikliklerin notları bu kartta yeniden yazılmaz.

## Bitti sayılır

- Ölçümün sonucu kartta.
- Trendyol siparişi olan sitede eski koda dönüş ya güvenli (ölçüldü) ya da `pnpm geri-don` onu durduruyor (test).

## Durum

yapılacak
