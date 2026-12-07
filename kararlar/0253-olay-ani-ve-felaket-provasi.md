# 0253 · Olay anı ve felaket provası: haber, eşik, hedefler, geçici adresler

## Tarih

2026-12-07

## Karar

Tarifler `planlar/olay-ani.md` ve `planlar/felaket-provasi.md`'dedir (kart 0439). Kullanıcı kararları:

- **Mağaza sahibine haber.**
  - Satıştaki mağazada kritik olayda (satış yapılamıyor, veri kaybı, kişisel veri açığa çıkması) 30 dakika içinde haber verilir, 2 saatte bir güncellenir, kapanınca kısa bilgi gider.
  - Yüksek önemde yalnız olay 2 saatten uzun sürerse ya da mağaza sahibinin bir şey yapması gerekiyorsa haber verilir.
  - Düşük önemde ve demo sitelerde haber verilmez.
  - Haberi Claude şablondan hazırlar, altyapı sahibi onaylayınca gider; kendiliğinden giden haber yoktur.
- **Hata izlemede ani artış.**
  - Son 1 saatte en az 20 olay ve bu, önceki 7 günün saatlik ortalamasının en az 10 katı ise kontrol "sorun" olur. Bekçinin kuralıyla iki turda "sorun" olunca uyarı açılır.
  - Satıştaki mağazada yeni sürümden sonra ilk kez görülen hata ayrıca bildirilir.
  - Ölçüm, 2026-12-07: Toprak Atölye günde 0–16, Örnek Mağaza olağan günlerde 1–10 olay.
- **Felakette hedefler.**
  - En uzun kesinti 4 saattir. İlk prova ölçer, hedef ölçüme göre ayarlanır.
  - Satıştaki mağazaların veritabanı saatte bir yedeklenir, en çok 1 saatlik veri kaybı olur (kart 0447). Demolar ve sahip paneli gece yedeğinde kalır.
- **Geçici adresler.** Provada altyapının alan adına geçici bir joker kayıt eklenir (`*.felaket.eticaretmagazasi.com`). Kayıt kendi açıklamasını taşır ve prova bitince silinir. Gerçek sertifika alınır, sertifika adımı denenir. Canlı sitelerin hiçbir kaydına dokunulmaz; alan adının kayıtları önce ve sonra okunarak ölçülür. Kayıt ekleme ve silme onaylı yapılır (karar 0202).
- **Geçici sunucu.** Ana sunucuyla aynı boydadır (cx33) ve Nürnberg'de açılır. Hetzner'in çekirdek sınırı açmadan önce ölçülür.
- **Sıklık.** İlk prova elle yapılır, sonra üç ayda bir. Prova kendiliğinden başlamaz. Bekçi "felaket provası 100 günden eski" uyarısı açar (kart 0446).
- **Hata izleme verisi.** Felakette kaybolabilir. Yeni sunucuda araç boş kurulur.

## Neden

- **Haber kuralı.** Haber kısa ve onaylı olunca mağaza sahibi yanlış alarmla boşuna korkmaz. Satışı ve veriyi etkileyen olayda da zamanında haber alır. Kişisel veri olayında mağaza sahibinin kendi bildirim yükümlülüğü vardır: veri sorumlusu odur, altyapı veri işleyendir. Hukuki doğruluk `planlar/yasal-sorular.md`'dedir.
- **Eşik.** Ölçülen olağan düzey saatte birkaç olaydır. "20 ve 10 kat" kuralı olağan dalgalanmada ve küçük denemelerde susar, bir sürümden sonraki gerçek patlamada konuşur. İki tur kuralı tek seferlik bir taramayı süzer.
- **Saatlik yedek.** Gece yedeğiyle en kötü durumda satıştaki mağazanın bir günlük siparişi kaybolur. Saatlik veritabanı yedeği bunu 1 saate indirir. Var olan yedek düzeniyle (karar 0207, 0240) yapılır, yeni araç gerektirmez.
- **Joker kayıt.** Gerçek felakette adresler yeni sunucuya çevrilir ve sertifika yeniden alınır. Bu adımın provada da denenmesi gerekir. Ayrı bir alt alandaki tek bir kayıt var olan hiçbir kaydı değiştirmez. Komut yalnız kendi açıklamasını taşıyan kayda dokunur.
- **Aynı boy.** Ölçülen süre gerçek felaketteki sunucunun süresi olur.

## Düşünülen diğer yollar

- **Mağaza sahibine her olayda haber ya da yalnız kapanınca haber.** Seçilmedi: ilki gereksiz tedirginlik yaratır, ikincisi kritik olayda geç kalır.
- **Hata izlemede yalnız sabit sayı ya da yalnız yeni hata.** Seçilmedi: sabit sayı küçük mağazada geç uyarır, yalnız yeni hata bilinen hatanın patlamasını kaçırır.
- **Gece yedeğinin sürmesi (24 saat) ya da PostgreSQL'in sürekli kaydı (birkaç dakika).** Seçilmedi: ilki satıştaki mağaza için fazla kayıp, ikincisi yeni bir araç ve prova ister.
- **Geçici adresler için dış ad hizmeti (sslip.io gibi).** Seçilmedi: dış hizmete bağımlıdır, sertifika sınırlarına takılabilir.
- **Geçici adresleri yalnız bu bilgisayardan yönlendirmek.** Önce seçildi, kullanıcı aynı gün geri döndü: sertifika adımı hiç denenmezdi.
- **Bir boy büyük geçici sunucu.** Seçilmedi: ölçülen süre gerçek sunucunun süresi olmazdı.
- **Hata izlemenin yedeklenmesi.** Seçilmedi: saklanacak ve prova edilecek bir yedek daha getirir. Önemli hatalar olay notlarında özetlidir.

## Sonuçları

- Satıştaki mağaza için yedek sayısı günde 24'e çıkar. Depo ücretinin artışı ve saklama süresi kart 0447'de ölçülür.
- Her provada altyapının alan adına bir kayıt eklenip silinir. Silinmezse sunucu denetimi yakalamalıdır (kart 0446).
- Gerçek bir felakette hata izlemenin geçmişi kaybolur.
- Prova üç ayda bir altyapı sahibinin onayını ve zamanını ister. Onay verilmezse bekçi uyarısı açık kalır.
- Haber onaylı gittiği için altyapı sahibine ulaşılamazsa haber de gecikir. Bu bilinen bir sınırdır: tek kişilik altyapıdır.
