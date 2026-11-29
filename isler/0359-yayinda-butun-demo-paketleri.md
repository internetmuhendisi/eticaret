# 0359 · Yayında Demolar ekranının paketleri

## Amaç

Kart 0349'da bulundu (2026-11-29, kod okunarak): yayın komutu sunucuya yalnız sitenin `baslangicDemosu` paketini götürür (`komutlar/yayin-hazirligi.mts`, `komutlar/yayin.mts` `klasoruYukle`). Demolar ekranı (kart 0348) kutudaki `/cekirdek/demolar` altındaki paketleri listeler. Bu yüzden canlıda Örnek Mağaza yalnız demo1'i görür, başlangıç demosu olmayan mağaza hiçbir paketi görmez; demo2 (ve sonraki demolar) hiçbir canlı sitede seçilemez. Yerelde ve testlerde depo klasörü bağlandığı için görünmez.

Bölüm: Yeni mağaza.

## Olmazsa olmazlar

- Hangi paketlerin hangi siteye gittiği karara bağlanır (bütün paketler mi, sahibin seçtikleri mi, site ayarı mı); siteden siteye değişebilecek davranış site ayarı olarak önerilir. Karar kaydı.
- Yayın paketleri aynı kayıttan çıkarır; sunucudaki boyut ölçülür (demo1 37 MB, demo2 4,9 MB; her yayın klasörü kendi kopyasını taşır).
- Yayın denemesi ve yerel ortam denemesi ekranın gördüğü paketleri ölçer.

## Sınırlar

- Paketlerin içeriği değişmez.

## Bitti sayılır

- Kararla seçilen paketler canlıdaki Demolar ekranında görünüyor (yayın denemesiyle ölçüldü); testler yeşil.

## Durum

yapılacak
