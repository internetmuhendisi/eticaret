# 0372 · Site haritası ve arama motorlarına açılış

## Amaç

Asıl adresin arama motorlarına açıklığı bir site ayarıdır (`aramaMotorlarinaAcik`, karar 0202) ama açık bir sitede arama motorlarına ne verildiği hiç denenmedi. Temel paketin site haritası henüz yok; teslim tarifi "site haritası gönderilir" der (`planlar/komutlar.md`).

Bölüm: Açılış (on yedinci bölüm).

## Olmazsa olmazlar

- Site haritası: yalnız vitrinde görünen ürünler (`cekirdek/moduller/urun/vitrin.ts` koşulu), kategoriler, markalar, etiketler, blog yazıları ve yayındaki sayfalar; filtreli ve arama sayfaları yok; adresler asıl adresle; son değişiklik anı. Büyük mağazada sınırı ve bölünmesi.
- `robots.txt` ve `noindex`: ayar açıkken asıl adreste site haritasını gösterir, panel, kapı, hesap, sepet ve ödeme yollarını kapatır; ayar kapalıyken ve deneme adresinde her şeyi kapatır (bugünkü kural). Ön kapı ile uygulamanın kuralı tek yerden.
- Kanonik adresler, `hreflang` gerekmez (tek dil); ürün sayfasının yapılandırılmış verisi (temel paket: "ürünün arama sonuçlarındaki bilgileri") var mı ölçülür, yoksa ayrı kart.
- Ayarı açmak ayrı onaylı bir adımdır; kapatınca arama motorları bir sonraki taramada görür.
- Kullanıcıya: Google Search Console ve Bing Webmaster'da hesabı kullanıcı açar; site doğrulaması alan adı kaydıyla (TXT) yapılır, kaydı Claude alan adı aracıyla ekler (anahtar yoktur). Site haritası oradan gönderilir.
- Gerçek veritabanıyla testler (görünmeyen ürün haritada yok, silinen kayıt çıkar); yerel ortam denemesi açık ve kapalı ayarla iki sitede ölçer.

## Sınırlar

- Ayarın kendisi Toprak Atölye için 0375'te açılır.
- Arama motoru dışındaki paylaşım önizlemesi ayrı iştir.

## Bitti sayılır

- Site haritası ve `robots.txt` kuralları testte, bozulunca kırmızı.
- Açık ve kapalı ayar yerel ortamda ölçüldü.

  Not (2026-11-30, kullanıcı kararı): yerel ortam denemesi (`aramaMotoruOlc`) bilgisayarda çalıştırılmadı, çünkü ortak yerel kutuları kapatır. Ölçüm kontrol hattının yerel ortam denemesine bırakıldı, ilk sonuç bu gönderimin hattında görülür. Açık ve kapalı ayar geliştirme sunucusunda gerçek istekle bir kez ölçüldü (karar 0222).

## Durum

bitti
