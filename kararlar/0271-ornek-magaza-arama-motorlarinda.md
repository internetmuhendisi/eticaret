# 0271 · Örnek Mağaza arama motorlarında: şerit ve alan adı doğrulaması

## Tarih

2026-12-10

## Karar

Örnek Mağaza asıl adresinde (`demo1.eticaretmagazasi.com`, karar 0266) arama motorlarına açılır (kart 0477). Bunun için:

- Demo sitenin vitrininin ve ödeme sayfasının en üstünde "Bu mağaza bir örnektir" şeridi durur. Site ayarı `ornekMagazaSeridi`: verilmezse demo sitede açık, tema demosunda kapalı; gerçek mağazada açılamaz (site doğrulaması). Kural `cekirdek/ayar-semasi/ornek-serit.ts`'tedir.
- Search Console'un alan adı mülkü (`eticaretmagazasi.com`) kökte TXT kaydıyla doğrulanır. Kayıt alan adı aracıyla açılır (`pnpm alan-adi`): değeri `sunucu/alan-adi-dogrulamalari.json`'dadır, açıklaması `altyapi: dogrulama <hizmet> (karar 0271)`. Araç yalnız kendi açıklamasını taşıyan TXT kaydını tanır, aynı adın başka kayıtlarına (posta, başka TXT) bakmaz; dosyadan çıkarılan doğrulama kendiliğinden silinmez. Bing doğrulamayı Search Console'dan içe aktarır.
- Hesapları kullanıcı kendi iş hesabıyla açar; hesabın adresi dosyalara yazılmaz.

## Neden

- Örnek Mağaza'nın ürünleri gerçek değildir. Arama motorundan gelen ziyaretçi bunu sipariş vermeden önce, hangi sayfadan girerse girsin görmeli; ödeme sayfası vitrinin çerçevesini kullanmadığı için şerit oraya ayrıca konur.
- Alan adı mülkü bütün alt adresleri (gelecekteki demolar ve alt adresli mağazalar) tek doğrulamayla kapsar. DNS kaydı dosyaya ve uygulamaya dokunmaz, siteye yayın gerektirmez.
- TXT değeri DNS'te herkese açıktır, gizli bilgi değildir; depodaki dosya kaydın kaynağıdır ve araç onu öteki kayıtlarla aynı kuralla (önce plan, onayla yazım) yazar.

## Düşünülen diğer yollar

- **Adres mülkü ve HTML dosyası ya da meta etiketi:** her site için ayrı doğrulama ve sitenin koduna doğrulama değeri girerdi (siteye özel kod). Alan adı mülkü bunların hiçbirini istemez.
- **TXT kaydını Cloudflare panelinden elle açmak:** kaydın kaynağı depoda olmazdı, araç aynı adda bilmediği bir kayıt görürdü. Araç elle açılan kayda yine dokunmaz.
- **Şeridi yalnız ana sayfada göstermek:** arama motorundan gelen ziyaretçi çoğu kez ürün sayfasından girer.

## Sonuçları

- Örnek Mağaza'nın bütün vitrin sayfaları bir satır daha yüksektir.
- Doğrulama kaydı silinirse Search Console mülkü kaybeder; araç onu bu yüzden kendiliğinden silmez, silmek elle yapılır.
- Demo sitenin arama motorlarına açılması bir site ayarıdır (`aramaMotorlarinaAcik`); açılmadan önce asıl adres gerekir (deneme adresi her zaman kapalıdır, karar 0222).
