// Bekçilerin kontrolleri (kart 0400, karar 0241): her biri adı, aralığı, kapsamı ve ölçtüğü şeyle tek kayıtta. Karar
// kuralları kurallar.ts'tedir, ekran ve e-posta adı metin dosyasından (sahip.bekci.kontrol.<kod>) okur. Başka hiçbir
// şeyi içe aktarmaz: sayfalar da okur.
//
// Kapsam: "site" her yayındaki sitede ayrı ölçülür; "sunucu" bir kez. Aralık kontrolün en çok kaç saniyede bir
// değerlendirildiğidir; değerlendirme yoklamayla (beş dakika) birlikte çalışır, aralığı dolmamış kontrol atlanır.

export type KontrolKapsami = "site" | "sunucu";

export type Kontrol = {
  kod: string;
  kapsam: KontrolKapsami;
  aralikSaniye: number;
  // Ne ölçtüğü (belge; ekranda adın altında).
  olctugu: string;
  // Uyarısı e-postayla gönderilmez (kart 0430): kontrol e-postanın kendisi ulaşmıyor diyorsa e-posta işe yaramaz.
  // Uyarı yalnız panelde görünür.
  bildirimsiz?: true;
};

const besDakika = 5 * 60;

export const kontroller = [
  {
    kod: "site-acik",
    kapsam: "site",
    aralikSaniye: besDakika,
    olctugu:
      "Deneme adresinin sağlık ucu ve geçerli adresin (asıl adres varsa o) durum ucu ön kapıdan cevap veriyor; çalışan sürüm etkin yayınınki.",
  },
  {
    kod: "sertifika",
    kapsam: "site",
    aralikSaniye: besDakika,
    olctugu: "Sitenin adreslerinin sertifikasının en az 14 günü var.",
  },
  {
    kod: "arama-motoru",
    kapsam: "site",
    aralikSaniye: besDakika,
    olctugu:
      "Arama motorlarına açıklık sitenin ayarıyla aynı: deneme adresi her zaman, ayarı kapalı sitenin asıl adresi de dizine kapalı (noindex) ve robots.txt'si siteyi kapatıyor (kart 0473).",
  },
  {
    kod: "yedek",
    kapsam: "site",
    aralikSaniye: besDakika,
    olctugu:
      "Son gece yedeği, dosya yedeği ve ikinci kopya başarılı ve 26 saatten yeni (sunucu denetimiyle aynı kural).",
  },
  {
    kod: "prova",
    kapsam: "site",
    aralikSaniye: 60 * 60,
    olctugu:
      "Son geri yükleme provası (prova sunucusunun ya da elle) başarılı ve 8 günden yeni (kart 0411).",
  },
  {
    kod: "kuyruk",
    kapsam: "site",
    aralikSaniye: besDakika,
    olctugu: "Arka plan kuyruğu akıyor: sırası gelmiş en eski iş 15 dakikadan eski değil.",
  },
  {
    kod: "hatali-isler",
    kapsam: "site",
    aralikSaniye: besDakika,
    olctugu: "Sitede hatalı arka plan işi yok.",
  },
  {
    kod: "eposta",
    kapsam: "site",
    aralikSaniye: besDakika,
    olctugu:
      "E-posta gidiyor: gönderimi hatalı iş yok; gerçek mağazada e-posta hizmeti ve gönderen adresi ayarlı.",
  },
  {
    kod: "hata-artisi",
    kapsam: "site",
    aralikSaniye: besDakika,
    olctugu:
      "Hata izleme aracında son bir saatin olayı ani artış değil: en az 20 olay ve önceki yedi günün saatlik ortalamasının en az 10 katıysa kırmızı (kart 0440, karar 0253).",
  },
  {
    kod: "kutular",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu:
      "Beklenen her kutu çalışıyor ve sağlıklı; tanımsız kutu yok (ön kapı, hata izleme, veritabanları, sitelerin ve sahip panelinin etkin yayını).",
  },
  {
    kod: "tarif",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu: "Sunucuda tanımsız Docker ağı yok (sahipsiz kaynak, kart 0353).",
  },
  {
    kod: "disk",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu: "Disk yüzde 85'ten az dolu (sunucu denetimiyle aynı kural).",
  },
  {
    kod: "bellek",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu: "Kullanılabilir bellek toplamın en az yüzde 10'u.",
  },
  {
    kod: "islemci",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu: "Son 15 dakikanın işlemci yükü çekirdek sayısının 1,5 katını geçmiyor.",
  },
  {
    kod: "zamanlayicilar",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu: "Gece yedeğinin zamanlayıcısı açık ve çalışıyor.",
  },
  {
    kod: "denetim",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu:
      "Haftalık denetimin raporu geldi: pazar 00.00 UTC'den 12 saat sonra o haftanın raporu yoksa kırmızı (kart 0425). Hiç rapor gelmemişse ölçülemedi.",
  },
  {
    kod: "eposta-teslimi",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu:
      "Sahip panelinin e-postaları altyapı sahibine ulaşıyor: durumu bilinen son e-posta geri dönmedi, şikâyet edilmedi, engellenmedi (kart 0430). Uyarısı yalnız panelde görünür, e-postayla gönderilmez.",
    bildirimsiz: true,
  },
  {
    kod: "bekciler",
    kapsam: "sunucu",
    aralikSaniye: besDakika,
    olctugu: "Bekçilerin toplayıcısı çalışıyor: son ölçüm 15 dakikadan eski değil.",
  },
] as const satisfies readonly Kontrol[];

export type KontrolKodu = (typeof kontroller)[number]["kod"];

export const kontrolKodlari = kontroller.map((k) => k.kod) as KontrolKodu[];

// Sunucunun kendi satırlarının yeri (raporda ve uyarıda site anahtarı yerine).
export const sunucuYeri = "sunucu";

export const bekciAyari = {
  // Uyarı art arda bu kadar "sorun" çalışmasından sonra açılır (karar 0241).
  uyariEsigi: 2,
  // Ölçümler bundan eskiyse bekçiler durmuş sayılır.
  olcumEnEskiSaniye: 15 * 60,
  // Sırası gelmiş en eski işin sınırı.
  kuyrukEnEskiSaniye: 15 * 60,
  // Son başarılı prova sınırı.
  provaEnEskiGun: 8,
  // Kullanılabilir belleğin en az oranı ve işlemci yükünün çekirdek başına sınırı.
  bellekEnAzOran: 0.1,
  yukSiniri: 1.5,
  // Hata izlemede ani artış (karar 0253): son bir saatte en az bu kadar olay ve önceki günlerin saatlik ortalamasının
  // en az bu katı. Ortalama en çok bu kadar günden hesaplanır; sayımlar bir gün fazlası saklanır.
  hataArtisiEnAzOlay: 20,
  hataArtisiKat: 10,
  hataArtisiGecmisGun: 7,
  // Raporların ve kapanan uyarıların saklama süresi.
  raporSaklamaGun: 7,
  uyariSaklamaGun: 90,
  // Gönderilemeyen bildirimin en çok kaç kez yeniden deneneceği (her çalışmada bir).
  bildirimEnCokDeneme: 288,
} as const;
