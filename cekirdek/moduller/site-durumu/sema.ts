// Sitenin durum ucunun cevabı (kart 0399, karar 0012 ve 0239). Site ile sahip paneli bu dosyayı paylaşır; sahip paneli
// farklı çekirdek sürümlerindeki sitelere sorar. Kural: alan eklenebilir, kaldırılamaz, adı ve türü değişmez.
// Eklenen alan isteğe bağlıdır (eski site onu göndermez) ve biçimin sürümü (`biçim`) artar. Okuyan taraf tanımadığı
// alanı yok sayar (gevşek nesne): yeni sitenin cevabı eski sahip panelini de düşürmez.
// Cevap kişisel veri taşımaz: yalnız sayı, tutar, kod ve an.
import { z } from "zod";

// Bu çekirdeğin yazdığı biçim. Okuyan, kendisinden yeni biçimi de okur (bilmediği alanları atar).
// 2 (kart 0461): destek erişimi.
export const durumBicimi = 2;

const sayi = z.number().int().nonnegative();
const an = z.iso.datetime({ offset: true });
const tutar = z.number().int();

const satisSayilari = z.looseObject({ ciro: tutar, siparis: sayi });

export const siteDurumuSemasi = z.looseObject({
  bicim: z.number().int().positive(),
  an,
  cekirdek: z.looseObject({
    surum: z.string(),
    // Çekirdeğin parmak izi (karar 0205): görüntüye yazılır; yazılmamış (yerel, eski görüntü) ise null.
    iz: z.string().nullable(),
  }),
  eklentiler: z.array(z.string()),
  satis: z.looseObject({ satista: z.boolean(), siparisAliyor: z.boolean() }),
  isler: z.looseObject({
    hatali: z.looseObject({ toplam: sayi, turler: z.record(z.string(), sayi) }),
    bekleyen: z.looseObject({ toplam: sayi, enEskiSaniye: sayi.nullable() }),
  }),
  // Tutarlar sitenin para biriminde, en küçük birimde (kuruş). Siteler arasında toplanmaz.
  siparisler: z.looseObject({
    paraBirimi: z.string(),
    bugun: satisSayilari,
    yediGun: satisSayilari,
    odemeBekleyen: sayi,
    bakilacak: sayi,
    iade: sayi,
  }),
  // Açılış kontrolünün sitedeki ölçümü (kart 0374, AcilisOlcumu): kararı okuyan verir (komutlar/acilis-kurallari.mts).
  // Okunamazsa null.
  acilis: z.unknown(),
  // Destek erişimi (kart 0461, karar 0261; biçim 2): açık mı, destek şu an panelde mi. Eski site göndermez.
  destek: z.looseObject({ acik: z.boolean(), oturumAcik: z.boolean() }).optional(),
});
export type SiteDurumu = z.infer<typeof siteDurumuSemasi>;
