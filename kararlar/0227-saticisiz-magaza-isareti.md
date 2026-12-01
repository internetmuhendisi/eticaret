# 0227 · Satıcısız mağaza işareti

## Tarih

2026-12-01

## Karar

Kullanıcı kararıyla sitenin kimliğine `saticisiz` işareti girdi (`cekirdek/ayar-semasi/kimlik.ts`). Yazılmamışsa kapalıdır, yalnız gerçek mağazada yazılabilir.

- Satıcısız mağaza, gerçek mağaza gibi kurulup satışa açılan ama gerçek bir satıcısı olmayan sitedir. Kullanıcı buna "örnek mağaza" der. İlki Toprak Atölye'dir (kart 0375): satıcı bilgileri uydurmadır, gerçek para geçmez.
- Kodda "örnek mağaza" adı kullanılmaz: projenin ilk demo sitesinin adı Örnek Mağaza'dır, çekirdekte site adı taraması (`site-adi-yok.test.ts`) ikisini ayırt edemez ve okuyan da karıştırır.
- Açılış kontrolü (karar 0224) satıcısız mağazada:
  - Yurt dışı aktarım belgeleri ve hukukçu onayı maddesini uygulamaz: "UYGULANMAZ" yazar, geçmiş sayar, son satırda kaç maddenin uygulanmadığını söyler.
  - Arama motoru maddesini ters yönde ölçer: site arama motorlarına kapalı olmalıdır, açıksa kırmızıdır. Site haritası ölçülmez (kapalı sitede bulunamaz).
  - Öteki maddeleri (örnek ürün, ödeme ve kargo, mağaza sahibinin hesabı, yedek, e-posta, asıl adres) aynen ölçer.
- Çekirdek 0.85.0 oldu (karar 0205): kimlik şeması görüntüye girer.

## Neden

- Uydurma satıcı bilgileriyle arama motorlarına açılmak bu bilgileri gerçekmiş gibi dizine sokar. Kullanıcı 2026-11-30'da kapalı kalmasına karar verdi; ters ölçüm bu kararı kontrolle korur. İlk hâlinde madde yalnız atlanıyordu, bağımsız kontrol kararın gerekçesinin ölçülmediğini buldu.
- Gerçek satıcı olmayınca hukukçu onayı ve aktarım belgeleri anlamsızdır.
- Kontrol değişmeseydi satıcısız mağaza hiçbir zaman yeşil olamaz, teslim tarifi bu sitede sınanamazdı.
- İşaret kimliktedir: sitenin türü (`tur`) ve teslim durumu (`teslimDurumu`) gibi altyapı sahibinin beyanıdır, çalışan uygulamanın davranışını değiştirmez. Bu yüzden ayar şemasına (`ayarlar.json`) konmadı.

## Düşünülen diğer yollar

- **İki madde kırmızı kalsın, kartta gerekçesiyle yazılsın:** Kullanıcı seçmedi. Kontrol tek bakışta "hazır" diyemezdi.
- **Uydurma bilgilerle arama motorlarına açmak:** Kullanıcı seçmedi. Beyan maddesi yine kırmızı kalırdı.
- **Beyanlarda "gerekmez"i yeşil saymak:** Seçilmedi. Gerçek mağazada da hukukçu onayını atlamanın yolunu açardı.
- **Yeni site türü (`tur: "saticisiz"`):** Seçilmedi. Demo sitenin davranışları (satışta sayılmama) türe bağlıdır. Satıcısız mağaza ise bütün davranışlarıyla gerçek mağazadır.
- **Arama motoru maddesini satıcısız mağazada atlamak:** İlk hâli buydu, yukarıdaki nedenle değişti.

## Sonuçları

- Şema katı olduğu için işaretli kimlik 0.85.0'dan eski çekirdekte geçersizdir. İşaretli site 0.85.0 ve sonrasıyla yayınlanır. Toprak Atölye'nin kimliği 0.85.0'dır, sunucuda 0.84.0 çalışır; site kart 0375'te yeniden yayınlanır.
- Açılış kontrolü bilgisayardaki site klasörünü okur, işaret yayın beklemeden etkilidir.
- Gerçek bir satıcısı olan mağazanın kimliğine işaret yazılırsa beyanlar atlanır. Bunu engelleyen kontrol yoktur, yalnız disiplindir; kontrolün çıktısı uygulanmayan maddeyi ve sayısını açıkça yazar.
- Yeni site kurma komutu işareti sormaz, işaret kimliğe elle yazılır.
- Satıcısız mağazanın vitrinde bunu söylemesi bu işaretle gelmez, panelden duyuru şeridiyle yapılır (kart 0375).
