# 0221 · Site adreslerinde genel gövde sınırı

## Tarih

2026-11-30

## Karar

Kart 0289'da dosya yükleme yolu dışındaki her isteğin gövdesi sınırlandı (karar 0165'in "ayrı iş" diye bıraktığı yol):

- **Sınır 2 MB'tır** (`govdeSinirlari.enCokBayt`, `cekirdek/kayitlar/kapi.ts`). Bütün JSON ve form gövdelerine uygulanır; dosya gövdesinin sınırı (10 MB) değişmez.
- **İki katmanlıdır** (karar 0165'teki gibi):
  - **Kapı:** Gövdeyi `govdeyiOku` ile okur (`cekirdek/kapi/uc.ts`). Bu işlev dosya gövdesiyle ortaktır. Bildirilen uzunluk sınırı aşıyorsa gövde hiç okunmaz. Uzunluk bildirilmemişse okuma sınır aşılınca kesilir. Uç çağrılmaz, yeni hata kodu `govde-cok-buyuk` (413) döner.
  - **Ön kapı:** Sunucudaki ön kapı yükleme kalıbına uymayan her isteğe sınırı 64 KB payla uygular (`genelGovdeSiniri`, `komutlar/on-kapi.mts`). Her istek tek sınıra düşer: yükleme kalıbına uyan yükleme sınırını, uymayan genel sınırı alır (`not path_regexp`). Ön kapının 413'ü kapının yolunda (`/kapi/*`) aynı zarfla döner; öteki yollarda gövdesizdir.
- **Next.js'in ara katmanı:** Kapı dışındaki vitrin ve panel sayfalarında ara katman gövdeyi kendi sınırına kadar belleğe alır, fazlasını keser; varsayılanı 10 MB'tır. Bu değer kapının sınırına çekildi (`experimental.proxyClientMaxBodySize`, `cekirdek/uygulama/next.config.ts`). Bu sayfalara gerçek gövde gitmez. Kapı ara katmanın eşlemesinin dışındadır, dosya yüklemesi etkilenmez.
- **Ekranın metni:** Panel zarflı ve zarfsız 413'ü `govde-cok-buyuk` koduna çevirir (`panelIstegi`). Metni bütün ekranlarda aynıdır (`ortakHataMetni`, `yonetim.form.govdeCokBuyuk`): bilgilerin sınırı aştığını, hiçbir şeyin değişmediğini ve kısaltıp yeniden denemeyi söyler. Bu metni ekranın kendi eşlemesinden önce şunlar kullanır:
  - `usePanelIslemi`;
  - katalog, ürün, blog ve sayfa ekranlarının ortak eşlemesi (`kodluHataMetni`);
  - vitrin bölümleri, yasal metin ve e-posta metni ekranları.

## Neden

- Sınır ölçümle seçildi (`cekirdek/kapi/testler/govde-siniri.test.ts`). Gerçek gövdelerin en büyüğü ürün ekranınınki: ürün, seçenekler, fiyat-stok ve galeri tek istekte gider. En kötü durumda bütün alanlar en uzun hâlinde olur ve her harf JSON'da en çok yer tutan biçimde yazılır. Denetim karakteri kayıt metninde serbesttir ve 6 bayt tutar. Bu durumda ölçüm şöyle:
  - Gövde uç ve servis şemalarından geçer ve yaklaşık 1,4 MB'tır.
  - Türkçe metinde (harf başına iki bayt) bunun yarısından azdır.
  - Öteki büyük gövdeler ürünün altında kalır: blog yazısı ve sabit sayfa (100 bin harf), yasal metin (60 bin harf), kategori sıralaması (10 bin kimlik, yaklaşık 390 KB).
  - Toplu düzenlemenin uygulaması da sınırın altındadır: bir sayfa ürün (100) ve her birinde en çok birleşimin görülen değerleri, yaklaşık 1,1 MB. Şeması görülen değerlerin anahtarını kimlik olarak değil 36 harflik metin olarak alır; ekranın göndermediği, harfleri en çok yer tutan anahtarlarla gövde sınırı aşabilir ve reddedilir.
- 2 MB, en kötü gerçek gövdenin üstünde pay bırakır. Kutunun belleği için de küçüktür: 1 GB'lık kutuda (karar 0165) istek sınırıyla birlikte aynı anda gelen onlarca istek bile belleği doldurmaz.
- Yeni hata kodunun nedeni şu: `dogrulama` bir alanın hatası gibi görünür, sınırı aşan istek ise bütün gövdenin hatasıdır. HTTP'nin kendi kodu (413) da ön kapıyla aynı olur.
- Ön kapının 413'ü zarflıdır, çünkü ekran kapının zarfını bekler. Zarfsız 413 de aynı koda çevrilir: zarfın kurulamadığı bir yol kalırsa ekran yine doğru metni gösterir.

## Düşünülen diğer yollar

- **Sınırı 1 MB koymak:** Seçilmedi. En kötü gerçek ürün gövdesi (1,4 MB) reddedilirdi.
- **Sınırı ucun tanımında, uç başına koymak:** Seçilmedi. Bugün her uç aynı genel sınırla güvende. Uç başına değer, ölçülmesi gereken onlarca sınır demek. Ön kapı da yolun hangi uca gittiğini bilmez.
- **Sınırı yalnız ön kapıda tutmak:** Seçilmedi (karar 0165'teki neden). Yerel ortamda ve kontrol hattında ön kapı yoktur, kalıba uymayan yazılış sınırın dışında kalırdı.
- **Metni her ekranın kendi eşlemesine yazmak:** Seçilmedi. Doksana yakın form var, bir kod her ekranda aynı anlamı taşıyor. Ortak eşlemeyi kullanmayan formlar genel "kaydedilemedi" metnini gösterir. Bu formların gerçek gövdesi sınırın çok altındadır.

## Sonuçları

- Ölçüm testi ürün ekranının en büyük gövdesini şemalardan geçirir. Sınırın onun altına inmesi testte kırmızıdır. Bir şema sınırı büyütülünce (uzun açıklama, özellik sayısı, birleşim sayısı) ölçüm yeniden yapılır. Sınırı aşan bir şema test yalnız ürünü ve öteki dört büyük gövdeyi ölçtüğü için yakalanmayabilir; yeni bir büyük uç yalnız disiplindir.
- Gerçek Caddy (2.10.2) ile yerelde, sitenin üretilen satırıyla bir kez ölçüldü:
  - Sınırda gövde geçti. Bir bayt fazlası ve uzunluk bildirmeyen gövde 413 ve zarf aldı; kapı dışındaki yol zarfsız 413 aldı.
  - Yükleme yolu (kodlanmış ve çift eğik çizgili yazılışı da) genel sınırı aşan ama dosya sınırının altındaki gövdeyi geçirdi.
  - Büyük harfli yükleme yolu genel sınırı aldı. Bu yolda uç yoktur, kapı yine sınırlar.
  - Bu ölçüm testte yoktur. Testte site satırının ayarı denetlenir (`komutlar/testler/on-kapi.test.ts`).
- Next.js'in ara katmanı sınırı aşan gövdeyi reddetmez, keser ve günlüğe uyarı yazar. Sınırın Next.js'in kendi kodundan bu yolla uygulandığı okundu; çalışan sunucuda ayrıca ölçülmedi. Ayarın değeri testte (`govde-siniri.test.ts`).
- Sunucudaki ön kapıya ilk yayında gelir; o zamana kadar yalnız kapının sınırı tutar.
- Vitrinin formları (ödeme, kayıt, yorum) sınırın çok altında gövde gönderir. Kodu ayrıca karşılamaz, genel hata metnini gösterir.
- Ön kapının yükleme yolundaki 413'ü artık zarflıdır (`govde-cok-buyuk`). Panelin yüklemesi durum koduna baktığı için dosyanın `cok-buyuk` hatası değişmedi.
