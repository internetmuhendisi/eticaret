# 0483 · Gerçek saate bağlı sabit tarihli testler

## Amaç

`cekirdek/moduller/urun/testler/toplu-duzenleme.test.ts` iki testte indirimin bitişini sabit 2026-12-10 00.00 (TR)
yazıyordu; servis "bitmiş indirimi" veritabanının saatiyle ayırdığı için o andan sonra kırmızı düştü (hat 48422421088,
2026-12-09 22.40 UTC). Bu, 10 Aralık gecesi Toprak Atölye'nin güncellemesini bir gece kaydırdı (kart 0482). Dosya
6b21b99d ile 2099'a alındı. Aynı türden başka test olup olmadığı aranmadı: sabit tarih yazılı 91 test dosyası var
(2026-12-10'da sayıldı), çoğu anı kendisi veren saf hesaplar.

## Olmazsa olmazlar

- Sabit tarihi veritabanının saatiyle (`now()`, servisin iç saati) ya da `new Date()` ile karşılaştırılan her test
  bulunur ve gerçek saatten bağımsız yapılır: an göreli kurulur (şimdiden ileri), sabit saat verilir ya da tarih yeterince
  ileriye alınır. Hangisinin seçildiği testte bir satırla yazılır.
- Kalıcı koruma: testler bilerek ileri bir tarihte (en az iki yıl sonra) çalıştırılır ve hep yeşil kalır; ya da
  testlerde sabit tarih yalnız sabit saatle birlikte yazılabilir. Hangisinin uygulanabildiği ölçülerek seçilir; seçilmeyen
  yalnız disiplin olarak yazılır.
- 6b21b99d'nin 2099 tarihleri de bu kartın kuralına uydurulur.

## Sınırlar

- Testlerin anlattığı kurallar değişmez; yalnız anın nereden geldiği değişir.
- Ürün kodu değişmez. Servisin saatini dışarıdan alması gerekiyorsa ayrı kart.

## Bitti sayılır

- Taramanın listesi kartın sonucunda: hangi dosya saatli, hangisi değil, neden.
- Saatli bulunan her test düzeltilmiş; düzeltmeden önceki hâli ileri saatte kırmızı, sonraki yeşil (ölçülerek).
- Kalıcı koruma kurulmuş ve bilerek eklenen saatli bir testi yakalıyor; ya da yalnız disiplin olduğu
  `kurallari-koruyan-kontroller.md`'de yazılı.

## Durum

yapılacak
