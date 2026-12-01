# 0384 · Trendyol bağlantısının taslağı ve kararları

## Amaç

On sekizinci bölüm mağazayı Trendyol'a bağlar. Bu bağlantı bir eklentidir: katalogda "Trendyol bağlantısı" (`trendyol-baglantisi`) adıyla durur ve derste "dış bir servisle iki yönlü konuşan eklenti" örneğidir (`temel-paket.md`). Onaylanan taslaklarda Trendyol'la ilgili hiçbir ekran yok. Bu bölümün ekran kartları kendi görüntülerini taslakla yan yana koyacak, bu yüzden önce taslak çizilir ve onaylanır (kart 0311, 0367 ile aynı yol). Davranışlar da ürün kararıdır, kod yazılmadan kararlaştırılır.

Bölüm: Dış dünyaya bağlanmak (on sekizinci bölüm). Bölümün ilk işi.

## Olmazsa olmazlar

- Taslak Canlı Çarşı'nın değerleriyle, var olan taslaklarla aynı düzende çizilir (`planlar/tasarim-yonu/trendyol.html`). Telefon ve bilgisayar genişliğinde, açık ve koyu temada şunlar olur:
  - **Bağlantı durumu.** Hesap bağlı ya da bağlı değil (anahtarlar gizli dosyada, panelde girilmez), son başarılı eşitleme, bekleyen ve hatalı iş sayısı, "Trendyol'a ulaşılamıyor" hâli.
  - **Kategori ve özellik eşleştirmesi.** Mağazanın kategorisi karşısında Trendyol kategorisi (arama ile), seçilen kategorinin zorunlu ve isteğe bağlı özellikleri, mağazanın özellik ve seçenekleriyle eşleşmesi, marka eşleştirmesi, eksik eşleştirme uyarısı.
  - **Ürünlerin Trendyol durumu.** Listede durum (gönderilmedi, gönderiliyor, onay bekliyor, satışta, reddedildi, eşitleme hatası) ve süzgeç, toplu "Trendyol'a gönder", reddin Trendyol'dan gelen nedeni, ürün ekranında Trendyol bölümü.
  - **Trendyol siparişleri.** Sipariş listesinde kaynak işareti ve süzgeci, sipariş ayrıntısında Trendyol paket numarası ve durumu.
  - **Hatalı işler** (kart 0059): Trendyol işlerinin de düştüğü liste, yeniden dene, sil.
- Ürün kararı gereken yerler taslakta seçenek olarak gösterilir ve kullanıcıya sorulur; en az:
  - Trendyol siparişleri sitenin siparişleriyle aynı listede mi, ayrı ekranda mı durur?
  - Trendyol'daki fiyat sitedeki fiyatla aynı mı, yoksa ürün başına ayrı Trendyol fiyatı ya da yüzde farkı mı olur?
  - Trendyol siparişinin müşterisine sitenin e-postaları gider mi? (Trendyol müşterinin gerçek adresini vermeyebilir.)
  - Trendyol'da iptal edilen sipariş panelde nasıl görünür, stok ne zaman geri gelir?
- Siteden siteye değişebilecek davranış karar olarak sorulmaz. Varsayılanıyla site ayarı olarak önerilir ve Örnek Mağaza için önerilen değer söylenir (`CLAUDE.md`, Roller). En az şunlar önerilir:
  - Trendyol'a gönderilecek stok tamponu: son N ürün Trendyol'da gösterilmez. Bu, iki kanaldan aynı anda gelen siparişin son ürünü iki kez satma riskini azaltır.
  - Sipariş çekme aralığı.
  - Yeni ürünlerin kendiliğinden gönderilip gönderilmeyeceği.

## Sınırlar

- Ürün kodu yazılmaz. Taslak kaynak değil, karşılaştırma ölçüsüdür (karar 0075).
- Var olan taslaklar değişmez.
- Trendyol'un satıcı panelinin görünüşü taklit edilmez. Taslakta Trendyol'un adı geçer, logosu ve markası kullanılmaz.

## Bitti sayılır

- Listelenen her ekran ve hâl taslakta iki genişlikte ve iki temada var.
- Taslak sayfa hatası, yana kayma ve axe taraması (WCAG 2.2 AA) olmadan açılıyor. Basılan alanlar gerçek panelle aynı ölçüde.
- Kullanıcı taslağı onayladı. Ürün kararları bir karar kaydına yazıldı. Önerilen site ayarları `planlar/site-ayarlari.md` tablosuna girdi.

## Durum

yapılacak
