# 0233 · Trendyol'la stok ve fiyat eşitlemesi

## Tarih

2026-12-01

## Karar

Stok ve fiyat sitede tutulur, Trendyol yalnız onun yansımasıdır (kart 0388, karar 0228'in uygulaması). Değişiklik çekirdeğin bağlantı noktalarından eklentiye gelir, Trendyol'a arka plan işiyle gider.

- **Bağlantı noktaları.**
  - Stok kancası (`cekirdek/eklentiler/stok-kancalari.ts`) genişledi: `stokDegisti`. Stok servisinin her yazımı onu işlemin içinde çağırır: düşürme (sipariş), artırma (iptal, iade), elle ve araçla düzeltme, ödemedeki ayırma ve ayırmanın bırakılması.
  - Yeni fiyat kancası `fiyatDegisti` (`cekirdek/eklentiler/fiyat-kancalari.ts`, kullanıcı onayı): fiyat servisinin fiyat yazımı ve fiyat girişinin çevrilmesi çağırır.
  - Kanca site bilgisi almaz, uzun iş yapmaz. Trendyol'un kancası yalnız Trendyol'un aldığı ürünün birimine iz bırakır (tek sorgu) ve eşitleme işini 10 saniye gecikmeyle kuyruğa koyar. Geri alınan işlem iz ve iş bırakmaz.
  - Kanca hiçbir satırda başka işlemi beklemez (bağımsız kontrolün bulgusu): iz satırları yalnız eklenir (tekil anahtar yok), iş tekil anahtarla değil "yakında başlayacak eşitleme yoksa" koşuluyla konur. Tekil anahtarla aynı pencerede gelen iki işlem birbirini bekliyordu; panel kaydı ile sipariş birbirinin stok satırını isteyince kilitleniyordu.
  - Koşul yalnız birkaç saniye içinde başlayacak işi sayar: 15 dakika sonraya ertelenmiş iş yeni değişikliği bekletmez. İş bitince okunduktan sonra yazılmış iz kalmışsa (o işlem bekleyen işi görüp kendininkini koymamış olabilir) yeni iş koyar.
  - Ödemede müşterinin önceki oturumu silinmeden önce ayırmaları bırakılır: oturumla birlikte silinmeleri kancayı atlıyordu.
- **Değer işte okunur.** Kanca değer taşımaz. İş, değeri çalışırken çevirinin tek kuralıyla okur (`ceviri.ts`, `stokVeFiyatlar`). Bu kuralı ilk gönderim de kullanır.
  - Stok: satılabilir stoktan süresi dolmamış ayırmalar ve "gösterilmeyecek son ürün sayısı" düşülür, en çok 20.000 olur. Satılamayan birim (fiyatsız, silinmiş) 0, takipsiz birim 20.000 gider.
  - Fiyat: vergi dahil, fiyat farkı eklenmiş. Fiyatsız birimde fiyat gitmez.
  - Art arda gelen değişiklikler tek istekte gider, son değer kazanır.
- **Aynı anda tek iş.** Eşitleme bir danışma kilidini ayrı bir bağlantıdaki işlemde tutar, işi öteki bağlantılarla yapar. Sonra okunan değer sonra gönderilir, eski değer yenisinin üstüne yazılmaz. Kilit hiçbir satırı tutmaz: Trendyol'u bekleyen eşitleme siparişi ve paneli bekletmez.
- **Son gönderilen.** Barkod başına son gönderilen stok ve fiyat saklanır (`trendyol_stok_fiyatlari`). Aynı değer yeniden gönderilmez. Oluşturmayla giden değer de yazılır.
- **15 dakika kuralı (belge).** Aynı istek 15 dakika içinde tekrarlanamaz. Gönderilen gövdenin özeti göndermeden önce yazılır; zaman aşımına uğrayıp Trendyol'a ulaşmış istek de böylece sayılır.
  - Gövde 15 dakika içinde gönderilmiş gövdeyle aynıysa (değer eski değerine döndü: satış ve iptal, ayırma ve bırakma, indirimin başlayıp bitmesi) stok ve fiyat iki ayrı istekle gider, yalnız değişen parçayla. Bu istekler o gövdeden farklıdır.
  - O istekler de yakında gittiyse iş 15 dakika sonrasına ertelenir, iz kalır.
  - Trendyol'un daha önce aldığı (numara verdiği) bir gövdeyi iki tekrar süresi (30 dakika) içinde reddetmesi "tekrar" sayılır: barkodun hatası yazılmaz, iş ertelenir. Alınmamış ya da daha eski gövdenin reddi barkodun hatasıdır: kalıcı ret sonsuza ertelenmez.
  - İstek ağa hiç çıkmadıysa (az önce ulaşılamadı) gövdenin kaydı önceki hâline döner: kesin gönderilmemiş değer ertelenmez.
  - Engelleyen gövdeyi aynı işin önceki denemesi gönderdiyse iş ertelenmez, hata verir. Kuyruk yeniden dener ve deneme hakkı sayılır: Trendyol'a uzun süre ulaşılamazsa iş hatalı işlere düşer.
- **Sonuç.** Sonuç numarasıyla sorulur. Kalemin hatası barkoda yazılır (Trendyol'un metniyle) ve ürünler listesinde görünür. Sonucu 4 saatte alınamayan isteğin değeri bilinmez sayılır, satırı silinir, tarama yeniden gönderir.
- **Tarama.** 5 dakikada bir çalışır. İndirim penceresi bir önceki taramanın başladığı andan başlar (okuma ile yazma arasında başlayan indirim kaçmaz). Trendyol'un aldığı birimleri en uzun süredir karşılaştırılmayan önce tarar (en çok 2.000), ayrıca indirimi son taramadan beri başlayan ya da biten birimleri alır.
  - Kancasız değişiklikleri bulur: süresi dolan ayırma, zamanlı indirim, ayar değişikliği (fiyat farkı, gizli stok, vergi), veritabanına doğrudan yazı.
  - İzi olmayan ama son gönderilenden farklı birim "uyuşmazlık" sayılır ve Durum sekmesinde yazılır.
- **Ekran (taslak, kart 0384).** Durum sekmesine "Stok ve fiyat eşitlemesi" kartı eklendi: stok ve fiyatın son gönderimi, sırada bekleyen değişiklik, son tarama ve bulunan fark, Trendyol işlerinden hatalı olanlar (Hatalı işler'e bağlantı). "Trendyol'a ulaşılamıyor" uyarısı sıradaki değişiklik sayısını da söyler. Ürünler listesinin Trendyol sütununda Trendyol stoğu (son gönderilen) ve stok eşitlemesinin hatası görünür.

## Neden

- **Değeri işte okumak:** Kancanın değeri taşıması, aynı anda iki siparişte eski değerin yenisinden sonra gitmesine açıktı. İş çalışırken okunan değer her zaman son değerdir.
- **Ayrı bağlantıdaki kilit:** Trendyol 15 saniye yanıt vermeyebilir (zaman aşımı). Kilit bir satırda olsaydı sipariş o satırı beklerdi ("mağaza durmasın").
- **Gövdeyi bölmek:** Satış ve iptal 15 dakika içinde sık olur. Bekletmek iptalden sonra Trendyol stoğunu 15 dakika eksik bırakırdı. Ayrı istekler aynı değeri hemen gönderir.
- **Ayırmanın düşülmesi:** Sitede ödemede olan son ürün Trendyol'da da satılmasın.

## Düşünülen diğer yollar

- **Yalnız zamanlı tarama (çekirdeğe fiyat kancası eklemeden):** Fiyat 5 dakikaya kadar gecikirdi. Kullanıcı bağlantı noktasını onayladı.
- **Kancanın değeri kuyruğa yazması:** Sıralama sorunu, yukarıda.
- **Aynı gövdede her zaman beklemek:** İptalden sonra Trendyol stoğu 15 dakika eksik kalırdı.
- **Trendyol'daki stoğu okuyup karşılaştırmak:** Onaylı ürünler listesi sayfa sayfa okunur, istek sınırına takılırdı. Karşılaştırma son gönderilen değerledir.

## Sonuçları

- **Kalan yarış:** Kanca yakında başlayacak bir iş görüp kendininkini koymazsa ve o iş izleri bu sipariş kaydedilmeden okuyup bitirirse, izin işi en geç 5 dakikalık taramayla gelir. İş bitmeden kaydedilen sipariş için iş yenisini koyar (test sırayı kurar).
- **Uyuşmazlık sayısı** kancanın kaçırdığını yalnız göstermez: süresi dolan ayırma, zamanlı indirim, stok takibinin açılıp kapanması ve vergi sınıfı değişikliği de sayılır.
- **Satış bildirimi gecikmesi:** Son ürün sitede satılınca Trendyol'a yaklaşık 10 saniye sonra 0 gider. O arada iki kanaldan satış olabilir (karar 0228'in riski); "gösterilmeyecek son ürün" bunu azaltır.
- **Ertelenen değer:** Bir değer 15 dakika içinde üçüncü kez eski değerine dönerse iş ertelenir. O sürede Trendyol eski değeri gösterir.
- **Reddedilen kalem:** Trendyol'un reddettiği kalemin değeri son gönderilen olarak kalır. Değer değişene kadar yeniden gönderilmez; hata ekranda görünür.
- **Ayrı gönderimin sonucu:** Stok ve fiyat ayrı gidince iki numaranın ikisi de sonuçlanınca yazılır.
- **Büyük mağaza:** 2.000'den çok birimi olan mağazada bütün birimlerin taranması birkaç taramayı alır. Zamanlı indirim ve izli değişiklik sınırdan bağımsızdır.
- **Belgede yazılı olmayan varsayımlar** gerçek hesapla ölçülecek (karar 0229'un listesine eklenir):
  - Stok ve fiyat isteğinin sonucunun ürün toplu isteğiyle aynı uçtan sorulduğu;
  - kalem sonucunun barkod taşıdığı;
  - yalnız stok ya da yalnız fiyat taşıyan kalemin kabul edildiği;
  - 15 dakika kuralının gövdeyi nasıl karşılaştırdığı (alan sırası, kalem sırası).
