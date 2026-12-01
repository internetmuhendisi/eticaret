// Eklentilerin tek kaydı (kart 0144, karar 0117). Eklenti temel pakette olmayan özelliktir; tarifi
// eklentiler/<kod>.md dosyasında, kodu cekirdek/eklentiler/<kod>/ klasöründedir.
//
// Eklentinin kodu çekirdektedir ama hiçbir sitede kendiliğinden açılmaz: sitenin açık eklentileri altyapı sahibinin
// `eklentiler` ayarıdır (ayarlar.json), varsayılanı boş listedir. Açık olup olmadığı yalnız eklentiAcikMi ile
// sorulur (cekirdek/eklentiler/acik.ts).
export const eklentiKodlari = [
  "stoga-gelince-haber-ver",
  "kartla-odeme",
  "excel-ile-toplu-urun-islemleri",
  "trendyol-baglantisi",
] as const;
export type EklentiKodu = (typeof eklentiKodlari)[number];

// Stoğa gelince haber ver (kart 0144). Talep durumları talep tablosuna yazılır; veritabanındaki denetim
// (stok_bildirimi_talepleri_durum) bu listeyle aynıdır, bunu eklentinin servis testi denetler.
// - bekliyor: e-posta henüz gitmedi, adres saklanır.
// - gonderildi: e-posta kuyruğa girdi, adres talepten silindi (kullanıcı kararı).
export const stokBildirimiDurumlari = ["bekliyor", "gonderildi"] as const;
export type StokBildirimiDurumu = (typeof stokBildirimiDurumlari)[number];

export const stokBildirimiAyari = {
  // Bir gönderim işinin tek işlemde gönderdiği talep sayısı. Her partiden önce stok yeniden okunur: gönderim
  // sırasında stok biterse kalan talepler bekler.
  parti: 50,
  // Talep saklama süresinin sınırları (mağaza sahibinin ayarı stokBildirimiSaklamaGun).
  saklamaGunEnAz: 1,
  saklamaGunEnCok: 365,
  saklamaGunVarsayilan: 90,
  // Panelin listesinde en çok bu kadar birim görünür (en çok bekleyen önce).
  panelSiniri: 200,
  // Bekleyen talebi olup gönderilebilen birimleri arayan zamanlı taramanın aralığı (dakika). Stoğun sıfırdan
  // çıktığı anda gönderilemeyen talepler en geç bu süre sonra gider.
  taramaDakika: 60,
} as const;

// Stok bildirimleri ekranının sıralamaları (kart 0258): en çok bekleyen önce (varsayılan) ya da ilk talebi en eski
// önce; eşitlikte öteki ölçüt. Adreste durur (?sirala=en-eski-talep).
export const stokBildirimiSiralamalari = ["en-cok-bekleyen", "en-eski-talep"] as const;
export type StokBildirimiSiralamasi = (typeof stokBildirimiSiralamalari)[number];

// Kartla ödeme ve taksit (kart 0215, karar 0142). Kart ödemesinin durumları kart ödemeleri tablosuna yazılır;
// veritabanındaki denetim (kart_odemeleri_durum) bu listeyle aynıdır, bunu eklentinin servis testi denetler.
// - baslatildi: ödeme kuruluşunun formu açıldı, sonuç henüz bilinmiyor.
// - odendi: ödeme kuruluşu ödemeyi doğruladı, sipariş kuruldu.
// - basarisiz: ödeme kuruluşu ödemenin olmadığını söyledi (kart reddedildi, müşteri vazgeçti); ayırma bırakıldı.
// - iptal-edildi: ödeme alındı ama sipariş kurulamadı (stok yok), ödeme aynı gün iptal edildi (kullanıcı kararı).
export const kartOdemesiDurumlari = ["baslatildi", "odendi", "basarisiz", "iptal-edildi"] as const;
export type KartOdemesiDurumu = (typeof kartOdemesiDurumlari)[number];

// Kartla iadenin kuruluşa giden parçasının durumu (kart 0235, karar 0147): gönderilecek (yazıldı, istek gitmedi),
// tamam (kuruluş iade etti), red (kuruluş açıkça reddetti), belirsiz (yanıt gelmedi ya da okunamadı; tarama günlük
// rapordan sorar).
export const kartIadesiDurumlari = ["gonderilecek", "tamam", "red", "belirsiz"] as const;
export type KartIadesiDurumu = (typeof kartIadesiDurumlari)[number];

// Ödeme kuruluşunun ortamı (altyapı sahibinin ayarı kartlaOdemeOrtami): deneme ortamı gerçek ödeme almaz.
export const kartlaOdemeOrtamlari = ["deneme", "canli"] as const;
export type KartlaOdemeOrtami = (typeof kartlaOdemeOrtamlari)[number];

export const kartlaOdemeAyari = {
  // Mağaza sahibinin seçebileceği en çok taksit sayıları (ayar kartlaOdemeEnCokTaksit); 1 tek çekimdir.
  taksitSecenekleri: [1, 2, 3, 6, 9, 12],
  enCokTaksitVarsayilan: 12,
  // Ödeme kuruluşuna yapılan her çağrının zaman aşımı (milisaniye).
  zamanAsimiMs: 10_000,
  // Sonucu bilinmeyen (başlatıldı) ödemenin sonucu bu kadar dakika sonra kuruluşa sorulur: müşteri dönmediyse ve
  // bildirim gelmediyse.
  bekleyenSorguDakika: 30,
  // Bekleyen ödemeleri soran taramanın aralığı (dakika) ve bir çalışmada en çok kaç ödeme.
  taramaDakika: 15,
  taramaParti: 100,
  // Tarama bu kadar günden eski ödemeyi artık sormaz: sonucu günlük karşılaştırmada ve hata izlemede görünür.
  sormaGun: 7,
  // Günlük karşılaştırma bir önceki günü karşılaştırır; eklenti kapandıktan sonra bu kadar gün daha çalışır.
  kapandiktanSonraGun: 7,
  // Alıcının kimlik numarası sorulmaz (kullanıcı kararı): bireyselde bu yer tutucu gider.
  kimlikYerTutucu: "11111111111",
  // Yanıtı gelmeyen iade parçası (kart 0235) bu kadar dakika sonra günlük rapordan sorulur. Bu kadar gün içinde raporda
  // bulunmazsa hatası bir kez kaydedilir; parça yine "red" sayılmaz (para dönmüş olabilir), sormaGun boyunca sorulur.
  iadeSorguDakika: 30,
  iadeBulunamazsaGun: 2,
} as const;

// Excel ile toplu ürün işlemleri (kart 0315). Dışa aktarmanın ve içe aktarmanın durumları eklentinin tablolarına
// yazılır; veritabanındaki denetimler (excel_disa_aktarmalari_durum, excel_ice_aktarmalari_durum,
// excel_ice_aktarma_satirlari_sonuc) bu listelerle aynıdır, bunu eklentinin servis testi denetler.
// - Dışa aktarma: hazirlaniyor (iş dosyayı yazıyor), hazir (dosya indirilebilir), hatali (dosya yazılamadı).
// - İçe aktarma: denetleniyor (satırlar okunuyor), onizleme (sonuç onay bekliyor), uygulaniyor, bitti, vazgecildi
//   (yönetici vazgeçti ya da yeni dosya yükledi), okunamadi (dosya .xlsx değil, sınırı aşıyor ya da sütunları
//   tanınmadı; nedeni kayıtta).
// - Satırın sonucu: ekle (yeni ürün ya da birleşim), degistir, ayni (değişmeyecek), hatali.
export const excelDisaAktarmaDurumlari = ["hazirlaniyor", "hazir", "hatali"] as const;
export type ExcelDisaAktarmaDurumu = (typeof excelDisaAktarmaDurumlari)[number];
export const excelIceAktarmaDurumlari = [
  "denetleniyor",
  "onizleme",
  "uygulaniyor",
  "bitti",
  "vazgecildi",
  "okunamadi",
] as const;
export type ExcelIceAktarmaDurumu = (typeof excelIceAktarmaDurumlari)[number];
export const excelSatirSonuclari = ["ekle", "degistir", "ayni", "hatali"] as const;
export type ExcelSatirSonucu = (typeof excelSatirSonuclari)[number];

export const excelAyari = {
  // Bir dosyanın satır sınırı (altyapı sahibinin ayarı excelSatirSiniri): varsayılan ve izin verilen aralık.
  satirSiniriVarsayilan: 5000,
  satirSiniriEnAz: 100,
  satirSiniriEnCok: 50_000,
  // Yüklenen dosyanın en çok boyutu (dosya yükleme sınırı) ve açılmış hâlinin en çok boyutu (sıkıştırma bombası).
  enCokBayt: 10 * 1024 * 1024,
  acilmisEnCokBayt: 100 * 1024 * 1024,
  // Bir hücrenin en çok uzunluğu (en uzun alan ürünün adıdır, 200; kategori yolları ve özellikler daha uzun olabilir).
  hucreEnCok: 2000,
  // Bir arka plan işinin işlediği ürün sayısı; iş bitince sonraki parti kuyruğa girer (iş süresi 300 saniye).
  parti: 100,
  // Dışa aktarma kaydı (indirildiği andaki değerler ve dosya) ve içe aktarma kaydı bu kadar gün saklanır.
  saklamaGun: 30,
  // Önizlemede ekrana gönderilen en çok hatalı ve değişecek satır; tamamı dosyanın kaydındadır.
  onizlemeSatiri: 200,
  // Bu kadar dakikadır ilerlemeyen iş (eklenti kapalıydı, süreç durdu) zamanlı taramayla yeniden kuyruğa girer.
  taramaDakika: 10,
} as const;

// Trendyol bağlantısı (kart 0385, karar 0228). Trendyol'un ortamı altyapı sahibinin ayarıdır (trendyolOrtami): deneme
// ortamı Trendyol'un ayrı deneme hesabıyla ve IP izniyle çalışır, gerçek ortam mağazanın satıcı hesabıyla.
export const trendyolOrtamlari = ["deneme", "canli"] as const;
export type TrendyolOrtami = (typeof trendyolOrtamlari)[number];

// Trendyol isteğinin hata türleri (trendyol.ts). Bağlantı durumu tablosundaki denetim
// (trendyol_baglanti_durumu_hata_turu) bu listeyle aynıdır, bunu eklentinin servis testi denetler.
// - ulasilamadi: bağlantı kurulamadı ya da zaman aşımı; ya da az önce ulaşılamadığı için istek hiç gönderilmedi.
// - yetki: 401 ya da 403 (yanlış satıcı bilgisi ya da eksik User-Agent).
// - sinir: 429, Trendyol'un istek sınırı.
// - istek: 400 ya da 404, isteğin kendisi hatalı; yeniden denemek düzeltmez.
// - sunucu: 500 ve üstü (deneme ortamında sunucunun IP izni yokken 503 de).
// - yanit: yanıt okunamadı ya da beklenen biçimde değil.
export const trendyolHataTurleri = [
  "ulasilamadi",
  "yetki",
  "sinir",
  "istek",
  "sunucu",
  "yanit",
] as const;
export type TrendyolHataTuru = (typeof trendyolHataTurleri)[number];

export const trendyolAyari = {
  // Trendyol'a yapılan her isteğin zaman aşımı (milisaniye).
  zamanAsimiMs: 15_000,
  // Belge: uç başına 10 saniyede en çok 50 istek, fazlası 429. Süreç payla 45'te bekler.
  sinirPencereMs: 10_000,
  sinirIstek: 45,
  // Trendyol'a ulaşılamayınca sonraki istekler bu süre boyunca ağa hiç çıkmadan "ulaşılamadı" alır: kuyruk işleri tek
  // tek çalıştığı için her Trendyol işi zaman aşımını bekleseydi öteki işler (e-posta) gecikirdi.
  kesintiBeklemeMs: 60_000,
  // Trendyol'a giden işlerin deneme hakkı: ilk bekleme 60 saniye, her seferinde iki katı, en çok 1 saat (kuyruğun
  // ayarı); 9 deneme yaklaşık 3 saat sürer. Hakkı biten iş hatalı işler listesine düşer (kart 0059).
  enCokDeneme: 9,
  // Bağlantı yoklamasının aralığı (dakika).
  yoklamaDakika: 15,
  // User-Agent'taki entegratör adı (belge: kendi yazılımı olan satıcı için "SelfIntegration").
  entegratorAdi: "SelfIntegration",
  // Trendyol'un verisinin tazelenmesi (dakika, kart 0386): kategori ağacı ve eşleştirilen kategorilerin özellikleri her
  // gün, markalar her hafta (belge kategori ağacı için haftalık önerir; ağaç tek istek olduğu için her gün alınır).
  kategoriTazelemeDakika: 24 * 60,
  markaTazelemeDakika: 7 * 24 * 60,
  // Panelin aramalı seçimlerinde en çok sonuç.
  aramaSonucu: 50,
  // Ürün gönderiminin taraması (kart 0387): toplu isteklerin sonucu, onay ve ret, ürün değişiklikleri (dakika).
  urunTaramasiDakika: 5,
  // Ürün değişikliğinin işi bu kadar saniye sonra çalışır: art arda kaydedilen değişiklikler tek istekte gider.
  degisiklikGecikmeSaniye: 30,
  // Toplu isteğin sonucu Trendyol'da 4 saat görülür (belge); sonucu bu sürede alınamayan ürün eşitleme hatasıdır.
  topluSonucSaat: 4,
  // Onaylı ürünler listesinde sayfa en çok 100, onaysızlarda 1000 (belge).
  onayliSayfa: 100,
  onaysizSayfa: 1000,
  // Belge: ad en çok 100, açıklama en çok 30.000 harf, en çok 8 görsel, barkod ve ana kod en çok 40 harf.
  adEnCok: 100,
  aciklamaEnCok: 30_000,
  gorselEnCok: 8,
  barkodEnCok: 40,
  // Desi: hacim (santimetreküp) / 3000; ağırlıkla karşılaştırılır (kilogram), büyüğü gider, en az 1.
  desiBoleni: 3000,
  // Stok ve fiyat eşitlemesi (kart 0388, karar 0233). Değişikliğin işi bu kadar saniye sonra çalışır: art arda gelen
  // değişiklikler tek istekte gider (son değer kazanır); kısa tutulur, son ürün Trendyol'da da hemen tükensin.
  stokGecikmeSaniye: 10,
  // Zamanlı tarama (dakika): kaçan değişiklik, süresi dolan ayırma, zamanlı indirimin başlaması ve bitmesi, ayar
  // değişikliği (fiyat farkı, gizli stok, vergi) sitedeki değerle son gönderilen karşılaştırılarak bulunur.
  stokTaramasiDakika: 5,
  // Bir taramada en çok bu kadar birim karşılaştırılır (en uzun süredir bakılmayan önce).
  stokTaramaSiniri: 2000,
  // Belge: aynı stok ve fiyat isteği 15 dakika içinde tekrarlanamaz.
  stokTekrarDakika: 15,
  // Siparişlerin çekilmesi (kart 0389, karar 0234): zamanlı çekmenin aralığı (dakika). Pencere son başarılı çekmenin
  // sonundan örtüşme kadar önce başlar (paketin değişme anıyla gecikerek görünen paket kaçmasın); ilk çekme ve uzun
  // kesintiden sonraki çekme en çok geriGun gün geriye bakar (belge: aralık en çok iki hafta).
  siparisCekmeDakika: 5,
  // Günde bir geniş tarama bütün geri pencereyi (siparisGeriGun) okur (kart 0389, bağımsız kontrolün bulgusu).
  siparisOrtusmeDakika: 60,
  siparisIlkCekmeSaat: 24,
  siparisGeriGun: 14,
  // Trendyol'un paket durumları (belge): Awaiting ödemesi onaylanmamış pakettir, işlenmez (Created olunca kurulur);
  // iptal durumlarında sipariş iptal edilir, hiç kurulmamışsa kurulmaz.
  siparisKurulmayanDurumlar: ["Awaiting"],
  siparisIptalDurumlari: ["Cancelled", "UnSupplied"],
  // Trendyol'da kargoya verilmiş ve teslim edilmiş paket durumları (kart 0390): sipariş "kargoda" ve "teslim edildi"
  // olur. UnDelivered (teslim edilemedi) ve AtCollectionPoint (teslim noktasında) kargoda sayılır.
  siparisKargoDurumlari: ["Shipped", "UnDelivered", "AtCollectionPoint"],
  siparisTeslimDurumlari: ["Delivered"],
  // Tedarik edilemedi bildiriminin neden kodu: belgede yalnız sayılar var (500, 501, 502, 504, 505, 506), anlamları
  // yazılı değil; belgenin kendi örneğindeki 500 kullanılır (gerçek hesapla ölçülecek, karar 0235).
  tedarikEdilemediNedeni: 500,
  // Trendyol'un iade kaleminin kabul edilmiş durumu (belgede anlamı yazılı değil, karar 0235).
  iadeKabulDurumu: "Accepted",
} as const;

// Trendyol'un paket durumları (belge; panelde adlarıyla, metin yonetim.trendyol.paketDurumu.<durum>). Listede olmayan
// durum Trendyol'un yazdığı gibi görünür.
export const trendyolPaketDurumlari = [
  "Awaiting",
  "Created",
  "Picking",
  "Invoiced",
  "Shipped",
  "Delivered",
  "UnDelivered",
  "Returned",
  "Cancelled",
  "UnSupplied",
] as const;

// Trendyol'a giden sipariş bildirimleri (kart 0390, karar 0235). trendyol_siparis_bildirimleri_tur denetimi bu
// listeyle aynıdır (servis testi). hazirla: Picking; fatura: fatura bağlantısı ve Invoiced; tedarik-edilemedi:
// unsupplied.
// faturalandi: bağlantı gittikten sonra paketin Invoiced olması, ayrı satır (bağlantıdan bağımsız yeniden denenir).
export const trendyolSiparisBildirimTurleri = [
  "hazirla",
  "fatura",
  "faturalandi",
  "tedarik-edilemedi",
] as const;
// gonderiliyor: fatura bağlantısı gönderilirken (iş satırı tutar; fatura bu sırada değişmez).
export const trendyolSiparisBildirimDurumlari = [
  "bekliyor",
  "gonderiliyor",
  "gonderildi",
  "hata",
] as const;
export type TrendyolSiparisBildirimTuru = (typeof trendyolSiparisBildirimTurleri)[number];

// Trendyol paketinin siparişe çevrilemediği nedenler (kart 0389). trendyol_siparisleri_hata denetimi bu listeyle
// aynıdır (servis testi denetler). barkod-yok: bir kalemin barkodu sitenin hiçbir biriminde yok; para-birimi: paketin
// para birimi sitenin para birimi değil; kalem-yok: pakette kalem yok; kurulamadi: beklenmeyen hata (geçersiz adet ya
// da tutar, veritabanı hatası), ayrıntısı hata kaydındadır.
export const trendyolSiparisHatalari = [
  "barkod-yok",
  "para-birimi",
  "kalem-yok",
  "kurulamadi",
] as const;
export type TrendyolSiparisHatasi = (typeof trendyolSiparisHatalari)[number];

// Ürünün Trendyol durumu (kart 0387, karar 0232). "gonderilmedi" satırı olmayan üründür, veritabanına yazılmaz;
// öteki durumlar trendyol_urunleri.durum'dadır (veritabanı denetimi bu listeyle aynıdır, servis testi denetler).
// - gonderiliyor: gönderim, güncelleme ya da satıştan kaldırma istendi ya da Trendyol'da işleniyor.
// - onay-bekliyor: Trendyol ürünü aldı, onaylanmasını bekliyor.
// - satista: onaylandı ve satışta.
// - reddedildi: Trendyol reddetti; nedeni Trendyol'un metniyle.
// - esitleme-hatasi: Trendyol isteği kabul etmedi ya da sonucu alınamadı; nedeni Trendyol'un metniyle.
// - satistan-kaldirildi: Trendyol'da arşivde (satıştan kalktı).
export const trendyolUrunDurumlari = [
  "gonderiliyor",
  "onay-bekliyor",
  "satista",
  "reddedildi",
  "esitleme-hatasi",
  "satistan-kaldirildi",
] as const;
export type TrendyolUrunDurumu = (typeof trendyolUrunDurumlari)[number];
// Ürünler listesinin Trendyol süzgeci: durumlar, hiç gönderilmemiş ve gönderilemeyen (eksiği olan, gönderilmemiş).
export const trendyolUrunSuzgeci = [
  "satista",
  "onay-bekliyor",
  "reddedildi",
  "gonderilemez",
  "gonderilmedi",
  "esitleme-hatasi",
  "gonderiliyor",
  "satistan-kaldirildi",
] as const;
export type TrendyolUrunSuzgeci = (typeof trendyolUrunSuzgeci)[number];
// Bekleyen işlem: gönderilecek (oluşturma ya da güncelleme), satıştan kaldırılacak. Veritabanı denetimi aynıdır.
export const trendyolUrunIslemleri = ["gonder", "kaldir"] as const;
export type TrendyolUrunIslemi = (typeof trendyolUrunIslemleri)[number];
// Toplu isteğin türü: ürün oluşturma, onaysız ürünün güncellenmesi, onaylı ürünün içeriği, arşiv durumu.
export const trendyolTopluIstekTurleri = ["olustur", "onaysiz", "icerik", "arsiv"] as const;
export type TrendyolTopluIstekTuru = (typeof trendyolTopluIstekTurleri)[number];

// Stok ve fiyat değişikliğinin izinin türü (kart 0388); veritabanı denetimi kayıtla aynıdır (servis testi).
export const trendyolStokFiyatTurleri = ["stok", "fiyat"] as const;
export type TrendyolStokFiyatTuru = (typeof trendyolStokFiyatTurleri)[number];

// Trendyol özelliğinin mağazadaki karşılığının kaynağı (kart 0386); veritabanı denetimi kayıtla aynıdır (servis testi).
export const trendyolOzellikKaynaklari = ["secenek", "ozellik", "sabit"] as const;
export type TrendyolOzellikKaynagi = (typeof trendyolOzellikKaynaklari)[number];
