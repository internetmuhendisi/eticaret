# 0484 · Panel bildirimleri tarayıcı testinin okunmamış sayısı yarışı

## Amaç

`cekirdek/testler/uctan-uca/panel-bildirimleri.test.ts` (kart 0280) bildirime basınca okunmamış sayısının başlangıçtaki sayıya döndüğünü kesin değerle bekliyor (satır 172). Hatta iki işçi paralel çalışır: başka bir test o arada siteye sipariş verince yeni bildirim tam yetkili bu yöneticiye de yazılır, sayı bir fazla çıkar. Hat 48457730722 (ana dal, bccb240d, 2026-12-10) yalnız bu yüzden kırmızı bitti: "Bildirimler, 2 okunmamış" beklendi, "3 okunmamış" geldi. Dosyanın başındaki not "sayının kesin değerine bağlanmaz" diyor, bu satır buna uymuyor.

## Olmazsa olmazlar

- Okunan bildirimin sayıyı düşürdüğü, başka bildirimlerden bağımsız ölçülür: okunan bildirimin satırı veritabanında okunmuş, zilin adı yöneticinin o anki okunmamış sayısıyla aynı (yeniden sorularak).
- Aynı dosyada kesin sayıya bağlanan başka satır varsa (190: "Hepsini okundu yap"tan sonra 0) aynı yarışa açık mı ölçülür.
- Düzeltme geri alınınca yarışın kırmızıya düştüğü, bildirim yazan geçici bir adımla sıra kurularak gösterilir.

## Sınırlar

- Bildirimin kendisine ve zilin koduna dokunulmaz; yalnız test.

## Bitti sayılır

- [ ] Test paralel bildirim yazılsa da yeşil; düzeltmesiz hâli sıra kurulunca kırmızı.

## Durum

yapılacak
