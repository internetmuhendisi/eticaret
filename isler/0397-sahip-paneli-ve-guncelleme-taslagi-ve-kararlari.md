# 0397 · Sahip panelinin ve güncellemenin taslağı ve kararları

## Amaç

On dokuzuncu bölüm bütün siteleri tek yerden yönetmeye geçer. Sunucuda bugün üç site var (Örnek Mağaza, Tema Galerisi, Toprak Atölye), yakında on, sonra elli olacak. Sahip paneli yalnız klasör olarak duruyor (`sahip-paneli/`), siteleri güncellemenin tarifi var ama komutu yok (`planlar/komutlar.md`, 2. bölüm). Bu bölümün ekran kartları kendi görüntülerini taslakla yan yana koyacak, bu yüzden önce taslak çizilir ve onaylanır. Ürün kararları da kod yazılmadan verilir. Kart 0311, 0367 ve 0384 aynı yoldan gitti.

Bölüm: Tek yerden yönetim (on dokuzuncu bölüm). Bölümün ilk işi.

## Olmazsa olmazlar

- **Okunacaklar.** Karar 0011 (sürüm kimlikte), 0012 (sahip paneli sitelere sorar), 0035 (yayın ve geri dönüş), 0037 (geri yükleme), 0038 (bakım), 0205 (bir sürüm bir çekirdek), 0224 (açılış kontrolü). Ayrıca `planlar/cekirdek-ve-siteler.md` (4. bölüm), `planlar/komutlar.md` (2. bölüm) ve `.claude/rules/cok-siteli-yapi.md`.
- **Taslak.** `planlar/tasarim-yonu/sahip-paneli.html`. Panelin değerleri ve var olan taslakların düzeni kullanılır. Sahip paneli mağazanın paneli değildir: mağaza teması ve mağaza adı taşımaz. Telefon ve bilgisayar genişliğinde, açık ve koyu temada şu ekranlar ve hâller çizilir:
  - **Giriş:** şifre ve iki aşamalı kod.
  - **Siteler.** Bütün siteler tek ekranda. Her satırda canlı mı (son yoklama ve anı), son yedek (gece yedeği, ikinci kopya, son prova), kimlikteki ve çalışan çekirdek sürümü, bekleyen güncelleme ve güvenlik güncellemesi işareti, açılış kontrolünün durumu, hatalı iş sayısı, bekçilerin son raporu, son yayın, satış ve sipariş özeti. Teslim durumu da gösterilir: demo, kuruldu, teslim edildi, satışta.
    - Gerekli hâller: on ve elli site, sorunlu satırların öne alınması, süzgeç (sorunlu, güncelleme bekleyen, gerçek ve demo), hiç cevap vermeyen site (son bilinen durum ve anı), durum ucu olmayan eski sürümlü site.
  - **Site ayrıntısı.** Yukarıdakilerin ayrıntısı. Bekçilerin her kontrolünün son sonucu, yayın geçmişi (sürüm, sonuç, geri dönüş), yedek geçmişi, açılış kontrolünün maddeleri, hatalı işlerin türlere göre sayısı, hata izleme aracına bağlantı.
  - **Sürümler.** Çekirdeğin sürümleri, notları ve sitelere etkisi. Güvenlik sürümleri işaretli. Her sürümde hangi sitenin olduğu.
  - **Güncelleme sırası.** Bir sürümün deneme sitesinden başlayıp site site ilerleyişi: bekleyen, yedekleniyor, yayınlanıyor, sağlık kontrolü, gözlemde, tamam, geri döndü, durduruldu. Güvenlik güncellemesinin kısaltılmış sırası.
  - **Uyarılar.** Bekçinin kırmızıya düşürdüğü bir kontrol panelde nasıl görünür ve altyapı sahibine nasıl ulaşır.
- **Ürün kararları.** Taslakta seçenek olarak gösterilir, kullanıcıya sorulur, en az şunlar:
  - Güncelleme sahip panelinden mi başlatılır, yoksa panel yalnız gösterir ve güncelleme bilgisayardaki komutla mı başlar? Öneri: komutla. Panele sunucuya ve git'e yazma yetkisi verilmez.
  - Yeni sürüm deneme sitesinde ne kadar bekledikten sonra öteki sitelere geçer? Güvenlik güncellemesinde bu süre neye iner? Kural: kısalır ama sıfırlanmaz, deneme sitesi ve her sitenin yedeği ve sağlık kontrolü atlanmaz.
  - Bir site güncellemede bozulursa sıradaki siteler ne olur? Dururlar mı, yoksa bozulan site geri dönüp sıra sürer mi?
  - Hangi siteler önce gider: demolar mı, gerçek mağazalar mı? Gerçek mağazalar hangi saatte güncellenir?
  - Bekçi kırmızıya düşünce altyapı sahibine nereden haber gider (e-posta, telefon bildirimi), aynı sorun için ne sıklıkla?
  - Sahip paneli telefondan ve her yerden açılabilsin mi, yoksa yalnız belirli bir bağlantıdan mı?
  - Mağaza sahibine güncellemeden haber verilsin mi?
- **Kapsam dışı davranış.** Siteden siteye değişebilecek davranış karar olarak sorulmaz. Örneğin bir sitenin güncellenme saati site ayarı ya da kimlik alanı olarak önerilir, varsayılanı ve Örnek Mağaza için önerilen değer söylenir.
- **Kaynak.** Her bilginin nereden geleceği taslağın yanında yazılır: kimlik dosyası, sitenin durum ucu, bekçi raporu, yayın kaydı, yedek kaydı, hata izleme aracı. Karar 0012'nin tablosu güncellenir. Kişisel veri sahip paneline gelmez.

## Sınırlar

- Ürün kodu yazılmaz. Taslak kaynak değil, karşılaştırma ölçüsüdür (karar 0075).
- Var olan taslaklar değişmez.
- Devir (karar 0014) ve teslim komutu bu bölümde değildir.

## Bitti sayılır

- Her ekran ve hâl taslakta iki genişlikte ve iki temada var.
- Taslak sayfa hatası, yana kayma ve axe taraması (WCAG 2.2 AA) olmadan açılıyor. Basılan alanlar en az 44 px.
- Görüntüler tek tek gözden geçirildi, bulunan düzen sorunları düzeldi.
- Kullanıcı taslağı onayladı. Ürün kararları bir karar kaydına yazıldı. Önerilen ayar ya da kimlik alanları `planlar/site-ayarlari.md`'ye girdi.
- Bölümün kartları kararlara göre güncellendi.
- Ölçümler ve tarayıcı tek tek çalıştırıldı, sunucu paylaşılıyor.

## Durum

yapılacak
