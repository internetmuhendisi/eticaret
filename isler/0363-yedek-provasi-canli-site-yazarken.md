# 0363 · Yedek provası canlı site yazarken fark buluyor

## Amaç

Yedek provası (`pnpm yedek-prova`) yedeği geçici kutuya açar ve o anki canlıyla karşılaştırır. Yedek alındıktan sonra canlıya yazan her şey (arka plan sürecinin zamanlı işleri, siparişler) fark sayılır; yedek doğru olduğu hâlde prova kırmızı biter.

2026-11-29, kart 0350'nin sunucu denemesinde ölçüldü: deneme-kurulum'un yedeği `20261129T170958Z-elle` 17:09:58'de alındı, o anda `arka_plan_isleri` 99 satırdı; 17:10:08'de zamanlı `excel-taramasi` eklendi, prova canlıyı ~14 sn sonra özetlediği için "100 satır, yedekte 99" dedi. Zamanlı işler yaklaşık 5 dakikada bir geldiği için boş bir sitede bile her provada kabaca %5 ihtimal var; siparişi olan mağazada daha sık.
Bölüm: Tek yerden yönetim (2026-12-02'de bu bölüme alındı). Bekçiler provayı düzenli çalıştıracak (kart 0400); yedek doğruyken kırmızı biten prova her sitede yanlış uyarı verirdi. 0400'den önce yapılır.

## Olmazsa olmazlar

- Prova yedeği, yedeğin alındığı andaki canlıyla karşılaştırır (örneğin yedekle aynı anlık görüntüden alınan özet, yedeğin yanında saklanır); sonradan yazılan satır fark sayılmaz, eksik ya da bozuk yedek yine kırmızıdır.
- Ölçümle doğrulanır: yedekten hemen sonra canlıya satır yazılınca eski prova kırmızı, yenisi yeşil; yedekten bir satır eksiltilince yenisi kırmızı.
- `pnpm yedek-denemesi`, `pnpm yeni-site-kur`'un prova adımı ve gece yedeği yeni kuralla çalışır.

## Sınırlar

- Yedeğin kendisi değişmez (doğru olduğu ölçüldü).
- Geri yükleme akışına dokunulmaz.

## Bitti sayılır

- Kural testte, bozularak kırmızı.
- Sunucuda canlı yazan bir sitede prova yeşil.

## Durum

yapılacak
