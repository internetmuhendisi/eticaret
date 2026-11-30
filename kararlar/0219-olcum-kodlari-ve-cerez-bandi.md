# 0219 · Ölçüm kodları ve çerez bandının yapısı

## Tarih

2026-11-30

## Karar

Karar 0215'in ürün kararları (alt şerit, eşit "Reddet", üç grup, 12 ay, politika değişince yeniden sorma, alt kısımdan yeniden açma) şöyle kuruldu (kart 0370):

- **Ölçüm kodu mağaza ayarıdır** (`olcumKodlari`): Google Analytics ölçüm kimliği ve Meta piksel kimliği. Panelde "Ayarlar › Çerezler ve ölçüm" ekranında yalnız kimlik girilir, serbest betik yapıştırılmaz. Kimliğin kalıbı, aracın grubu (Google Analytics ölçüm, Meta pazarlama) ve betiğin adresi `cekirdek/kayitlar/cerezler.ts` kaydındadır; aracı yükleyen kod tek dosyadadır (`cekirdek/vitrin/olcum-araclari.ts`).
- **Ölçümün yüklenebildiği yer:** yalnız sitenin kendi adresinde. Tema demosunda ve deneme adresinde (asıl adresi olmayan site ya da kutunun deneme adresinden sunduğu site) ölçüm aracı hiç yüklenmez, bant görünmez, çerez politikası araç anmaz. Kural tektir (`olcumYuklenebilirMi`, `olcumDurumu`; `cekirdek/moduller/gorunurluk/olcum.ts`).
- **Bandın site ayarı** (`cerezBandi`, altyapı sahibinin): "olcum-varken" (varsayılan) yüklenebilen bir araç varken, "acik" her zaman, "kapali" hiçbir zaman. Bant kapalıyken ziyaretçi izin veremez, araç yüklenmez.
- **Seçimin yeri:** zorunlu bir çerez (`cerez-tercihi`), bütün yollara, 12 ay; değeri çerez politikasının sürüm sırasını taşır. Sunucu sayfayı çizerken çerezi okur: seçim politikanın bugünkü sürümü için geçerli değilse bant sunucuda çizilir (ilk karede görünür, kayma yok). Betik yalnız seçimde grubuna izin varsa tarayıcıda eklenir. Sayfada yüklenmiş bir aracın izni geri alınınca aracın sitenin alanına yazdığı çerezler (`_ga…`, `_fbp`, `_fbc`) silinir ve sayfa yeniden yüklenir: site içi geçişte sayfa yenilenmediği için yüklenmiş betik başka türlü çalışmaya devam ederdi (bağımsız kontrolün bulgusu).
- **Bandın yeri:** vitrinin çerçevesinde, ekranın altında sabit konumlu, kenarlardan içeride kart (taslaktaki gibi); sayfanın sonundaki görünmez kopyası bant kadar yer açar, sayfanın sonuna inince alt kısmın son satırı bandın üstünde kalır. Telefonda "Çerez politikası" bağlantısı kendi satırındadır: yazı tipi yüklenince cümle yeniden dizilir, satır içindeki bağlantı satırdan satıra atlayıp sayfayı kaydırmış sayılıyordu (hız ölçümünde kayma 0,05'ten 0,2'ye çıkıyordu, ölçüldü). Klavyede bant sayfanın en sonundadır (alt kısımdan sonra); bant sayfayı kapatmadığı için ziyaretçi seçmeden gezebilir. Alt kısmın alt satırında "Çerez tercihleri" ayarlar penceresini açar; seçimden sonra odak ona geçer, pencere kapanınca odak onu açan düğmeye döner.
- **Bandın kodu:** bant ayrı parçadadır, React `lazy` ile ve kendi Suspense sınırıyla yalnız çizilince yüklenir; ayarlar penceresi (`cerez-ayarlari-penceresi.tsx`) ilk açılışta, aracı yükleyen ve çerezlerini silen kod yalnız gerekince iner. Metinleri vitrinin metin dosyasında değil, sunucunun verdiği bandın verisindedir (`cerez-metinleri.ts`). Bandı olmayan sitenin sayfalarına kodu gitmez.
- **Hız ölçümü:** bütün vitrin sayfaları bant görünürken ölçülür (ölçüm boyunca deneme kimlikleri). Bandın parçası sayfanın kod sınırına (305 KB, karar 0152) girmez, kendi sınırıyla ölçülür (2,5 KB; ölçülen 2,3): sayfaların kodu bandsız 293–304 KB'tır, bant eklenince en büyükleri 306–307'ye çıkıyordu. Bant yalnız ölçüm kimliği girilmiş sitede çıkan, yasal olarak gereken bir parçadır; genel sınırı yükseltmek öteki kodun büyümesini de gizlerdi.
- **Çerez politikası** şablonun 3. sürümüyle ölçüm bölümünü taşır: kullanılan araçlar ve grupları, saklama süresi ve "Çerez tercihleri" sitede yüklenebilen araçlardan dolar (`olcumCerezleri`, `olcumAraclari`, `cerezSecimSuresi`); araç yoksa "kullanmaz" der. Zorunlu çerezlerin maddeleri ve sitenin çerez adları ile tarayıcı depo anahtarları `cekirdek/kayitlar/zorunlu-cerezler.ts` kaydıyla aynıdır (test). Çekirdeğin yeni şablonu siteye kendiliğinden geçmez (karar 0217): panelin ekranı, kimlik girilmiş ve politika ölçüm bölümünü taşımıyorsa söyler.

## Neden

- Kimlik alanı serbest betikten güvenlidir: mağaza sahibinin yapıştırdığı kod vitrine çalıştırılabilir bir şey koyamaz, aracın kodu çekirdekte tek yerde denetlenir.
- Seçimin çerezde durması sunucunun bandı ilk karede çizmesini sağlar (tarayıcı deposunda dursaydı bant sonradan belirir, sayfa kayardı ya da bant bir an görünmezdi).
- Deneme adresinde ölçüm yüklenmemesi deneme ziyaretlerinin mağazanın istatistiğine karışmasını önler; adres kuralı mevcut ayarlardan çıkar, yeni bir ayar gerektirmez.
- Sabit bandın görünmez kopyası alt kısmın son satırını örtmemeyi sağlar; bant sayfanın akışında durmadığı için yüklenirken sayfayı kaydırmaz.

## Düşünülen diğer yollar

- Seçimi tarayıcı deposunda tutmak: seçilmedi; sunucu bilemez, bant ilk karede çizilemez.
- Ölçümü yalnız canlı ortamda (`SITE_ORTAMI`) yüklemek: seçilmedi; bugün yayındaki bütün siteler deneme ortamındadır, kural adrese bakınca tarayıcı testleri de aynı yolu dener.
- Google'ın ve Meta'nın hazır betik parçasını (satır içi betik) kullanmak: seçilmedi; aynı işi çekirdeğin dosyası yapar, sayfaya satır içi betik konmaz.
- Sayfanın sonunda yapışkan (sticky) şerit: seçilmedi; sayfanın akışında durduğu için yazı tipi yüklenirken kayma ölçümüne giriyordu.
- Bandı yazı tipleri yüklenince göstermek: seçilmedi; kayma düştü ama bant geç görününce kısa sayfalarda ana içerik ölçümü 5 saniyeye çıktı (bandın metni en büyük öğe oldu).
- Kod sınırını bütün sayfalar için yükseltmek: seçilmedi; bandın parçası ayrı ölçülür.
- `next/dynamic` ile tembel yükleme: seçilmedi; vitrinde ilk kullanım olduğu için kendi çalışma kodu sayfaları kod sınırının üstüne çıkarıyordu (ölçüldü: 306–307 KB).
- İzin geri alınınca araca "izin geri alındı" bildirmek (gtag consent, fbq revoke): seçilmedi; aracın davranışına bağlıdır, sayfayı yenilemek aracı kesin durdurur.
- Ayrı bir "çerez" modülü: seçilmedi; ölçüm kodu temel paketin Görünürlük satırındadır, kurallar görünürlük modülündedir.

## Sonuçları

- Sitenin çerez politikası, ölçüm kodu girilmeden önce okunmuşsa (sürüm 1 ya da 2), kimlik girildikten sonra ölçüm bölümünü taşımaz; mağaza sahibi panelde "Şablona dön" ile yeni şablonu alır ya da metni kendisi günceller. Ekran bunu söyler.
- Politika yeni sürümle yayınlanınca bütün ziyaretçilere bant yeniden çıkar.
- İzin geri alınınca sayfa bir kez yeniden yüklenir.
- Bant bütün sayfalara 2,3 KB'lık bir parça ekler (yalnız ölçüm kimliği girilmiş ve seçim yapılmamışken).
- Ödeme adımı vitrinin çerçevesinin dışındadır: orada bant ve ölçüm aracı yoktur.
- Meta'nın dönüşüm takibinin sunucu tarafı (Conversions API) yoktur (kartın sınırı).
