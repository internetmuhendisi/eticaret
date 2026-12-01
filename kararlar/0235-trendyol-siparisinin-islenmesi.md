# 0235 · Trendyol siparişinin hazırlanması, faturası, kargosu, iptali ve iadesi

## Tarih

2026-12-02

## Karar

Panele düşen Trendyol siparişi (karar 0234) panelden işlenir, Trendyol'a gerekenler bildirilir (kart 0390). Kullanıcı iki şeyi onayladı. Fatura Trendyol'a bağlantı olarak gider: bağlantı tahmin edilemez, herkese açık ve 10 yıl açıktır. Ayrıca çekirdeğe bir fatura bağlantı noktası eklenir.

- **Kural: sipariş çekirdekte hemen değişir, Trendyol'a bildirim kuyrukta bekler.** Panelin işi Trendyol'u beklemez. Bildirim `trendyol_siparis_bildirimleri` satırıdır: paket ve tür başına bir satır (hazirla, fatura, faturalandi, tedarik-edilemedi).
  - Satır işlemle aynı anda yazılır, iş kuyruğa girer. Aynı tür ikinci kez yazılmaz, tekrarsızlık satırdadır.
  - İş (`trendyol-siparis-bildirimi`, `siparis-bildirimleri.ts`) bekleyen satırları gönderir. Aynı anda tek iş çalışır: ayrı bağlantıda danışma kilidi alınır, karar 0233'teki kalıp. Zamanlı tarama her 5 dakikada kaçan satırı yeniden dener.
  - Trendyol isteği reddederse (400) satır "hata" olur, Trendyol'un metni kartta görünür. Siparişleri görenlere panel bildirimi gider (`trendyol-siparis-ret`, e-postasız). Trendyol'a ulaşılamazsa iş 9 denemeyle bekler, sonra Hatalı işler'e düşer; satır beklemede kalır.
  - Satır yeniden istenince sürümü artar. İş satırı yalnız okuduğu sürümdeyse bitirir.
  - İşin kuyruk anahtarı yoktur. Anahtar bitmiş işi de sayıyordu: bir iş bittikten sonra aynı 10 saniyede yazılan bildirim taramaya kalıyordu (testle bulundu).
- **Hazırlamaya alma.** Sipariş ayrıntısının komut çubuğunda asıl eylemdir, Trendyol'da paket yeniyken görünür. Geçmişe "hazırlamaya alındı" yazılır, durum "hazırlanıyor" kalır (sitenin siparişiyle aynı). Trendyol'a paket durumu Picking gider.
  - İzin `siparis.yonet`'tir: görevli de hazırlar.
  - Stoğu yetmemiş sipariş önce "Stoğu düzeltip hazırla" ister (`stokuTamamlaIslemde`). Kalemler `stokDus` ile, sitenin siparişiyle aynı kuralla düşer. Stok yine yetmezse hiçbir şey değişmez (`stok-yetmiyor`). Geçmişe "stok-tamamlandi" yazılır, ardından sipariş hazırlamaya alınır.
  - Stoğu yetmemiş sipariş Trendyol'da kargoya verilirse "Stok yetmedi" uyarısı ve "Bakılması gereken" işareti iptale kadar kalır: stok düşmemiştir, ürün elden gönderilmişse sitede fazla görünür (bağımsız kontrolün bulgusu). Uyarıda "Stoğu düzelttim, stoktan düş" vardır (yalnız stok düşer, sipariş hazırlanmaz ve iptal edilmez).
- **Tedarik edilemedi.** "Stok yetmedi" uyarısında ve Trendyol kartında, onay penceresiyle sorulur. İzin `siparis.iade`'dir.
  - Sipariş mağazanın iptaliyle iptal edilir: iptalin tek akışı, iade nedeni "stok-yok", kaynak yönetici, yalnız siparişin düşürdüğü stok döner.
  - Trendyol'a bütün paket satırlarıyla ve adetleriyle "tedarik edilemedi" gider. Neden kodu 500'dür (`trendyolAyari.tedarikEdilemediNedeni`): belgenin örneğindeki değer, anlamı belgede yazılı değil.
  - Kısmi tedarik yoktur.
  - Faturası Trendyol'a gitmiş (ya da yolda) paket buradan iptal edilmez (`faturalandi`): Trendyol faturalanmış paketin tedarik edilemedisini reddeder, sipariş sitede iptal olup stok geri konmuşken Trendyol'da açık kalırdı (bağımsız kontrolün bulgusu). Faturasız pakette Trendyol yine reddederse sipariş sitede iptal kalır ve ret panel bildirimiyle söylenir; geri alma yolu yoktur, mağaza sahibi Trendyol'un panelinden yürütür.
  - Paketin satırları (`trendyol_siparis_satirlari`: Trendyol'un satır numarası, kalemin sırası, adet) kurulumda ve her çekmede bir kez yazılır.
- **Fatura.** Panelin fatura kartı Trendyol siparişinde de açılır (karar 0170'in aynısı; kart 0389'un engeli kalktı). Yeni bağlantı noktası: fatura yazılınca ve kaldırılınca sipariş servisi aynı işlemde `faturaDegisti`'yi çağırır (`cekirdek/eklentiler/fatura-kancalari.ts`). Kanca değişikliği reddedebilir.
  - Dosyalı Trendyol faturasında kanca belirteci yazar: 32 rastgele bayt (`trendyol_fatura_baglantilari`). Bildirim satırı da yazılır.
  - İş sırayla şunları yapar:
    1. Paket hâlâ yeniyse Picking gönderir. Reddi bağlantıyı durdurmaz, satırın notu olur.
    2. Bağlantıyı gönderir: `<site adresi>/kapi/herkese-acik/trendyol-fatura?b=<belirteç>`. Trendyol'un 409'u (bağlantı zaten var) gönderilmiş sayılır.
    3. Bağlantı gidince "faturalandi" satırı yazılır. Bu satır paketi Invoiced yapar; fatura numarası Trendyol'un biçimindeyse (`trendyolFaturaNumarasiMi`) onunla gider.
  - Invoiced ayrı satırdır: ulaşılamazsa kendi satırı bekler, yeniden denenir. Reddi kendi satırının hatası ve bildirimi olur; bağlantı gitmiştir, Trendyol'un panelinden düzeltilir (bağımsız kontrolün bulgusu: tek satırda ağ hatasıyla kayboluyordu).
  - Bağlantı gönderilirken satır "gonderiliyor"dur. Kanca bu durumda da faturanın değişmesini reddeder: bağlantı yoldayken fatura kaldırılsa bağlantı 404 verirdi (bağımsız kontrolün bulgusu). Süreç bağlantı yoldayken ölürse sonraki iş (danışma kilidini almıştır) satırı beklemeye döndürür; yeniden gönderim Trendyol'da bağlantı varsa 409 alır, gönderilmiş sayılır.
  - Faturası yazılmış pakete "Hazırlamaya al" sunulmaz, basılsa da ayrı Picking yazılmaz: fatura Picking'i kendisi gönderir, Invoiced'tan sonra giden Picking reddedilirdi.
  - Bağlantı gönderildikten sonra fatura değiştirilemez ve kaldırılamaz (`fatura-kanala-gonderildi`): Trendyol'da bağlantıyı silen uç yoktur. Panel düzenle ve kaldır düğmelerini göstermez, nedenini yazar (`faturaKilitliMi`, fatura bağlantı noktası). Gönderilmeden kaldırılan ya da dosyasız yazılan faturada bekleyen satır silinir.
  - Uç (`trendyolFaturaUcu`) belirteçten siparişin bugünkü faturasını indirilecek PDF olarak verir: `private, no-store`, ekli dosya. Eklenti kapalıyken de açıktır, tema demosunda kapalıdır. Kişisel veri temizliği dosyayı ayırınca bulunamadı verir.
  - Müşteriye sitenin e-postası gitmez: kutu yoktur, fatura kartı "Satış kanalına bağlantı olarak gider" yazar.
- **Kargo ve teslim Trendyol'dan gelir.** Panelin kargo formu bu siparişte açılmaz (karar 0234'ün kuralı sürer).
  - Çekme Trendyol'un paket durumunu siparişe yansıtır (`kanalSiparisi.durumIlerlet`):
    - Shipped, UnDelivered ve AtCollectionPoint "kargoda" olur. Kargo firması, takip numarası ve takip adresi Trendyol'dandır; adres yalnız https ise yazılır.
    - Delivered "teslim edildi" olur.
    - Hiç kargoya geçmeden teslim edilen paket önce kargoya, sonra teslime geçer (tetikleyici atlamaya izin vermez).
    - Geçmişe "kanalda-kargoya-verildi" ve "kanalda-teslim-edildi" yazılır.
  - Kargodaki pakette firma ya da takip numarası değişince geçmişe yeniden yazılır. Yalnız takip adresi değişince sessizce düzelir.
  - Veritabanı kargodaki siparişte firmayı zorunlu tutar. Trendyol firma adını vermediyse sipariş taşınmaz, sonraki çekmede yeniden denenir.
- **İade Trendyol'un sürecindendir.** Çekme aynı pencereyle iadeleri de okur (getClaims). Her iade kalemi `trendyol_iadeleri`'ne yazılır, Trendyol kartında durumuyla görünür.
  - Kabul edilen (Accepted, `trendyolAyari.iadeKabulDurumu`) ve henüz yapılmamış kalemler için paket başına tek işlem yapılır. Çekirdekte siparişin iadesi yazılır (`kanalSiparisi.iadeEt`, `kanalIadesiYaz`): tür iade, kaynak "kanal", neden "kanalda-iade", stoğa konur, yalnız siparişin düşürdüğü kadar. Kalemlerin iade anı aynı işlemde yazılır, iade bir kez yapılır.
  - Sipariş henüz iadeye açık değilse (teslim edilmemiş) kalem bekler, sonraki çekmede denenir.
  - Para Trendyol'da döner, tutar Trendyol'un iadesidir: sitede kaydın yöntemi "kanal"dır.
- **Ekran.** Bağlantı noktasının dönüşü üç yerdir (`siparisAyrintisiEkBolumleri`):
  - sağ sütunun başındaki bölümler;
  - komut çubuğunun eylemleri ("Hazırlamaya al");
  - "Stok yetmedi" uyarısının düğmeleri ("Trendyol'a tedarik edilemedi bildir", "Stoğu düzeltip hazırla").
  - Kart ve düğmeler siparişin izinleriyle görünür (`siparis.gor`, `siparis.yonet`, `siparis.iade`). Trendyol'un ekranlarını göremeyen görevli de siparişi işler.
  - İşlemden sonra kalkan düğmenin odağı kartın başlığına geçer (`useCizimdenSonraOdak`, karar 0182): kartta duran bir parça kartın yeni verisini bekler.
- **Gerçek hesapla ölçülecek varsayımlar:**
  - Tedarik edilemedi neden kodu 500'ün anlamı.
  - İade kaleminin "Accepted"te kabul edildiği.
  - Bir iade kaleminin bir adet olduğu.
  - Kalemin sipariş satırına `items[].orderLine.id` ile bağlandığı.
  - İadelerin tarih aralığının hangi ana göre süzüldüğü.
  - Kargodaki pakette firmanın hep dolu olduğu.
  - Picking'in Invoiced'tan önce gerektiği.
  - Bağlantının birlikte gönderilen fatura numarası ile Invoiced'ın numarasının aynı olabileceği.

## Neden

- Panelin işi Trendyol'u beklemezse Trendyol kapalıyken de mağaza siparişi hazırlar, iptal eder; bildirim sonra gider (kartın "mağaza durmasın" maddesi). Satır tabanlı tekrarsızlık, iş iki kez çalışsa da isteği bir kez gönderir.
- Fatura bağlantısı Trendyol'un tek fatura yoludur. Dosyayı Trendyol'a yüklemek ayrı bir uç ve belgesiz bir biçim isterdi. Bağlantı sitenin var olan fatura kaydını ve dosyasını kullanır.
- Kargo, teslim ve iade Trendyol'un sürecindedir. Sitede ayrı bir akış yazmak iki kayıt doğururdu, çekmenin yansıtması tek kaynağı korur.
- Bağlantı noktası olmadan çekirdeğin fatura servisi Trendyol'u tanımak zorunda kalırdı (değişmez kural 1).

## Düşünülen diğer yollar

- **Bildirimi panelin isteğinde doğrudan Trendyol'a göndermek:** Trendyol yavaşken ya da kapalıyken panel beklerdi, karar 0229'a aykırı.
- **Faturayı Trendyol'a dosya olarak yüklemek:** belgede yalnız bağlantı ucu yazılı. Seçilmedi.
- **Fatura bağlantısını oturumlu ya da süreli yapmak:** Trendyol 10 yıl açık ister, müşteri giriş yapmadan açar. Kullanıcı herkese açık, tahmin edilemez bağlantıyı seçti.
- **Kısmi tedarik edilemedi (satır satır):** panelde satır seçimi ve kısmi iptal isterdi. Bugün sipariş bütünüyle iptal edilir. Kısmi tedarik gerekirse ayrı karttır.
- **Stoğu yetmemiş siparişte Trendyol'a kendiliğinden "tedarik edilemedi":** karar 0234'te reddedildi, mağaza sahibinin kararı.

## Sonuçları

- Kanal siparişinde fatura panelden yazılır. Trendyol'a gittikten sonra düzeltmesi Trendyol'un panelindedir.
- Trendyol siparişinin "Hazırlanıyor"dan çıkması artık Trendyol'un kargo durumuyla olur. Kargo firması gelmeyen paket, firma gelene kadar "hazırlanıyor"da kalır.
- Fatura bağlantısının ucu herkese açıktır: belirteci bilen faturayı indirir. Belirteç 256 bitlik rastgele değerdir, yalnız Trendyol'a gider.
- Trendyol'un iadesi sitenin raporlarında tamamlandığı günde iade olarak sayılır (karar 0195).
- Bildirimin satırları ve iade kalemleri silinmez. Kişisel veri taşımazlar, yalnız Trendyol'un numaralarını tutarlar.
