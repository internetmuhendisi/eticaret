// Veritabanına bağlanan soket (kart 0361, karar 0213). Node.js adı (dns.lookup) dosya okuma,
// sıkıştırma ve şifrelemeyle paylaşılan dört işçili ortak havuzda çözer. Veritabanı kutusu durunca
// adı sunucunun ad çözücüsünden kalkar ve her bağlanma denemesinin çözümü 5 saniye bekler (sunucuda
// ölçüldü: 5008 ms). Dört deneme havuzu doldurur; hata izleme aracına giden istek de sürecin başka
// işleri de sıraya girer, araca giden hatalar 5 saniyede düşer. Bu soket veritabanının adını ortak
// havuzu kullanmayan çözücüyle (c-ares) sorar: veritabanına ulaşılamazken yalnız kendi bağlantısı
// bekler. Bu çözücü /etc/hosts'u okumaz ve "localhost"u kendisi üretmez: "localhost" burada geri
// dönüş adresine çevrilir, kutu adları ve gerçek adlar ad sunucusundan çözülür.
import { promises as dns } from "node:dns";
import { isIP, type LookupFunction, Socket } from "node:net";

// c-ares ikinci denemede bekleme süresini ikiye katlar: yanıt vermeyen ad sunucusunda çözüm en çok
// 1,5 + 3 = 4,5 saniye sürer, bağlantının 5 saniyelik süresinin altında kalır (baglanti.ts).
const yeniCozucu = (): dns.Resolver => new dns.Resolver({ timeout: 1_500, tries: 2 });

type Adres = { address: string; family: 4 | 6 };

// Bu kodlar "adın bu türde adresi yok" demektir; öteki tür yine sorulur.
const adresYok = new Set(["ENODATA", "ENOTFOUND"]);

const geriDonusAdresleri: Record<4 | 6, string> = { 4: "127.0.0.1", 6: "::1" };

const sor = async (cozucu: dns.Resolver, ad: string, tur: 4 | 6): Promise<Adres[]> => {
  if (ad.toLowerCase() === "localhost") return [{ address: geriDonusAdresleri[tur], family: tur }];
  try {
    const liste = tur === 4 ? await cozucu.resolve4(ad) : await cozucu.resolve6(ad);
    return liste.map((address) => ({ address, family: tur }));
  } catch (hata) {
    if (adresYok.has((hata as NodeJS.ErrnoException).code ?? "")) return [];
    throw hata;
  }
};

const adresler = async (cozucu: dns.Resolver, ad: string, aile: unknown): Promise<Adres[]> => {
  if (aile === 6 || aile === "IPv6") return sor(cozucu, ad, 6);
  const dortler = await sor(cozucu, ad, 4);
  return dortler.length > 0 || aile === 4 || aile === "IPv4" ? dortler : sor(cozucu, ad, 6);
};

// Çözücü testte başka ad sunucusuyla verilebilir.
export const adCozumuKur =
  (cozucu: dns.Resolver = yeniCozucu()): LookupFunction =>
  (ad, secenekler, geriDon) => {
    adresler(cozucu, ad, secenekler.family).then(
      (liste) => {
        const [ilk] = liste;
        if (ilk === undefined) {
          geriDon(Object.assign(new Error(`ad çözülemedi: ${ad}`), { code: "ENOTFOUND" }), "");
        } else if (secenekler.all) {
          geriDon(null, liste);
        } else {
          geriDon(null, ilk.address, ilk.family);
        }
      },
      (hata: NodeJS.ErrnoException) => geriDon(hata, ""),
    );
  };

export const veritabaniAdiniCoz = adCozumuKur();

// pg soketi connect(port, ad) ile, unix soketinde connect(yol) ile açar. Ad bir adresse çözüm
// gerekmez; öteki çağrılar olduğu gibi geçer.
export class VeritabaniSoketi extends Socket {
  override connect(...girdi: unknown[]): this {
    const [port, ad] = girdi;
    if (typeof port === "number" && typeof ad === "string" && isIP(ad) === 0) {
      return super.connect({ port, host: ad, lookup: veritabaniAdiniCoz });
    }
    return super.connect(...(girdi as Parameters<Socket["connect"]>));
  }
}
