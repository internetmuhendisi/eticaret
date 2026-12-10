# 0270 · Arama motorlarına kapalı site uygulamada da kapalıdır

## Tarih

2026-12-10

## Karar

Ayarı kapalı sitenin (karar 0222, `aramaMotorunaAcikMi`) her yanıtı `X-Robots-Tag: noindex, nofollow` başlığını uygulamanın ara katmanından da alır (kart 0473). Sunucudaki ön kapı aynı başlığı yazmaya devam eder (ikinci katman). Müşterinin hesabına giden sayfalar (giriş, kayıt, şifre) sitenin ayarından bağımsız noindex yazar.

Vitrinin her sayfa türünün beklentisi (ayara bağlı ya da her zaman kapalı) ve bir adresin açıklık kuralı tek dosyadadır (`cekirdek/moduller/gorunurluk/dizin.ts`). Tarayıcı testleri kapalı siteyi, yerel ortam denemesi açık siteyi, sunucu denetimi ve bekçinin "Arama motorları" kontrolü sunucudaki deneme ve asıl adresi aynı kuralla ölçer. Kapalı site açık görünürse bekçi uyarı açar; olayın türü "Bir koruma çalışmıyor"dur.

## Neden

- Kapalılık yalnız ön kapıya bağlıydı. Ön kapının satırı her yayında yeniden üretilir; bir hata ya da elle yapılan bir değişiklik bütün sayfaları dizine açabilirdi ve bunu hiçbir ölçüm sürekli görmüyordu (sunucu denetimi yalnız asıl adresi, yalnız elle çalışınca ölçüyordu).
- Uygulamanın kendi başlığı gerçek uygulamada (ön kapısız) testle ölçülebilir; ön kapının başlığı yalnız sunucuda ölçülür.
- Ölçüm, giriş ve kayıt sayfasının açık sitede noindex yazmadığını buldu (yalnız robots.txt kapatıyordu). robots.txt taramayı keser ama başka sitelerden bağlantı verilen adres yine dizine girebilir; sayfanın kendi etiketi gerekir.

## Düşünülen diğer yollar

- **Yalnız ön kapı:** bugünkü hâl. Uygulamanın tek başına açıldığı her yer (yerel, deneme, ileride başka bir ön kapı) açık kalır, kural testle ölçülemez.
- **Her sayfanın sayfa bilgisine noindex yazmak:** sayfa başına iş, yeni sayfa türü unutulabilir; görseller ve panel kapsanmaz. Ara katmanın tek satırı hepsini kapsar.
- **Bekçinin ayrı kural yazması:** sunucu denetimiyle ayrışırdı. Kural tek dosyada, ikisi de okur.

## Sonuçları

- Ayarı kapalı sitenin her yanıtı bir başlık daha taşır; görünüm değişmez.
- Yeni bir vitrin sayfa türü `dizinBeklentisi`'ne yazılmadan ölçüm kırmızıdır: her yeni tür için "ayara bağlı mı, her zaman kapalı mı" kararı verilir.
- Bekçi her siteye beş dakikada bir iki istek daha atar (ana sayfa ve robots.txt, deneme ve asıl adres).
- Açık sitenin ölçümü yerel ortam denemesindedir; boş deneme sitesinde kataloğa bağlı türler (kategori, ürün) ölçülmez, yalnız kapalı sitede ölçülür.
