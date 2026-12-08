---
paths:
  - "**/metinler/**"
  - "**/*bicim*"
  - "cekirdek/moduller/eposta/**"
  - "**/*.tsx"
---

# Metin, çeviri ve biçimler

- Ekranda görünen metni koda yazma. Bütün metinleri metin dosyasında anahtarla tut, kod yalnız anahtarı kullansın.
- Metin dosyalarını modüle göre ayır. Anahtarlar "modül.bölüm.anahtar" biçiminde olsun.
- Altyapı bugün tek dilde çalışsa da metinleri sonradan çevrilebilecek biçimde tut. Sitenin dili site ayarıdır, çekirdekte Türkçe sabit varsayılmaz.
- Metinler `cekirdek/metinler/` altındaki dil dosyalarındadır (`tr.json`) ve yalnız `metinOkuyucu` ile okunur (`metin.ts`). Olmayan anahtar tür kontrolünde hata verir (karar 0019).
- Vitrinin tarayıcı koduna yalnız vitrin metinleri gider (karar 0152): tarayıcıdaki ekran `useMetin` ile yalnız `vitrinMetinBolumleri`'nin (`ortak`, `vitrin`, `eklenti`) anahtarlarını okur; panel, eklentilerin panel ekranları (`cekirdek/eklentiler/<kod>/panel/`, karar 0158) ve katalog ekranları `usePanelMetni` ile bütün dosyayı. `vitrin-metinleri.json` elle yazılmaz: `tr.json` değişince `pnpm vitrin-metinleri` çalıştırılır. Tarayıcıdaki metin doldurma `doldur` ile (`cekirdek/metinler/doldur.ts`); tarayıcı kodu e-posta şablonunu ve `metin.ts`'i içe aktarmaz. Kuralı `cekirdek/metinler/testler/vitrin-metinleri.test.ts` denetler (içe aktarma zinciri). `usePanelMetni` sözlüğü düzenden alır (kart 0413): mağaza panelinin ve kataloğun düzeni bütün dosyayı (`TamPanelSozlugu`), sahip panelinin kök düzeni yalnız sahip panelinin tarayıcı kodunda yazılı anahtarları (`SahipPanelSozlugu`, `sahip-metinleri.json`; aynı komut üretir, `sahip-metinleri.test.ts` denetler). Panelin tarayıcı kodu yeni bir anahtarı değişkenden kurarsa üretici onu görmez, sahip panelinin tarayıcı testinde "Metin bulunamadı" hatası verir.
- Sayı, tarih, saat, para ve dosya boyutunu tek ortak biçimleyiciyle göster (`cekirdek/metinler/bicimleyici.ts`). Elle biçimlendirme.
- Para tutarı her yerde para biriminin en küçük biriminde (kuruş) tam sayıdır (karar 0019).
- Para birimi ve biçimi (simgenin yeri, binlik ve ondalık ayırıcı, ondalık sayısı) ile ölçü birimleri site ayarından gelir. Türkiye'de 1.234,56 ₺.
- Tarih ve saati mağazanın saat dilimine göre göster. Saat dilimini tek yerden al.
- Sunucu hata ve durum bildirirken düz cümle değil bir kod döndürsün. Metni ekran çözer.
- Ürünün kavramlarının tek adı olsun. Bu adları terim sözlüğü dosyasında tut, sözlükte olmayan başka bir adı kullanma.
- Ekrandaki her iddiayı ürünün gerçek davranışıyla doğrula. Değişecek sayıları metne yazma.
- Hata mesajında ne olduğunu ve kullanıcının ne yapması gerektiğini söyle.
- Boş liste kullanıcıya bir sonraki adımı ve o adımın düğmesini göstersin.
