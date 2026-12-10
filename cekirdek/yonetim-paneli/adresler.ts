// Panelin giriş adresleri ve girişten sonra dönülecek adresin denetimi (kart 0027, karar 0042).
import { karsilamaParametresi } from "./pano/karsilama-tanim.ts";
export const panelAdresi = "/yonetim";
export const girisAdresi = `${panelAdresi}/giris`;
export const kodAdresi = `${girisAdresi}/kod`;
export const kurulumAdresi = `${girisAdresi}/kurulum`;
export const sifremiUnuttumAdresi = `${girisAdresi}/sifremi-unuttum`;
export const sifreYenileAdresi = `${girisAdresi}/sifre-yenile`;
// Ekibe davetin kabul sayfası (kart 0275): bağlantının anahtarı adresin # sonrasındadır.
export const davetKabulAdresi = `${girisAdresi}/davet`;
export const donusParametresi = "donus";
// Siparişler ve bir siparişin ayrıntısı (kart 0234); yönetici bildirimi e-postası da buraya bağlanır (kart 0241).
// Tema ve tema ayarları (kart 0260): iki sayfa birbirine bağlanır.
export const temaAdresi = `${panelAdresi}/tema`;
export const temaAyarlariAdresi = `${temaAdresi}/ayarlar`;
// Demolar (kart 0348): demo içe aktarmanın bildirimi buraya bağlanır.
export const demolarAdresi = `${panelAdresi}/demolar`;
// Hatalı arka plan işleri (kart 0059).
export const hataliIslerAdresi = `${panelAdresi}/hatali-isler`;
// Bir içe aktarmanın sonucu: ekran o içe aktarmanın sonucunu ya da hatasını gösterir.
export const demoSonucuParametresi = "sonuc";
export const demoSonucuAdresi = (kimlik: string): string =>
  `${demolarAdresi}?${demoSonucuParametresi}=${encodeURIComponent(kimlik)}`;
export const siparislerAdresi = `${panelAdresi}/siparisler`;
export const siparisAyrintisiAdresi = (numara: string): string =>
  `${siparislerAdresi}/ayrinti?numara=${encodeURIComponent(numara)}`;
// Sipariş fişi (kart 0270): numaralar virgülle; yazdır, sayfa açılınca yazdırma penceresini getirir.
export const siparisFisiAdresi = (numaralar: readonly string[], yazdir = true): string =>
  `${siparislerAdresi}/fis?numara=${numaralar.map(encodeURIComponent).join(",")}${yazdir ? "&yazdir=1" : ""}`;

// Müşteriler (kart 0271): liste ve ayrıntı (?kimlik=).
export const musterilerAdresi = `${panelAdresi}/musteriler`;
export const musteriAyrintisiAdresi = (kimlik: string): string =>
  `${musterilerAdresi}/ayrinti?kimlik=${encodeURIComponent(kimlik)}`;

// Mağaza bilgileri (kart 0278).
export const magazaBilgileriAdresi = `${panelAdresi}/magaza-bilgileri`;
// Yasal metinler (kart 0368): liste, bir metin (?kod=) ve sürüm geçmişi (?kod=).
export const yasalMetinlerAdresi = `${panelAdresi}/yasal-metinler`;
// Çerezler ve ölçüm (kart 0370).
export const cerezlerAdresi = `${panelAdresi}/cerezler`;
export const yasalMetinAdresi = (kod: string): string =>
  `${yasalMetinlerAdresi}/metin?kod=${encodeURIComponent(kod)}`;
export const yasalSurumleriAdresi = (kod: string): string =>
  `${yasalMetinlerAdresi}/surumler?kod=${encodeURIComponent(kod)}`;

// Vergi ayarları (kart 0322).
export const vergiEkraniAdresi = `${panelAdresi}/vergi`;
// E-postalar (kart 0279): gönderen ve liste; bir e-postanın metni ?kod= ile.
export const epostalarAdresi = `${panelAdresi}/epostalar`;
export const epostaMetniAdresi = (kod: string): string =>
  `${epostalarAdresi}/metin?${new URLSearchParams({ kod })}`;

// Yorumlar (kart 0277): liste Onay bekleyen sekmesiyle açılır; yönetici bildirimi e-postası da buraya bağlanır.
export const yorumlarAdresi = `${panelAdresi}/yorumlar`;

// Ürünler listesi (kart 0262); ürün ekranı kart 0263'le gelir.
export const urunlerAdresi = `${panelAdresi}/urunler`;
// Ürün ekranı (kart 0263): yeni ürün ve var olan ürünün ekranı (kimlik adresin sorgusunda).
export const yeniUrunAdresi = `${urunlerAdresi}/yeni`;
// Excel ile toplu ürün işlemleri eklentisi (kart 0315): Ürünler listesinin sorgusu (süzgeçler) "liste" ile taşınır.
export const urunlerExcelAdresi = (listeSorgusu?: string): string =>
  listeSorgusu === undefined || listeSorgusu === ""
    ? `${urunlerAdresi}/excel`
    : `${urunlerAdresi}/excel?${new URLSearchParams({ liste: listeSorgusu })}`;
export const urunEkraniAdresi = (kimlik: string): string =>
  `${urunlerAdresi}/urun?kimlik=${encodeURIComponent(kimlik)}`;

// Kuponlar (kart 0313): liste, yeni kupon, kuponun sayfası (kullanımları; ?kimlik=, kullanımların sayfası ?sayfa=)
// ve düzenleme.
// Raporlar (kart 0317): dönem ve karşılaştırma adreste.
export const raporlarAdresi = `${panelAdresi}/raporlar`;
// Rapor sekmesi (satış varsayılandır, yazılmaz), dönem, karşılaştırma (kapalıysa yazılır), ürün raporunun sırası
// (tutar varsayılandır) ve sayfa (birden büyükse).
export const raporAdresi = ({
  donem,
  karsilastir,
  rapor = "satis",
  sirala = "tutar",
  sayfa = 1,
}: {
  donem: string;
  karsilastir: boolean;
  rapor?: string;
  sirala?: string;
  sayfa?: number;
}): string => {
  const sorgu = new URLSearchParams();
  if (rapor !== "satis") sorgu.set("rapor", rapor);
  sorgu.set("donem", donem);
  if (!karsilastir) sorgu.set("karsilastir", "0");
  if (sirala !== "tutar") sorgu.set("sirala", sirala);
  if (sayfa > 1) sorgu.set("sayfa", String(sayfa));
  return `${raporlarAdresi}?${sorgu.toString()}`;
};
export const kuponlarAdresi = `${panelAdresi}/kuponlar`;
// Trendyol bağlantısı eklentisi (kart 0386): sekmeler ayrı sayfalardır.
export const trendyolAdresi = `${panelAdresi}/trendyol`;
export const trendyolKategorileriAdresi = `${trendyolAdresi}/kategoriler`;
export const trendyolMarkalariAdresi = `${trendyolAdresi}/markalar`;
export const trendyolAyarlariAdresi = `${trendyolAdresi}/ayarlar`;
export const yeniKuponAdresi = `${kuponlarAdresi}/yeni`;
export const kuponAdresi = (kimlik: string, sayfa?: number): string =>
  `${kuponlarAdresi}/kupon?kimlik=${encodeURIComponent(kimlik)}${sayfa === undefined || sayfa <= 1 ? "" : `&sayfa=${sayfa}`}`;
export const kuponDuzenleAdresi = (kimlik: string): string =>
  `${kuponlarAdresi}/duzenle?kimlik=${encodeURIComponent(kimlik)}`;

// Blog (kart 0272): yazıların listesi, yeni yazı, yazının ekranı (kimlik adresin sorgusunda) ve blog kategorileri.
export const blogAdresi = `${panelAdresi}/blog`;
export const yeniBlogYazisiAdresi = `${blogAdresi}/yeni`;
export const blogYazisiEkraniAdresi = (kimlik: string): string =>
  `${blogAdresi}/yazi?kimlik=${encodeURIComponent(kimlik)}`;
export const blogKategorileriAdresi = `${blogAdresi}/kategoriler`;

// Sabit sayfalar (kart 0273): liste, yeni sayfa, sayfanın ekranı (kimlik adresin sorgusunda).
export const sayfalarAdresi = `${panelAdresi}/sayfalar`;
export const yeniSayfaAdresi = `${sayfalarAdresi}/yeni`;
export const sayfaEkraniAdresi = (kimlik: string): string =>
  `${sayfalarAdresi}/sayfa?kimlik=${encodeURIComponent(kimlik)}`;

// Menüler ekranı (kart 0143). Kart 0273: sayfa ekranının "Menüye ekle"si menüler ekranını öğe penceresi sayfa seçili
// açılmış olarak açar (?ekle-sayfa=<kimlik>).
export const menulerAdresi = `${panelAdresi}/menuler`;
// Kart 0472: elle yönlendirmeler ve ad değişince oluşanlar.
export const yonlendirmelerAdresi = `${panelAdresi}/yonlendirmeler`;
export const menuyeSayfaEkleParametresi = "ekle-sayfa";
export const menuyeSayfaEkleAdresi = (kimlik: string): string =>
  `${menulerAdresi}?${new URLSearchParams({ [menuyeSayfaEkleParametresi]: kimlik })}`;

// Şifreden sonraki ara adımın sayfası (kart 0028).
export const adimAdresi = (durum: "kod" | "kurulum"): string =>
  durum === "kod" ? kodAdresi : kurulumAdresi;

// Bu kök yalnız adresi çözmek içindir, hiçbir yere istek gitmez.
const cozumKoku = "http://panel.invalid";

// Girişten sonra yalnız panelin içine dönülür: başka siteye yönlendirme yapılamaz. Sahip panelinin kökü "/"dur,
// kendi adreslerini verir (kart 0398).
export const guvenliDonus = (
  deger: string | null | undefined,
  adresler: { panel: string; giris: string } = { panel: panelAdresi, giris: girisAdresi },
): string => {
  const { panel, giris } = adresler;
  if (!deger?.startsWith("/") || deger.startsWith("//") || deger.includes("\\")) return panel;
  let adres: URL;
  try {
    adres = new URL(deger, cozumKoku);
  } catch {
    return panel;
  }
  const { origin, pathname, search } = adres;
  const panelde = panel === "/" || pathname === panel || pathname.startsWith(`${panel}/`);
  const girisOncesi = pathname === giris || pathname.startsWith(`${giris}/`);
  if (origin !== cozumKoku || !panelde || girisOncesi) return panel;
  return `${pathname}${search}`;
};

// Ekip (kart 0274): kullanıcılar, roller ve kullanıcının ayrıntısı (kimlik adresin sorgusunda); yöneticinin kendi hesabı.
export const ekipAdresi = `${panelAdresi}/ekip`;
export const ekipRolleriAdresi = `${ekipAdresi}/roller`;
export const ekipKisiAdresi = (kimlik: string): string =>
  `${ekipAdresi}/kisi?kimlik=${encodeURIComponent(kimlik)}`;
export const hesabimAdresi = `${panelAdresi}/hesabim`;
// Destek erişimi (kart 0461, karar 0261): mağaza sahibinin sayfası ve destek girişinin anahtarını kullanan giriş sayfası.
export const destekErisimiAdresi = `${panelAdresi}/destek-erisimi`;
// Karşılamayı Yardım menüsünden yeniden açan adres (kart 0459): panonun başında kart görünür, bir şey yazılmaz.
export const karsilamaAdresi = `${panelAdresi}?${karsilamaParametresi}=ac`;
export const destekGirisiAdresi = `${girisAdresi}/destek`;
