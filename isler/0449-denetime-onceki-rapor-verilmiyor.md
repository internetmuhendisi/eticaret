# 0449 · Haftalık denetime önceki rapor verilmiyor

## Amaç

Haftalık denetim bulguları geçen haftaya göre "yeni", "süren" ve "düzelen" diye ayırır (karar 0249). Bunun için önceki raporu `--onceki <rapor.json>` ile almalı. İş akışı (`.github/workflows/haftalik-denetim.yml`) bu seçeneği hiç vermiyor. Hafta 50'nin raporunda (2026-12-07, kart 0426) 115 bulgunun hepsi "yeni", "süren" ve "düzelen" sıfır; bulguların çoğu hafta 49'da da vardı. Bu yüzden kart 0434'ün "bir sonraki denetimde düzelen görünür" maddesi ölçülemez.

## Olmazsa olmazlar

- Denetim önceki haftanın raporunu bir yerden okur. Rapor sahip panelindedir; iş akışı onu okuyamıyorsa yolu ölçülerek seçilir. Seçenekler: sahip panelinin indirme ucu denetimin anahtarıyla, ya da raporun kendisinin önbellekte saklanması.
- Önceki raporu okuyamayan çalışma bunu raporda ve günlükte söyler, "hepsi yeni" demez.
- İş akışının sınırları (yalnız okuma yetkisi, gizli bilginin yalnız kendi adımında olması) korunur; testleri `komutlar/testler/haftalik-denetim.test.ts`'te.

## Sınırlar

- Karşılaştırmanın kuralı (yeni, süren, düzelen) değişmez, var olan testlidir.

## Bitti sayılır

- Elle başlatılan bir çalışmada önceki raporla süren ve düzelen bulgular görünüyor.
- Önceki rapor yokken çalışma bunu söylüyor.

## Durum

yapılacak
