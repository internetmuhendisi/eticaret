// Açılış kontrolü (kart 0374, karar 0224): bir gerçek mağaza satışa açılmadan önce her maddeyi ölçer, yeşil ya da
// kırmızı ve nedeniyle yazar. Hiçbir şeyi düzeltmez, açmaz, göndermez: sitenin veritabanı salt okunur bağlantıyla
// okunur (acilis-durumu), sunucuda yalnız okuma komutları çalışır.
//
//   pnpm acilis-kontrolu <site klasörü> [--alicilari-onayla]
//
// --alicilari-onayla: yönetici bildirimlerinin bugünkü alıcı listesini onaylar, özetini kimliğe yazar (kart 0383).
// Kimlik dışında hiçbir şey yazılmaz.
//
// Kurallar komutlar/acilis-kurallari.mts'te; teslim (kart 0375) aynısını çağırır. Kırmızı madde varsa çıkış kodu 1.
import { Resolver } from "node:dns/promises";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { epostaHizmetleri } from "../cekirdek/kayitlar/eposta.ts";
import type { AcilisOlcumu } from "../cekirdek/moduller/acilis/olcum.ts";
import { siteVeritabaniAdi } from "../cekirdek/veritabani/baglanti.ts";
import {
  type AcilisSonucu,
  acilisSonucuDosyasi,
  okumaKoku,
} from "../sahip-paneli/sunucu-kayitlari.ts";
import {
  type AcilisGirdisi,
  acilisMaddeleri,
  alicilarinSorunlari,
  type YedekKaydiOzeti,
} from "./acilis-kurallari.mts";
import { asilAdresiCoz, denemeAdresi, yayinOrtami } from "./on-kapi.mts";
import { asilAdresiOlc } from "./on-kapi-olcumleri.mts";
import { kayitlariOku, sshKomutu } from "./sunucu.mts";
import { acilisOlcumuIste } from "./sunucu-site-islemi.mts";
import { ayariOku, kayitlariCoz, yedekAyariHatalari, yedekDenetimi, yedekKoku } from "./yedek.mts";

const sure = 10_000;

// Sunucunun yedek denetiminin sorunlarından bu siteyi ilgilendirenler: siteye ait olmayan (genel) sorunlar ve bu
// sitenin sorunları. Siteye ait sorun iki biçimde yazılır: "<ortam>/<kod>: …" (yedek kaydı) ve "<ortam> site_<kod>: …"
// (veritabanı listesi, kod adının tireleri alt çizgi).
export const siteninYedekSorunlari = (sorunlar: string[], kodAdi: string): string[] =>
  sorunlar.filter((sorun) => {
    const kayit = /^([a-z0-9-]+)\/([a-z0-9-]+): /.exec(sorun);
    if (kayit) return kayit[1] === yayinOrtami && kayit[2] === kodAdi;
    const veritabani = /^([a-z0-9-]+) (site_[a-z0-9_]+): /.exec(sorun);
    if (veritabani)
      return veritabani[1] === yayinOrtami && veritabani[2] === siteVeritabaniAdi(kodAdi);
    return true;
  });

// Sunucunun gerçek veri merkezi (sunucu kaydı: "fsn1 (Falkenstein DC Park 1)").
export const sunucuKonumu = (veriMerkezi: string): string => veriMerkezi.split(" ")[0] ?? "";

// Gönderen alan adının TXT kayıtlarının yorumu. SPF'in sürüm etiketi harf büyüklüğüne duyarsızdır, iki SPF kaydı
// hatadır (RFC 7208); DKIM anahtarı boş p= ise geri alınmıştır (RFC 6376).
export const spfGecerli = (kayitlar: string[]): boolean =>
  kayitlar.filter((kayit) => /^v=spf1(\s|$)/i.test(kayit.trim())).length === 1;
export const dmarcGecerli = (kayitlar: string[]): boolean =>
  kayitlar.filter((kayit) => /^v=DMARC1\s*(;|$)/i.test(kayit.trim())).length === 1;
export const dkimGecerli = (kayitlar: string[]): boolean =>
  kayitlar.some((kayit) => /(^|;)\s*p=[A-Za-z0-9+/=]+/.test(kayit));

// Yedek ayarı bozuksa ya da sunucuya bağlanılamazsa denetim hata fırlatır: madde nedeniyle kırmızı olur.
const yedekSorunlari = (ipv4: string): string[] => {
  try {
    return yedekDenetimi(ipv4);
  } catch (hata) {
    return [`yedek denetlenemedi: ${(hata as Error).message}`];
  }
};
const depoKonumSorunlari = (konum: string): string[] => {
  try {
    return yedekAyariHatalari(ayariOku(), konum);
  } catch (hata) {
    return [(hata as Error).message];
  }
};

// Yayındaki çekirdek bu ölçümü bilmiyorsa (0.84.0'dan eski görüntü) yönetici aracı kullanım satırını yazar.
export const kutuHatasi = (hata: string): string =>
  /^Kullanım: yonetici\.mjs/m.test(hata)
    ? "yayındaki çekirdek bu ölçümü bilmiyor (açılış kontrolünden eski sürüm), önce site güncel çekirdekle yayınlanmalı"
    : hata;

const sonKayit = (metin: string, kodAdi: string, tur: string): YedekKaydiOzeti | undefined => {
  const kayit = kayitlariCoz(metin).findLast(
    (k) => k.ortam === yayinOrtami && k.site === kodAdi && k.tur === tur,
  );
  return kayit === undefined ? undefined : { zaman: kayit.zaman, sonuc: kayit.sonuc };
};

const txtKayitlari = async (cozucu: Resolver, ad: string): Promise<string[]> => {
  try {
    return (await cozucu.resolveTxt(ad)).map((parcalar) => parcalar.join(""));
  } catch (hata) {
    const kod = (hata as { code?: string }).code;
    if (kod === "ENODATA" || kod === "ENOTFOUND") return [];
    throw hata;
  }
};

// SPF hizmetin zarf adresinin (Return-Path) alt adında, DKIM hizmetin seçicisinde ölçülür (kart 0060, karar 0225);
// DMARC gönderen alan adındadır. Hizmeti olmayan sitede SPF gönderen alan adında aranır, DKIM ölçülmez.
const epostaKayitlariniOlc = async (
  gonderen: string | undefined,
  hizmetAdi: string | undefined,
): Promise<AcilisGirdisi["epostaKayitlari"]> => {
  const alan = gonderen?.split("@")[1];
  if (alan === undefined) return null;
  const hizmet =
    hizmetAdi !== undefined && Object.hasOwn(epostaHizmetleri, hizmetAdi)
      ? epostaHizmetleri[hizmetAdi as keyof typeof epostaHizmetleri]
      : undefined;
  const cozucu = new Resolver({ timeout: 5000, tries: 2 });
  cozucu.setServers(["1.1.1.1", "8.8.8.8"]);
  try {
    const [spf, dmarc, dkim] = await Promise.all([
      txtKayitlari(cozucu, hizmet === undefined ? alan : `${hizmet.geriDonusAltAdi}.${alan}`),
      txtKayitlari(cozucu, `_dmarc.${alan}`),
      hizmet === undefined
        ? Promise.resolve(undefined)
        : txtKayitlari(cozucu, `${hizmet.dkimSecicisi}._domainkey.${alan}`),
    ]);
    return {
      spf: spfGecerli(spf),
      dmarc: dmarcGecerli(dmarc),
      dkim: dkim === undefined ? null : dkimGecerli(dkim),
    };
  } catch {
    return null;
  }
};

// Bildirim alıcılarının alan adları e-posta alıyor mu (kart 0383): MX kaydı varsa evet; MX yoksa RFC 5321'in örtük
// MX'i (A ya da AAAA kaydı) varsa evet; "null MX" (RFC 7505, tek kayıt, boş ad) ya da hiç kayıt yoksa hayır.
// Ad sunucusuna ulaşılamazsa ölçülemedi (null).
export const postaAlirMi = (mx: { exchange: string }[] | "yok", adres: boolean): boolean => {
  if (mx === "yok") return adres;
  return mx.some((kayit) => kayit.exchange !== "" && kayit.exchange !== ".");
};

const alanAdlariniOlc = async (alanlar: string[]): Promise<Record<string, boolean | null>> => {
  const cozucu = new Resolver({ timeout: 5000, tries: 2 });
  cozucu.setServers(["1.1.1.1", "8.8.8.8"]);
  const yok = (hata: unknown) => {
    const kod = (hata as { code?: string }).code;
    if (kod === "ENODATA" || kod === "ENOTFOUND") return "yok" as const;
    throw hata;
  };
  const sonuc: Record<string, boolean | null> = {};
  for (const alan of [...new Set(alanlar)]) {
    try {
      const mx = await cozucu.resolveMx(alan).catch(yok);
      const adres =
        mx === "yok"
          ? (await cozucu.resolve4(alan).catch(yok)) !== "yok" ||
            (await cozucu.resolve6(alan).catch(yok)) !== "yok"
          : false;
      sonuc[alan] = postaAlirMi(mx, adres);
    } catch {
      sonuc[alan] = null;
    }
  }
  return sonuc;
};

// Onaylanan alıcı listesinin özeti kimliğe yazılır (kart 0383); öteki alanlar ve sıraları değişmez.
export const kimligeOnayYaz = (metin: string, ozet: string): string => {
  const kimlik = JSON.parse(metin) as Record<string, unknown>;
  kimlik["bildirimAlicilariOnayi"] = ozet;
  return `${JSON.stringify(kimlik, null, 2)}\n`;
};

const siteHaritasiniOlc = async (
  adres: string | undefined,
): Promise<AcilisGirdisi["siteHaritasi"]> => {
  if (adres === undefined) return { durum: null, xml: false };
  try {
    const yanit = await fetch(`${adres}/sitemap.xml`, {
      signal: AbortSignal.timeout(sure),
      redirect: "manual",
    });
    const govde = await yanit.text();
    return { durum: yanit.status, xml: govde.trimStart().startsWith("<?xml") };
  } catch {
    return { durum: null, xml: false };
  }
};

// Son tam sonuç sunucuya yazılır (kart 0399): sahip paneli okuma klasöründen okur. Sonuç betiğe JSON olarak girer;
// ayrılmış sınır satırını içeremez.
export const acilisSonucuBetigi = (
  ortam: string,
  kodAdi: string,
  sonuc: AcilisSonucu,
  { kok = okumaKoku, sudo = "sudo " }: { kok?: string; sudo?: string } = {},
): string => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(kodAdi) || !/^[a-z]+$/.test(ortam)) {
    throw new Error(`Geçersiz site: ${ortam}/${kodAdi}`);
  }
  const icerik = JSON.stringify(sonuc);
  const sinir = "ACILIS_SONUCU_SONU";
  if (icerik.includes(sinir)) throw new Error("Sonuç ayrılmış satırı içeriyor.");
  const dosya = `${kok}/${acilisSonucuDosyasi(ortam, kodAdi)}`;
  const klasor = dosya.slice(0, dosya.lastIndexOf("/"));
  return `set -eu
${sudo}install -d -m 0755 ${kok} ${kok}/acilis ${klasor}
${sudo}sh -c 'cat > ${dosya}.yeni && chmod 0644 ${dosya}.yeni && mv -f ${dosya}.yeni ${dosya}' <<'${sinir}'
${icerik}
${sinir}
`;
};

const calistir = async (klasor: string, onayla: boolean): Promise<boolean> => {
  const dogrulama = siteKlasorunuDogrula(klasor);
  if (!dogrulama.gecerli)
    throw new Error(`${klasor} geçersiz:\n  ${dogrulama.hatalar.join("\n  ")}`);
  const { kimlik, ayarlar } = dogrulama.site;
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");

  const kutu = acilisOlcumuIste(klasor);
  const olcum: AcilisGirdisi["olcum"] =
    "hata" in kutu ? { hata: kutuHatasi(kutu.hata) } : (kutu.olcum as AcilisOlcumu);

  const kayitMetni = sshKomutu(sunucu.ipv4, `sudo cat ${yedekKoku}/kayit.jsonl`);
  const yedekKayitlari = kayitMetni.status === 0 ? kayitMetni.stdout : "";
  const yedek: AcilisGirdisi["yedek"] = {
    sorunlar: [
      ...siteninYedekSorunlari(yedekSorunlari(sunucu.ipv4), kimlik.kodAdi),
      // Depo sunucunun gerçek veri merkezinden ayrı olmalı (karar 0037; sunucu kaydındaki veri merkezi).
      ...depoKonumSorunlari(sunucuKonumu(sunucu.veri_merkezi)),
      ...(kayitMetni.status === 0 ? [] : ["yedek kaydı okunamadı"]),
    ],
    sonGece: sonKayit(yedekKayitlari, kimlik.kodAdi, "gece"),
    sonProva: sonKayit(yedekKayitlari, kimlik.kodAdi, "prova"),
    // İkinci firmadaki kopya (Cloudflare R2, kart 0380, karar 0226).
    sonIkinci: sonKayit(yedekKayitlari, kimlik.kodAdi, "ikinci"),
  };

  const adresSorunlari: string[] = [];
  const canli = kimlik.adresler.canli;
  if (canli !== undefined) {
    const asil = asilAdresiCoz(canli);
    if ("hata" in asil) adresSorunlari.push(asil.hata);
    else {
      await asilAdresiOlc(
        sunucu,
        (tamam, metin, ayrinti) => {
          if (!tamam) adresSorunlari.push(ayrinti ? `${metin} (${ayrinti})` : metin);
        },
        {
          onek: "asıl adres",
          asil,
          // Ölçüm adı ister (sunucu denetimiyle aynı yardımcı), tam adres değil.
          deneme: denemeAdresi(kimlik.kodAdi),
          aramaAcik: ayarlar.aramaMotorlarinaAcik,
        },
      );
    }
  }

  const girdi: AcilisGirdisi = {
    an: new Date(),
    site: {
      tur: kimlik.tur,
      saticisiz: kimlik.saticisiz,
      teslimDurumu: kimlik.teslimDurumu,
      aramaMotorlarinaAcik: ayarlar.aramaMotorlarinaAcik,
      epostaGonderenAdresi: ayarlar.epostaGonderenAdresi,
      epostaHizmeti: ayarlar.epostaHizmeti,
      asilAdres: canli,
      bildirimAlicilariOnayi: kimlik.bildirimAlicilariOnayi,
    },
    olcum,
    yedek,
    adresSorunlari,
    siteHaritasi: await siteHaritasiniOlc(canli),
    epostaKayitlari: await epostaKayitlariniOlc(
      ayarlar.epostaGonderenAdresi,
      ayarlar.epostaHizmeti,
    ),
    alanAdlariPostaAlir:
      "hata" in olcum || olcum.bildirimAlicilari === undefined
        ? {}
        : await alanAdlariniOlc(olcum.bildirimAlicilari.map((a) => a.alanAdi)),
  };

  // Altyapı sahibi listeyi gördü ve doğru buldu: e-posta almayan alan adı yoksa özet kimliğe yazılır. Kimlik site
  // klasöründedir, kaydedilip yayınlanır (öteki kimlik beyanları gibi).
  if (onayla) {
    const sorunlar = alicilarinSorunlari(girdi);
    if ("hata" in olcum || sorunlar.length > 0) {
      throw new Error(`Alıcılar onaylanmadı:\n  ${sorunlar.join("\n  ")}`);
    }
    const dosya = path.join(klasor, "kimlik.json");
    writeFileSync(
      `${dosya}.yeni`,
      kimligeOnayYaz(readFileSync(dosya, "utf8"), olcum.bildirimAlicilariOzeti),
    );
    renameSync(`${dosya}.yeni`, dosya);
    girdi.site.bildirimAlicilariOnayi = olcum.bildirimAlicilariOzeti;
    console.log(
      `Onaylandı: ${olcum.bildirimAlicilari.map((a) => a.kisaltilmis).join(", ")} (${dosya}; kaydedip yayınlayın)\n`,
    );
  }

  const maddeler = acilisMaddeleri(girdi, klasor);
  for (const madde of maddeler) {
    const durum = madde.uygulanmaz ? "UYGULANMAZ" : madde.gecti ? "geçti" : "KIRMIZI";
    const ayrinti = madde.uygulanmaz ?? (madde.gecti ? "" : madde.neden);
    console.log(`${durum.padEnd(10)} ${madde.ad}${ayrinti ? `\n           ${ayrinti}` : ""}`);
    if (madde.uyari !== undefined) console.log(`           uyarı: ${madde.uyari}`);
  }
  const sonucu: AcilisSonucu = {
    zaman: girdi.an.toISOString(),
    maddeler: maddeler.map(({ kod, ad, gecti, neden, uygulanmaz }) => ({
      kod,
      ad,
      gecti,
      uygulanmaz: uygulanmaz !== undefined,
      neden: gecti ? "" : neden,
    })),
  };
  const yazim = sshKomutu(sunucu.ipv4, "bash -s", {
    girdi: acilisSonucuBetigi(yayinOrtami, kimlik.kodAdi, sonucu),
  });
  if (yazim.status !== 0) {
    console.error(`Sonuç sunucuya yazılamadı (sahip paneli göremez): ${yazim.stderr.trim()}`);
  }
  const kirmizi = maddeler.filter((m) => !m.gecti).length;
  const uygulanmayan = maddeler.filter((m) => m.uygulanmaz !== undefined).length;
  const ek =
    uygulanmayan > 0 ? ` (${uygulanmayan} madde satıcısız mağaza olduğu için uygulanmadı)` : "";
  console.log(
    kirmizi === 0 ? `\nAçılışa hazır${ek}.` : `\n${kirmizi} madde kırmızı: satışa açılmaz${ek}.`,
  );
  return kirmizi === 0;
};

if (import.meta.main) {
  const argumanlar = process.argv.slice(2);
  const onayla = argumanlar.includes("--alicilari-onayla");
  const [klasor, ...fazla] = argumanlar.filter((a) => a !== "--alicilari-onayla");
  if (!klasor || fazla.length > 0) {
    console.error("Kullanım: pnpm acilis-kontrolu <site klasörü> [--alicilari-onayla]");
    process.exitCode = 1;
  } else {
    try {
      if (!(await calistir(klasor, onayla))) process.exitCode = 1;
    } catch (hata) {
      console.error((hata as Error).message);
      process.exitCode = 1;
    }
  }
}
