---
paths:
  - "cekirdek/eklentiler/**"
  - "eklentiler/**"
  - "cekirdek/kayitlar/eklentiler.ts"
---

# Eklentiler (karar 0117)

Eklenti temel pakette olmayan özelliktir (`temel-paket.md`). Tarifi `eklentiler/<kod>.md`, kodu `cekirdek/eklentiler/<kod>/` klasöründedir. Eklenti `/eklenti-ekle <kod>` komutuyla kurulur (`.claude/commands/eklenti-ekle.md`, kart 0145). Komutun adımlarına uyulması yalnız disiplindir, otomatik kontrolü yoktur.

- Eklentinin kodu modülle aynı parçalardan oluşur: `model.ts`, `servis.ts`, `semalar.ts`, `izinler.ts`, `isler.ts`, ekran parçaları ve `testler/`. Kodu `cekirdek/kayitlar/eklentiler.ts` kaydına yazılır.
- Kurulu eklenti kapalı başlar. Sitede açık olması altyapı sahibinin `eklentiler` ayarıdır; açıklık yalnız `eklentiAcikMi` ile sorulur (`cekirdek/eklentiler/acik.ts`). Eklentinin servisi, uçları, işleri ve ekranları kapalıyken hiçbir şey yapmaz; uç bulunamadı verir. Kişisel veriyi silen saklama işi kapalıyken de çalışır. Para işleri de kapalıyken çalışır: başlatılmış ödemenin taraması, günlük karşılaştırma ve iade (kart 0235, karar 0147; para ödendiği yoldan döner).
- E-posta gönderen eklenti, gönderen adresi olmayan sitede çalışmaz.
- Kancanın anı kaçabilir (eklenti kapalıydı, ürün taslaktaydı): kancaya bağlı iş yapan eklentinin zamanlı bir taraması da olur (`stok-bildirimi-taramasi`).
- Eklentinin site başına davranışı mağaza sahibinin ayarıdır, çekirdeğin ayar şemasında eklentinin adıyla başlayan bir ayardır (`stokBildirimi…`).
- Eklenti çekirdeğe yalnız bağlantı noktalarından bağlanır; çekirdeğin modülü eklentiyi tanımaz:
  - Stok değişikliği: `cekirdek/eklentiler/stok-kancalari.ts`. Kanca stoğu değiştiren işlemin içinde çalışır, site bilgisi almaz, yalnız işi kuyruğa koyar. `stokGeldi` stok sıfırdan yukarı çıkınca, `stokDegisti` (kart 0388) stok servisinin her yazımında (düşürme, artırma, düzeltme, ayırma ve bırakma) çağrılır; değeri iş okur. Süresi dolan ayırma bildirilmez, taramayla bulunur.
  - Fiyat değişikliği: `cekirdek/eklentiler/fiyat-kancalari.ts` (kart 0388, karar 0233): fiyat servisi fiyat yazımında ve fiyat girişinin çevrilmesinde işlemin içinde `fiyatDegisti` çağırır. Zamanlı indirimin başlayıp bitmesi bildirilmez, taramayla bulunur.
  - Ürün değişikliği: `cekirdek/eklentiler/urun-kancalari.ts` (kart 0387, karar 0232): ürün servisi ekleme, değiştirme, silme, galeri ve seçenek yazmalarında işlemin içinde `urunDegisti` çağırır; kanca iz bırakır ve işi kuyruğa koyar. Fiyat ve stok bu kancaya girmez.
  - Ürünler listesi: `cekirdek/eklentiler/urun-listesi-ekleri.ts` (tanım: süzgeç, toplu işlemler, izin), `urun-listesi-verileri.ts` (sunucu: süzgecin koşulu, satırın verisi), ekranı `cekirdek/yonetim-paneli/urunler/eklenti-ekranlari.tsx`. Ek yalnız eklenti açıkken ve izin varken etkindir.
  - Ürün ekranı: `cekirdek/eklentiler/urun-ekrani-bolumleri.tsx`: sağ sütunda eklentinin bölümü, verisi sunucuda okunur, okunamazsa bölüm çizilmez.
  - Ürün sayfası: `cekirdek/eklentiler/urun-sayfasi-yuvalari.tsx`. Parça seçili birimi `useSeciliBirim` ile okur.
  - Panel: sayfa ağacındaki sayfa `eklenti` alanını taşır; eklenti kapalıyken menüde yoktur ve açılmaz. Ekranın dosyaları eklentinin `panel/` klasöründedir (karar 0158), listesi liste motoruyla yazılır.
  - Ödeme yöntemi: `cekirdek/eklentiler/odeme-yontemleri.ts` (kart 0215, karar 0142). Kayıttaki yöntem eklentiye bağlıdır (`eklentiliOdemeYontemleri`); eklenti `hazirMi`, `baslat` ve `iadeEt` (kart 0235, karar 0147) verir. Ödeme servisi oturum ve ayırmadan sonra `baslat`'ı çağırır, sipariş ödeme doğrulanınca `eklentiliSiparisiKur` ile kurulur.
  - Panelin panosu: `cekirdek/eklentiler/pano-satirlari.ts` (kart 0186, karar 0199). Satır eklentinin panel sayfasına bağlıdır, sayfanın izni ve eklentisi satırın da iznidir; satır sayısını ve örneklerini eklentinin servisinden okur, yazısı `yonetim.pano.satir.<sayfa>`'dadır (`eklenti.` altına yazılmaz: vitrin koduna giderdi).
  - E-posta şablonu, arka plan işi, izin, uç ve metin çekirdeğin var olan kayıtlarına eklenir; metinler `tr.json`'da `eklenti.` altındadır.
- Eklentinin tablosu kendi `model.ts`'indedir; değişiklik üreten araç onu da okur.
- Ürünleri toplu yazan eklenti (Excel ile toplu ürün işlemleri, karar 0192) her parçayı çekirdeğin servisleriyle yazar, ürün grubu başına bir işlemde; stoğu aracın sebebiyle (`aracStokSebepleri`, elle seçilemez) `stokDuzelt`'e verir. Uzun iş arka plandadır, satırlar uygulandıkça işaretlenir, kaldığı yerden sürer.
- Arka plan sürecinin ulaştığı dosyalar Node ile doğrudan çalışır: içe aktarmalar uzantıyla yazılır (`katalog-acilisi.test.ts` gerçek süreçle yakalar).
- Eklentinin kapalı hâli birim testiyle denenir (uç, servis, panel): tarayıcı testlerinin sitesinde (Örnek Mağaza) eklentiler açıktır.
- Dış servise bağlanan eklenti (ödeme kuruluşu, pazaryeri) kuruluşa özgü her şeyi tek dosyada tutar (`iyzico.ts`, `trendyol.ts`), isteği `disServiseIstek` ile gönderir (`cekirdek/dis-servis/istek.ts`), anahtarını dışarıdan gelen gizli bilgi olarak okur (`disaridanGizliBilgi`). Testleri ve tarayıcı testleri gerçek kuruluşa değil yerel sahte kuruluşa gider; gerçek deneme ortamı elle denenir.
- Trendyol bağlantısı (kart 0385, karar 0229): Trendyol'a istek yalnız arka plan işlerinden gider. Vitrin, panel, uçlar ve bileşenler `trendyol.ts`, `servis.ts` ve `isler.ts`'e içe aktarma zinciriyle varmaz, hazırlığı ve durumu `durum.ts`'ten okur (`testler/vitrin-trendyolu-beklemez.test.ts`). Trendyol'a giden iş `trendyolIsiTanimla` ile tanımlanır: kapalıyken ve satıcı bilgisi yokken istek göndermeden biter, 9 denemeyle bekler, sonucu bağlantı durumuna yazar. Panel ve uçlar işi kuyruğa ilanıyla koyar (`ilanlar.ts`, kart 0386: tür, girdi ve deneme hakkı; asıl tanım `isler.ts`'tedir, aynılığı testte). Trendyol'un verisi (kategori ağacı, özellikler, markalar) sitede saklanır, kalkan kayıt silinmez işaretlenir; eşleştirme servisi (`eslestirme.ts`) istek göndermez, panel onu kullanır (karar 0231). Ürünün Trendyol biçimi, stoğu ve fiyatı yalnız `ceviri.ts`'tedir (`stokVeFiyatlar`); panelin istekleri ve durumu `urunler.ts`, Trendyol'a giden ürün eşitlemesi `esitleme.ts`'tedir (kart 0387, karar 0232). Stok ve fiyat eşitlemesi `stok-fiyat.ts`'tedir (kart 0388, karar 0233): değeri iş çalışırken okur, aynı anda tek iş çalışır (ayrı bağlantıdaki danışma kilidi), son gönderilen değer barkod başına saklanır, 15 dakika kuralı için gövdenin özeti göndermeden önce yazılır.
