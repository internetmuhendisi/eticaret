# 0427 · Gizli bilgi üretme betiğinin dosya izni denetimi

## Amaç

Bozma örneklemesi (kart 0422) bir koruma kaybı buldu: sitenin gizli bilgilerini sunucuda üreten betikte (`uretmeBetigi`, `komutlar/gizli-bilgi.mts`) yeni dosyanın izni 0400 yerine 0644 yapılınca birim testi yeşil kalıyor.

`komutlar/testler/gizli-bilgi.test.ts`'in "üretme betiği" testi yalnız betikte bir yerde "chmod 0400" geçtiğine bakıyor. Betikte başka bir 0400 satırı da olduğu için, her dosyanın kendi izninin bozulması yakalanmıyor.

Sunucu denetimi (`pnpm sunucu-denetle`) gizli bilgi dosyalarının iznini sunucuda ayrıca ölçüyor. Yani kayıp yalnız yazım anındaki koruma için geçerli.

Bölüm: Düzenli denetim (yirminci bölüm), denetimin ilk bulgusu.

## Olmazsa olmazlar

- Test, betiğin ürettiği her dosyanın kendi geçici dosyasına 0400 izni verdiğini ayrı ayrı ölçer.
- Kayıttaki bozma (`gizli-dosya-izni`, `denetim/korumalar.json`) testte kırmızıya düşer.

## Sınırlar

- Betiğin kendisi değişmez; yalnız test güçlenir.

## Bitti sayılır

- `pnpm bozma-orneklemesi --kod gizli-dosya-izni` "kırmızı" der.
- Kontrol tablosunda gizli bilgi satırı güncellendi.

## Notlar

- 2026-12-07 haftalık denetim (hafta 50): bozma örneklemesi bu korumayı yine "koruma kayıp" buldu (kritik, kayıp koruma sırası 12).

## Durum

yapılacak
