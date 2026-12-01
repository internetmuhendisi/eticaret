# 0231 · Trendyol eşleştirmesinin veri ve kuralları

## Tarih

2026-12-01

## Karar

Trendyol'un kategori, özellik ve marka verisi sitede saklanır; mağaza sahibi eşleştirmeyi panelden yapar (kart 0386, karar 0228'in ürün kararlarının uygulaması).

- **Trendyol'un verisi.** Kategori ağacı her gün, markalar her hafta arka plan işiyle alınır; panel "yenile" ile kuyruğa koyar. Özellikler ve değerleri yalnız eşleştirilen kategoriler (mağaza kategorisi ya da ürüne özel) için alınır: kategori seçilince ve her gün ağacın tazelenmesinden sonra. Trendyol'da kalkan kategori, özellik, değer ve marka silinmez, `kalkma_zamani` alır; eşleştirmesi korunur, ekranda uyarı olur, kalkmış kayıt yeniden seçilemez. Geri gelirse işaret kalkar. Boş ağaç ya da boş marka listesi "beklenmeyen yanıt" sayılır, hiçbir kaydı kalkmış yapmaz.
- **Panel Trendyol'a istek göndermez (karar 0229).** Panel ve uçlar işi kuyruğa, işin yalnız türünü, girdisini ve deneme hakkını taşıyan bir ilanla koyar (`ilanlar.ts`); asıl tanım `isler.ts`'tedir, ikisinin aynı olduğu testte.
- **Ürünün Trendyol kategorisi.** Önce ürüne özel seçim; yoksa ürünün kategorilerinin eşleşmesi, eşleşmesi olmayan kategoride en yakın eşleşmiş üst kategorininki. Ürünün kategorileri farklı Trendyol kategorilerine çıkıyorsa belirsizdir: ürün gönderilemez, ürüne özel seçim ister.
- **Özellik eşleştirmesi Trendyol kategorisi başınadır.** Aynı Trendyol kategorisine bağlanan mağaza kategorileri aynı eşleştirmeyi kullanır. Karşılık ürünün seçeneği (adıyla), mağazanın özelliği ya da sabit değerdir (Trendyol'un listesinden; Trendyol izin veriyorsa kendi metni). Her özellik her kaynakla eşleşebilir (varyant özelliği de sabit değer alabilir).
- **Değer eşleşmesi.** Mağaza değerinin adı Trendyol değerininkiyle ad anahtarında (büyük küçük harf ve noktalı noktasız i ayrımsız, karar 0064) aynıysa kendiliğinden eşleşir. Ötekiler elle eşleştirilir. Özel değere izin veren özellikte eşleşmeyen değer kendi adıyla gider.
- **Gönderilemezlik.** Eksik zorunlu eşleştirmeyle de kaydedilir (karar 0228). Nedenler tek işlevdedir (`urunHazirligi`): kategori yok, belirsiz, Trendyol'da kalktı, özellikler henüz alınmadı, zorunlu özellik eşleşmedi, üründe değer yok, değer Trendyol'un listesinde yok, marka eşleşmedi, markası yok ve varsayılan marka seçilmedi. Barkod denetimi kart 0387'dedir. Yalnız zorunlu özellikler gönderimi durdurur.
- **Marka.** Marka listesi bütünüyle alınır (aramalı seçim için); markasız ürünün markası mağaza ayarıdır (`trendyolVarsayilanMarka`).
- **İzin.** `trendyol.gor` ve `trendyol.eslestir`, yalnız mağaza sahibinde (kullanıcı kararı). Eşleştirme değişiklik kaydına girer.

## Neden

- Trendyol'un verisini her ekran açılışında istemek panelin Trendyol'u beklemesi demekti (karar 0229). Kategori ağacı tek istektir, her gün alınabilir; özellikler kategori başına ayrı istek (ve değerleri sayfalı ayrı uç) olduğu için yalnız kullanılanlar alınır.
- Kalkanı silmemek: eşleştirme mağaza sahibinin emeğidir; Trendyol'un bir arızası ya da geçici değişikliği onu yok etmemeli.
- Özellik eşleştirmesi Trendyol kategorisinin özelliklerine bağlıdır: mağaza kategorisi başına yazılsaydı aynı Trendyol kategorisi için iki kez yapılırdı.
- Üst kategorinin eşleşmesine çıkmak: "Giyim" eşleşince "Giyim › Kadın" ayrıca eşleştirilmek zorunda kalmaz.

## Düşünülen diğer yollar

- Trendyol'u panelden doğrudan sorgulamak: karar 0229'a aykırı, seçilmedi.
- Bütün yaprak kategorilerin özelliklerini almak: binlerce istek, seçilmedi.
- Markayı adla tam eşleşen uçla (`by-name`) aramak: belgeye göre harf büyüklüğüne duyarlı ve tam ad ister; aramalı seçim için yetmez, seçilmedi.
- Değer eşleşmesini elle yazılan kayıtla sınırlamak: her renk ve bedenin elle eşleştirilmesi gerekirdi, seçilmedi.

## Sonuçları

- Kategori özellikleri seçimden birkaç saniye sonra gelir; pencere "alınıyor" der ve sorar. Arka plan süreci çalışmazsa gelmez (hesap bağlı değilken de).
- Marka listesi yüz binlerce satır olabilir; arama tam taramadır (sınırlı sonuç). Hız gerçek hesapla ölçülecek.
- Gerçek hesapla ölçülecekler (karar 0229'un listesine ek): özellik değerlerinin sayfa numarasının sıfırdan başladığı; marka listesinin en büyük sayfa boyutu ("bir sayfada minimum 1000" belgede belirsiz) ve sayfanın sıfırdan başladığı; deneme ortamında kategori ağacının gerçek katalog mu olduğu.
- Belgeyle 0385'in varsayımı ayrıştı: özellik listesi değer taşımaz, değerler `GET /product/categories/{id}/attributes/{özellik}/values` ucundan gelir (2026-12-01'de okundu). İstemci ve sahte Trendyol buna göre düzeldi.
- Ürüne özel kategorinin ekrandaki seçimi kart 0387'nin ürün ekranındaki Trendyol bölümüyle gelir; servisi bu karttadır.
