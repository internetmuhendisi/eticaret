# 0063 · Üyelik sözleşmesi ve KVKK aydınlatma metinlerinin gerçeği

## Amaç

Kart 0033 kayıt kutularını taslak olduğunu söyleyen yer tutucu sayfalara bağladı (karar 0051). İlk gerçek mağazadan önce gerçek metinler gelmeli.

Bölüm: Açılış (on yedinci bölüm; kullanıcı kararı, 2026-11-28). Önce 0367 (taslak ve kararlar) bitmiş olmalı; 0368 ve 0369 bundan sonra gelir.

## Olmazsa olmazlar

- Kapsam (kullanıcı kararı, 2026-11-30): mesafeli satış sözleşmesi, ön bilgilendirme formu, KVKK aydınlatma metni, çerez politikası, iade koşulları; üyelik sözleşmesi aşağıdaki soruya göre.
- Metinler ülke şablonundan gelir: şablon ülkenin veri dosyasının yanında durur (bugün yalnız Türkiye), kod ülkeye bağlı yazılmaz. Şablon mağaza bilgilerinden, satıcı bilgilerinden ve site ayarlarından (kargoya verme süresi, iade süresi ve iade kargosu, video siteleri, saklama süreleri) dolar; dolduramadığı boşluk yer tutucu sayılır.
- Şablon metni Claude yazar ve her metnin başında, panelde ve bu kartın sonucunda "hukukçu onayından geçmemiş şablondur, mağaza sahibi kendi hukukçusuna onaylatır" yazar.
- Vitrinde her metnin kendi sayfası (0367'nin taslağı), alt kısımda bağlantıları; yer tutucu sayfalar kalkar.
- Hukukçuya sorulacaklar tek listede (`planlar/yasal-sorular.md`) toplanır; aşağıdaki notlar ve 0369, 0371'in soruları oraya girer. Toprak Atölye örnek mağaza olduğu için sorular sorulmaz, liste kullanıcıya verilir.

- Metinlerin nereden geldiği ve mağaza bilgileriyle nasıl dolduğu `planlar/komutlar.md` ile uyumlu kurulur (temel paket: Yasal).
- Üyelik sözleşmesi temel paketin şablon listesinde geçmiyor; listeye eklenip eklenmeyeceği kullanıcıya sorulur. Karar (2026-11-30, karar 0215): kalır ve listeye eklendi; ticari ileti izninin de kendi metni vardır. Taslak `planlar/tasarim-yonu/yasal.html`.
- Metin değişince `cekirdek/kayitlar/musteri-onaylari.ts` içindeki sürüm artar.
- Hukukçuya sorulur: KVKK aydınlatmasının zorunlu onay kutusuyla alınması doğru mu, onay kaydında bağlantı adresi gerekir mi, onay satırları ne kadar saklanır.
- Yer tutucu metinle gerçek mağazanın açılmasını engelleyen bir kontrol kurulur.
- Kart 0091'den not (kullanıcı kararı, karar 0138): satıcı bilgileri (`saticiBilgileri`: işletme türü, unvan, vergi dairesi, vergi numarası ya da şahısta kimlik numarası, MERSİS ve ticaret sicil numarası, KEP adresi) ayarda isteğe bağlıdır. Hukukçuya hangilerinin mesafeli satış sözleşmesinde, ön bilgilendirme formunda ve sitenin kendisinde (elektronik ticaret mevzuatının hizmet sağlayıcı bilgileri) zorunlu olduğu sorulur; zorunlu olanlar için "gerçek mağaza açılmadan dolu" kontrolü yer tutucu metin kontrolüyle birlikte kurulur.
- Kart 0087'den not: ürün galerisindeki video müşteriyi video sitesine bağlar (YouTube, Vimeo; sitede hangilerinin açık olduğu `videoSiteleri` ayarı, karar 0073). KVKK aydınlatmasında ve çerez politikasında bu siteler anılır; hukukçuya oynatıcının çerez onayından önce yüklenip yüklenemeyeceği sorulur.
- Kart 0211'den not: ödeme adımının taslağında (karar 0132) "Siparişi onayla" düğmesinin altında "Siparişi onaylayınca ödeme yükümlülüğü doğar." cümlesi, ön bilgilendirme ve mesafeli satış onay kutuları ve "Kişisel verileriniz KVKK aydınlatma metnine göre işlenir." satırı var. Hukukçuya düğme metninin ve bu cümlenin mevzuata uygun olup olmadığı, ön bilgilendirme formunun onay kutusuyla mı yoksa yalnız gösterilerek mi alınacağı sorulur.
- Kart 0140'tan not: vitrin üye olmayan müşterinin favorilerini tarayıcı deposunda (`localStorage`, anahtar `favoriler`) ve favoriler sayfası için yalnız `/favoriler` yoluna giden, tarayıcı kapanınca silinen bir çerezde (`favoriler`) tutar; ikisi de yalnız ürün kimliklerini taşır (karar 0110). Hukukçuya bunların zorunlu (işlevsel) sayılıp onaysız kullanılıp kullanılamayacağı sorulur; çerez politikasında ve aydınlatma metninde anılır.
- Kart 0233'ten not (karar 0145): siparişteki kişisel bilgilerin (ad, adres, telefon, e-posta) saklama süresi altyapı sahibinin ayarıdır, taslakta 10 yıl. Hukukçuya sürenin uzunluğu, silmenin hangi alanları kapsayacağı ve tutarlarla vergi dökümünün kalmasının yeterli olup olmadığı sorulur. Ayrıca iade talebi süresinin (öneri 14 gün, teslimden sonra) cayma süresiyle ilişkisi ve üye olmayanın sipariş takibinde kısaltılmış adres gösterilmesi sorulur.

## Sınırlar

- Şablonu Claude yazar ama hukuki doğruluğunu iddia etmez; metin hukukçu onayına kadar şablondur (kullanıcı kararı, 2026-11-30; eski hâli "Claude yazmaz").
- Panelde düzenleme ve sürümler 0368'de, ödeme pencerelerine bağlanma 0369'da.

## Bitti sayılır

- Beş metnin şablonu Toprak Atölye'nin bilgileriyle dolu, vitrinde kendi sayfasında; şablon olduğu yazılı.
- Kayıt kutuları gerçek metne bağlı, verilen onay doğru metin sürümüyle kaydediliyor.
- Yer tutucu metinli gerçek mağaza kontrolde kırmızı oluyor.
- Hukukçu soruları listesi yazıldı.

## Sonuç (2026-11-30)

- **Hukukçu onayından geçmemiş şablondur; mağaza sahibi kendi hukukçusuna onaylatır.** Bu cümle şablonun belgesinde (`cekirdek/bolgeler/README.md`), servisin başında ve soru listesinin başındadır; vitrinde yazmaz (karar 0215), panelde kart 0368'de yazacak.
- Yedi metnin şablonu (beşi kartın kapsamı, üyelik sözleşmesi ve ticari ileti izni karar 0215 ile) `cekirdek/bolgeler/yasal/tr.json`'da, sürüm `tr-1`. Metinler mağaza bilgilerinden, satıcı bilgilerinden ve ayarlardan dolar (karar 0216); vitrinde `/yasal/<metin>` sayfası, uzun metinde masaüstünde içindekiler. Eski iki yer tutucu sayfa kalktı, adresleri aynı kaldı.
- Kayıtta üyelik kutusu gerçek sözleşmeye bağlı; KVKK kutusu kalktı, yerine bağlantılı bilgi satırı (kayıt, ödeme). Üyelik ve KVKK satırı metnin sürümünü (`tr-1`) yazar; pazarlama ve sipariş onayları 0369 ve 0371'e kadar `taslak-1`.
- Eksik bilgi denetimi `yasalMetinDurumu`: gerçek mağazada zorunlu bilgi eksikse ya da ülkenin şablonu yoksa kırmızı, birim testinde gerçek veritabanıyla. Onu satıştan önce çalıştıran komut kart 0374'tedir: bugün hiçbir komut ya da yayın adımı çağırmaz.
- Toprak Atölye'nin bilgileriyle dolu hâli yerelde ölçüldü: taslaktaki uydurma satıcı bilgileri yerel veritabanına geçici yazılıp gerçek sayfa taslakla iki genişlikte ve iki temada görüntüyle karşılaştırıldı (içindekilerin yeri düzeldi), sonra eski değerler geri kondu. Canlı Toprak Atölye'de satıcı bilgileri yayından sonra panelden girilir ve alt kısım menüsüne altı bağlantı eklenir (kullanıcı kararı: yasal kartlar bitince tek yayın, menü panelden).
- Hukukçu soruları `planlar/yasal-sorular.md` (20 soru; 0369 ve 0371'in soruları dahil).
- Demo paketlerinin alt kısmında altı yasal bağlantı; Örnek Mağaza ve demo2 testleri.
- Taslaktan bilerek ayrılanlar: adres `/sayfa/` değil `/yasal/` (karar 0216); kayıt formunda üyelik ve ticari ileti bağlantısı etiketin içinde değil ayrı satırda (formun var olan düzeni, ticari ileti kart 0371); metin ve başlık boyları blog ve sabit sayfayla aynı stilde (`bicimli-metin`).

## Durum

yapılacak
