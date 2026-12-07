# 0448 · Denetimin okuyarak bulduğu iki uyumsuzluk (hafta 50)

## Amaç

İkinci haftalık denetimin raporu (hafta 50, 2026-12-07, kart 0426) `.claude/rules/bilesenler.md`'yi okuyarak iki uyumsuzluk buldu. İkisi de doğrulandı. Aynı okumanın öteki iki bulgusu kart 0434'ün ilk iki maddesidir.

## Olmazsa olmazlar

- **Sahip panelinde elle yazılmış başlık:** `sahip-paneli/hesabim-ekrani.tsx`'te iki kartın başlığı ham `<h2>`, vitrinin biçimiyle (`font-baslik`); kural "başlıkları başlık bileşenleriyle yaz" diyor, kütüphanede `KartBasligi` var. İki başlık `KartBasligi` ile yazılır, panelin biçimini alır.
- **Bayat belge cümlesi:** `bilesenler.md` ve `cekirdek/testler/uctan-uca/katalog.test.ts`'in başı "klavye denemeleri ana sayfada `bilesenler.test.ts`'tedir" diyor. Seçenek grubu, açılır panel, biçimli metin alanı, dosya yükleme ve sıralanabilir listenin klavye testleri parçaların kendi sayfasında, `katalog.test.ts`'te. Belge ve dosyanın açıklaması ikisini birlikte söyler; sıralanabilir listenin yorumu kendi testinin üstüne taşınır.

## Sınırlar

- Ham başlığı yakalayan bir denetim kurulması bu kartta değildir; gerekiyorsa ayrı kart olur.

## Bitti sayılır

- İki başlık `KartBasligi` ile, sahip panelinin tarayıcı testi ve taraması geçiyor.
- Belge ve dosyanın açıklaması klavye testlerinin iki yerini doğru söylüyor.
- Bir sonraki haftalık denetimde iki bulgu yok.

## Durum

yapılacak
