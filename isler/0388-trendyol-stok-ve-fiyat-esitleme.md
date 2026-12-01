# 0388 · Trendyol'la stok ve fiyat eşitleme

## Amaç

Stok tek yerde tutulur: sitenin stoğu kaynaktır, Trendyol yalnız onun yansımasıdır. Sitede satılan, iade edilen ya da elle düzeltilen her stok Trendyol'a gider. Son ürün sitede satıldıysa Trendyol'da da tükenir. Fiyat değişikliği de Trendyol'a gider.

Bölüm: Dış dünyaya bağlanmak. Önce 0387 bitmiş olmalı.

## Olmazsa olmazlar

- **Stok.** Stok değişikliği `cekirdek/eklentiler/stok-kancalari.ts` kancasıyla, stoğu değiştiren işlemin içinde yalnız işi kuyruğa koyar. Bunlara sipariş, iptal, iade, elle düzeltme, Excel ve toplu düzenleme dahildir.
  - İş Trendyol'a birimin o anki satılabilir stoğunu gönderir. Gönderilen değer stokDurumu'nun kuralıyla bulunur: ayrılanlar düşülür, fiyatsız ya da satılamayan birim 0 olur.
  - Gönderilen değerden 0384'te önerilen stok tamponu düşülür.
  - Geri alınan işlem iş bırakmaz.
- **Belgeden bilinenler (karar 0228).**
  - Stok ve fiyat isteği sonradan işlenir: sonucu numarasıyla sorulur, kalemin hatası okunur.
  - Aynı istek 15 dakika içinde tekrarlanamaz. Yeniden deneme aynı içeriği 15 dakikadan önce göndermez. Trendyol'un bu reddi (400) zaman aşımına uğramış ama Trendyol'a ulaşmış bir isteğin ardından gelebilir: istemci 400'ü kalıcı hata sayar (karar 0229), stok işi bu reddi ayrıca tanır ve hatalı işlere düşürmez.
  - Bir istekte en çok 1000 kalem gider, kalem başına stok en çok 20.000'dir. Fazlası 20.000 gönderilir ve yazılır.
- **Toplama.** Aynı birim için art arda gelen değişiklikler tek istekte gider, son değer kazanır. Eski bir değer yenisinin üstüne yazılmaz.
- **Fiyat.** Fiyat ve indirimli fiyat değişince (panel, toplu düzenleme, Excel, fiyat girişinin çevrilmesi) yeni fiyat Trendyol'a gider. Trendyol fiyatı 0384'ün kararıyla bulunur.
  - Fiyat yazımını dinleyecek bağlantı noktası çekirdekte yoksa kullanıcının onayıyla kurulur.
  - Zamanlı indirimin başlaması ve bitmesi de gider, zamanlı bir taramayla (eklenti kuralı: kancanın anı kaçabilir).
- **Tarama.** Belirli aralıkla bütün eşleşmiş birimlerin stok ve fiyatı karşılaştırılır. Kaçan değişiklik gönderilir, uyuşmazlık sayılır.
- **Mağaza durmasın.** Trendyol kapalıyken sipariş, panel ve stok yazımı etkilenmez. İş kuyrukta bekler, sınırlı yeniden denemeden sonra hatalı işler listesine düşer (kart 0059) ve yöneticiye bildirilir.
- **Ekran.** Bağlantı durumunda son eşitleme ve bekleyen iş sayısı, taslağa göre (0384).

## Kart 0387'den gelenler

- Trendyol fiyatı ve gönderilecek stok tek yerde hesaplanır: `trendyolCevirisi(...).cevir` (`ceviri.ts`; fiyat farkı ve gösterilmeyecek son ürün ayarları, vergi dahil fiyat, 20.000 sınırı). Stok ve fiyat eşitlemesi bunu kullanır; ayrılanların düşülmesi bu kartın işidir (bugün ham stok).
- Ürünler listesinin "Trendyol stoğu" ve Durum sekmesinin eşitleme satırları bu kartla gelir.

## Sınırlar

- Trendyol'dan gelen siparişin stoğu düşürmesi 0389'dadır.
- Trendyol'daki stok ya da fiyat siteye geri yazılmaz: yön tektir, siteden Trendyol'a.

## Bitti sayılır

- Gerçek veritabanı ve sahte Trendyol ile test edildi:
  - sitede son ürün satılınca Trendyol'a 0 gitmesi;
  - iptal ve iadede stoğun geri gitmesi;
  - stok tamponu;
  - ayrılan ve fiyatsız birim;
  - art arda değişikliklerde son değerin kazanması (sıra kurularak);
  - geri alınan işlemde iş olmaması;
  - fiyat ve zamanlı indirim;
  - taramanın kaçan değişikliği bulması;
  - Trendyol kapalı ve yavaşken siparişin süresinin değişmemesi;
  - hatalı işe düşme ve bildirim;
  - kapalı eklenti;
  - iki site.
- Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Taslakla karşılaştırma yapıldı.
- Bağımsız kontrol yapıldı.

## Notlar (2026-12-01)

- Fiyat kancası kullanıcının onayıyla kuruldu (karar 0233). Stok kancası her stok yazımını da bildirir.
- Bağımsız kontrolün altı bulgusu düzeldi (karar 0233, kontrol tablosu): kancanın tekil anahtarla sipariş ile paneli kilitlemesi, pencere sınırında kaçan iz, kalıcı retin sonsuza ertelenmesi, ödemede önceki oturumun ayırmasının kancasız silinmesi, ağa çıkmayan isteğin gönderilmiş sayılması, taramanın indirim penceresi. Test üç hata daha buldu (eski değere dönen istek, kesintide hatalı işe düşmeme, ertelenmiş işin yeni satışı bekletmesi).
- Taslakla karşılaştırma bilgisayar ve telefonda, iki temada görüntüyle yapıldı. Eşitleme kartı taslaktaki gibi etiket ve değer yan yana; taslağın "Siparişler" satırı kart 0389'la, "Çalışıyor" yerine durumlar "Güncel", "Gönderiliyor", "Bekliyor". Taslaktaki sayı kutuları ve "Yapılacaklar" bu kartın işi değil, yapılmadı. Ürünler listesinde Trendyol stoğu taslakta sitenin stok sütununun altında, burada Trendyol sütununun altında (eklenti çekirdeğin stok sütununa yazamaz).
- Listedeki "Trendyol'da N adet" son gönderilen değerdir; Trendyol kalemi reddettiyse nedeni yanında görünür.
- Yerelde birim takımı varsayılan işçi sayısıyla kilit tükenmesinden (kart 0378) düştü; sekiz işçiyle 5520/5520. Tarayıcı testleri ayrı kutuda temiz veritabanıyla geçti.
- Gerçek Trendyol hesabıyla ölçülmedi; varsayımlar karar 0233'te.
- Ürün kancasında aynı tekil anahtar kalıbı var: kart 0393.

## Durum

yapılacak
