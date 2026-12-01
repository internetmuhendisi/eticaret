// Sipariş ekranlarının ortak metin seçimleri (kart 0234): durum, ödeme yöntemi, geçmişin nedeni ve yazanı. Sunucuda
// çizilen liste ile tarayıcıdaki ayrıntı aynı seçimi kullanır; metni çağıranın metin işlevi okur.
import type {
  IadeTalebiDurumu,
  SiparisDurumu,
  SiparisGecmisiNedeni,
  SiparisKaynagi,
  TumIadeNedeni,
} from "../../kayitlar/siparis";
import type { MetinAnahtari } from "../../metinler/metin";

// Kayıttaki her durumun ve nedenin metni (tür kontrolü eksik olanı yakalar).
const durumlar: Record<SiparisDurumu, MetinAnahtari> = {
  "odeme-bekleniyor": "ortak.siparisDurumu.odeme-bekleniyor",
  hazirlaniyor: "ortak.siparisDurumu.hazirlaniyor",
  kargoda: "ortak.siparisDurumu.kargoda",
  "teslim-edildi": "ortak.siparisDurumu.teslim-edildi",
  "kismi-iade": "ortak.siparisDurumu.kismi-iade",
  "iade-edildi": "ortak.siparisDurumu.iade-edildi",
  iptal: "ortak.siparisDurumu.iptal",
};
export const durumMetni = (durum: SiparisDurumu): MetinAnahtari => durumlar[durum];

const yontemler: Record<string, MetinAnahtari> = {
  havale: "ortak.odemeYontemi.havale",
  "kapida-odeme": "ortak.odemeYontemi.kapidaOdeme",
  kart: "ortak.odemeYontemi.kartla",
  elden: "ortak.odemeYontemi.elden",
  kanal: "ortak.odemeYontemi.kanal",
};
const secenekler: Record<string, MetinAnahtari> = {
  nakit: "ortak.odemeYontemi.nakit",
  kart: "ortak.odemeYontemi.kart",
};

// "Kapıda ödeme · Nakit" gibi: yöntem ve (kapıda ödemede) seçenek.
// Siparişin kaynağının adı (kart 0389): site, panel ya da dış satış kanalının adı (siparisKanallari).
const kaynaklar: Record<SiparisKaynagi, MetinAnahtari> = {
  vitrin: "yonetim.siparis.kaynak.vitrin",
  panel: "yonetim.siparis.kaynak.panel",
  trendyol: "ortak.siparisKanali.trendyol",
};
export const kaynakMetni = (kaynak: string): MetinAnahtari =>
  kaynaklar[kaynak as SiparisKaynagi] ?? "ortak.siparisKanali.genel";

export const odemeYazisi = (
  metin: (anahtar: MetinAnahtari) => string,
  yontem: string,
  secenek: string | null,
): string =>
  [yontemler[yontem], secenek === null ? undefined : secenekler[secenek]]
    .filter((anahtar): anahtar is MetinAnahtari => anahtar !== undefined)
    .map(metin)
    .join(" · ");

const nedenler: Record<SiparisGecmisiNedeni, MetinAnahtari> = {
  olusturuldu: "yonetim.siparis.neden.olusturuldu",
  "panelden-olusturuldu": "yonetim.siparis.neden.panelden-olusturuldu",
  "havale-suresi-doldu": "yonetim.siparis.neden.havale-suresi-doldu",
  "havale-bildirildi": "yonetim.siparis.neden.havale-bildirildi",
  "havale-onaylandi": "yonetim.siparis.neden.havale-onaylandi",
  "hazirlamaya-alindi": "yonetim.siparis.neden.hazirlamaya-alindi",
  "kargoya-verildi": "yonetim.siparis.neden.kargoya-verildi",
  "kargo-duzeltildi": "yonetim.siparis.neden.kargo-duzeltildi",
  "teslim-edildi": "yonetim.siparis.neden.teslim-edildi",
  "yonetici-iptali": "yonetim.siparis.neden.yonetici-iptali",
  "iade-yapildi": "yonetim.siparis.neden.iade-yapildi",
  "iade-talebi-alindi": "yonetim.siparis.neden.iade-talebi-alindi",
  "iade-talebi-onaylandi": "yonetim.siparis.neden.iade-talebi-onaylandi",
  "iade-talebi-reddedildi": "yonetim.siparis.neden.iade-talebi-reddedildi",
  "musteri-iptali": "yonetim.siparis.neden.musteri-iptali",
  "adres-duzeltildi": "yonetim.siparis.neden.adres-duzeltildi",
  "kanaldan-geldi": "yonetim.siparis.neden.kanaldan-geldi",
  "stok-yetmedi": "yonetim.siparis.neden.stok-yetmedi",
  "kanalda-iptal": "yonetim.siparis.neden.kanalda-iptal",
  "kanalda-kargoya-verildi": "yonetim.siparis.neden.kanalda-kargoya-verildi",
  "kanalda-teslim-edildi": "yonetim.siparis.neden.kanalda-teslim-edildi",
  "stok-tamamlandi": "yonetim.siparis.neden.stok-tamamlandi",
};
export const nedenMetni = (neden: string): MetinAnahtari =>
  nedenler[neden as SiparisGecmisiNedeni] ?? "yonetim.siparis.neden.olusturuldu";

const sistemYazanlari: Record<string, MetinAnahtari> = {
  "havale-suresi": "yonetim.siparis.yazan.sistem.havale-suresi",
  "uye-olmayan-musteri": "yonetim.siparis.yazan.sistem.uye-olmayan-musteri",
  "kartla-odeme-taramasi": "yonetim.siparis.yazan.sistem.kartla-odeme-taramasi",
  // Kart 0389: dış satış kanalının yazdığı geçmiş satırları kanalın adıyla.
  trendyol: "yonetim.siparis.yazan.sistem.trendyol",
};

export const yazanYazisi = (
  metin: (anahtar: MetinAnahtari) => string,
  yazan:
    | { tur: "musteri" | "yonetici" | "sahip"; eposta: string | null }
    | { tur: "sistem"; ad: string },
): string => {
  if (yazan.tur === "sistem")
    return metin(sistemYazanlari[yazan.ad] ?? "yonetim.siparis.yazan.sistemGenel");
  if (yazan.eposta !== null && yazan.eposta !== "") return yazan.eposta;
  return metin(
    yazan.tur === "musteri" ? "yonetim.siparis.yazan.musteri" : "yonetim.siparis.yazan.yonetici",
  );
};

// İptal ve iade nedenleri (kart 0235): kayıttaki iadeNedenleri.
const iadeNedenleri: Record<TumIadeNedeni, MetinAnahtari> = {
  "musteri-vazgecti": "yonetim.iade.neden.musteri-vazgecti",
  "beklentiyi-karsilamadi": "yonetim.iade.neden.beklentiyi-karsilamadi",
  "kusurlu-hasarli": "yonetim.iade.neden.kusurlu-hasarli",
  "yanlis-urun": "yonetim.iade.neden.yanlis-urun",
  "beden-uymadi": "yonetim.iade.neden.beden-uymadi",
  "stok-yok": "yonetim.iade.neden.stok-yok",
  diger: "yonetim.iade.neden.diger",
  "odeme-alinmadi": "yonetim.iade.neden.odeme-alinmadi",
  "kanalda-iptal": "yonetim.iade.neden.kanalda-iptal",
  "kanalda-iade": "yonetim.iade.neden.kanalda-iade",
};
export const iadeNedenMetni = (neden: TumIadeNedeni): MetinAnahtari => iadeNedenleri[neden];

// İade talebinin durumunun rozeti ve metni (kart 0239).
export const talepDurumRozeti: Record<
  IadeTalebiDurumu,
  { tur: "uyari" | "basari" | "cerceveli"; metin: MetinAnahtari }
> = {
  bekliyor: { tur: "uyari", metin: "yonetim.iadeTalebi.durum.bekliyor" },
  onaylandi: { tur: "basari", metin: "yonetim.iadeTalebi.durum.onaylandi" },
  reddedildi: { tur: "cerceveli", metin: "yonetim.iadeTalebi.durum.reddedildi" },
};
