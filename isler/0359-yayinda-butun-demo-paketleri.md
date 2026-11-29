# 0359 · Yayında Demolar ekranının paketleri

## Amaç

Kart 0349'da bulundu (2026-11-29, kod okunarak): yayın komutu sunucuya yalnız sitenin `baslangicDemosu` paketini götürür (`komutlar/yayin-hazirligi.mts`, `komutlar/yayin.mts` `klasoruYukle`). Demolar ekranı (kart 0348) kutudaki `/cekirdek/demolar` altındaki paketleri listeler. Bu yüzden canlıda Örnek Mağaza yalnız demo1'i görür, başlangıç demosu olmayan mağaza hiçbir paketi görmez; demo2 (ve sonraki demolar) hiçbir canlı sitede seçilemez. Yerelde ve testlerde depo klasörü bağlandığı için görünmez.

Bölüm: Yeni mağaza.

## Olmazsa olmazlar

- Hangi paketlerin hangi siteye gittiği karara bağlanır (bütün paketler mi, sahibin seçtikleri mi, site ayarı mı); siteden siteye değişebilecek davranış site ayarı olarak önerilir. Karar kaydı.
- Yayın paketleri aynı kayıttan çıkarır; sunucudaki boyut ölçülür (demo1 37 MB, demo2 5,0 MB; her yayın klasörü kendi kopyasını taşır).
- Yayın denemesi ve yerel ortam denemesi ekranın gördüğü paketleri ölçer.

## Sınırlar

- Paketlerin içeriği değişmez.

## Bitti sayılır

- Kararla seçilen paketler canlıdaki Demolar ekranında görünüyor (yayın denemesiyle ölçüldü); testler yeşil.

## Sonuç

- Kural tek yerde (`cekirdek/moduller/demo/sunulan.ts`, karar 0211): yayın başlangıç demosuyla birlikte listedekileri, liste yoksa ekran açıkken siteye uyan bütün paketleri götürür; ekranın servisi, site doğrulaması ve iki deneme aynı kuralı okur. Örnek Mağaza'ya demo1 ve demo2, Tema Galerisi'ne (tema demosu, ekran kapalı) yalnız demo1 gider.
- Site doğrulaması listede yazılı ama paketi olmayan, tanımı geçersiz ya da siteye uymayan kodu hata sayar.
- Yayın denemesinin sitesi deponun düzeninde kurulur, paketleri yayın komutunun işleviyle alır; kutuda ekranın gördüğü paketleri ve sunucudaki boyutu ölçer. Yerel ortam denemesi iki sitenin kutusunda aynı ölçümü yapar.
- 17 bozma kırmızıya düştü; kayıttaki gizli klasör süzgeci etkisiz çıktı, kaldırıldı. Bütün birim takımında 4997 testten biri (para birimi taraması, testteki "TRY") düştü, düzeldi.
- **Ölçülmedi (kullanıcı kararı, 2026-11-29):** yayın denemesi ve yerel ortam denemesi çalıştırılmadı. Kayıt 0351 ile birlikte gönderilir; yayın denemesi o gönderimin yeşil hattıyla çalıştırılır. "Bitti sayılır"ın "canlıdaki ekranda görünüyor" maddesi 0351'in yayınıyla ölçülür.

## Durum

yapılacak
