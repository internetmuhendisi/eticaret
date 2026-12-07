// Olay haberinin sunucudaki denemesi (kart 0442, karar 0253, 0258). Çalıştırma: pnpm olay-haberi-denemesi
//
// Geçici, satıştaki gerçek türde bir deneme sitesi (olayHaberiDenemeKodu) yayın komutunun işleviyle yayınlanır, sahip
// panelinin hesabının e-postasıyla tam yetkili yöneticisi açılır (şifre gösterilmez, kimse girmez). Yoklama siteyi
// "satışta" görünce sahip panelinin çalışan kutusundaki araç (node sahip/sunucuda.mjs olay-haberi-denemesi) olayı
// açar, haberi panelin servisiyle gönderir ve olayı deneme notuyla kapatır. Sitenin e-posta göndericisi yoktur: e-posta
// sahip panelinin göndericisinden gider (kullanıcı kararı). Ölçülür: sitenin veritabanında panel satırı, sahip panelinde
// e-postanın kaydı (hizmetin ileti kimliği). Teslimi kullanıcı Resend'de kontrol eder.
//
// Bekçi yeni siteyi yedeksiz ve provasız bulur; ikinci kırmızı turda (yoklamadan yaklaşık 5 dakika sonra) uyarı ve
// olay açardı. Haber siteyi "satışta" gören ilk yoklamadan hemen sonra gider, site o turdan önce kaldırılır; sonunda
// bu yere açık uyarı olmadığı ölçülür. Sonunda site site-kaldir'ın yoluyla yayın kilidinin içinde kaldırılır ve
// tarifin ölçümüyle hiçbir kaydının kalmadığı ölçülür. Sahip paneli kart 0442'nin çekirdeğinde yayında olmalıdır.

import { join } from "node:path";
import { setTimeout as uyu } from "node:timers/promises";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { siteVeritabaniAdi } from "../cekirdek/veritabani/baglanti.ts";
import {
  olayHaberiDenemeKodu,
  olayHaberiDenemeYeri,
  sahipVeritabaniAdi,
} from "../sahip-paneli/ad.ts";
import { denemeSiteKlasoru } from "./deneme-sitesi.mts";
import { denemeSiteNumarasi, type Ortam } from "./gizli-bilgi.mts";
import { kayitHatalari, kayitOlcumBetigi, sunucuKayitlari } from "./kurulus-tarifi.mts";
import {
  onKapiyiKur,
  sahipEtkiniOku,
  yayindakiSiteleriOku,
  yayinKilidiyle,
  yayinOrtami,
} from "./on-kapi.mts";
import { sahipKutusu, sahipOrtami } from "./sahip-paneli-adlari.mts";
import { kaldirmaBetigi } from "./site-kaldirma.mts";
import { kok, sshKomutu, kayitlariOku as sunuculariOku } from "./sunucu.mts";
import { veritabaniKutusu } from "./sunucu-veritabani.mts";
import { sifreyiOku, yoneticiBetigi } from "./sunucu-yonetici.mts";
import { yayinGoruntusu, yayinla } from "./yayin.mts";
import { denemeLogolari } from "./yayin-denemesi-logosu.mts";
import { yayinGoruntusunuHazirla, yayinKilitleri } from "./yayin-hazirligi.mts";

const ortam: Ortam = yayinOrtami;
const kodAdi = olayHaberiDenemeKodu;
// Yoklama beş dakikada bir: siteyi en geç bir tur sonra görür.
const satisBeklemeMs = 7 * 60_000;

// Haber aracının çıktısı: "haber kimlik=<uuid> panel=<durum> eposta=<gönderen> alici=<sayı>".
export const haberCiktisiniOku = (
  cikti: string,
): { kimlik: string; panel: string; eposta: string; alici: number } | null => {
  const m = /^haber\s+kimlik=([0-9a-f-]{36}) panel=(\S+) eposta=(\S+) alici=(\d+)$/m.exec(cikti);
  return m
    ? { kimlik: m[1] ?? "", panel: m[2] ?? "", eposta: m[3] ?? "", alici: Number(m[4]) }
    : null;
};

// Ölçümün kararı (saf): hatalar; boşsa deneme yeşil.
export const haberDenemesiHatalari = (o: {
  haber: ReturnType<typeof haberCiktisiniOku>;
  panelSatiri: number;
  epostaKaydi: number;
  acikUyari: number;
  kalanlar: string[];
}): string[] => [
  ...(o.haber === null ? ["haber gönderilmedi"] : []),
  ...(o.haber !== null && o.haber.panel !== "yazildi"
    ? [`panel satırı yazılmadı (${o.haber.panel})`]
    : []),
  ...(o.haber !== null && o.haber.eposta !== "sahip-paneli"
    ? [`e-posta sahip panelinden gitmedi (${o.haber.eposta})`]
    : []),
  ...(o.haber !== null && o.haber.alici < 1 ? ["alıcı yok"] : []),
  ...(o.panelSatiri < 1 ? ["sitenin veritabanında panel satırı yok"] : []),
  ...(o.epostaKaydi < 1 ? ["sahip panelinde e-postanın kaydı yok"] : []),
  ...(o.acikUyari > 0 ? [`deneme sitesine ${o.acikUyari} açık bekçi uyarısı`] : []),
  ...o.kalanlar,
];

const calis = async (): Promise<boolean> => {
  const [sunucu] = sunuculariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  const { ipv4 } = sunucu;
  const psql = (veritabani: string, ortamAdi: Ortam, sorgu: string): string => {
    const s = sshKomutu(
      ipv4,
      `docker exec -i ${veritabaniKutusu(ortamAdi)} psql -U postgres -d ${veritabani} -At -v ON_ERROR_STOP=1 -f -`,
      { girdi: sorgu },
    );
    if (s.status !== 0) throw new Error(`sorgu çalışmadı: ${s.stderr.trim()}`);
    return s.stdout.trim();
  };
  const sahipSorgu = (sorgu: string) => psql(sahipVeritabaniAdi, sahipOrtami, sorgu);

  const kayitlar = sunucuKayitlari(ortam, kodAdi, denemeSiteNumarasi);
  const duranlar = (): string[] => {
    const sonuc = sshKomutu(ipv4, "bash -s", { girdi: kayitOlcumBetigi(ortam, kayitlar) });
    if (sonuc.status !== 0) return [`kayıtlar ölçülemedi: ${sonuc.stderr.trim()}`];
    const hatalar = kayitHatalari(kayitlar, sonuc.stdout);
    return kayitlar
      .map((k) => ("yol" in k ? k.yol : k.ad))
      .filter((ad) => !hatalar.includes(`${ad} yok`))
      .map((ad) => `${ad} duruyor`);
  };
  const baslangictaKalan = duranlar();
  if (baslangictaKalan.length > 0) {
    throw new Error(
      `Deneme sitesinin kayıtları sunucuda duruyor (önceki deneme yarım mı?):\n  ${baslangictaKalan.join("\n  ")}`,
    );
  }
  const sahipNo = sahipEtkiniOku(ipv4);
  if (sahipNo === undefined) throw new Error("Sahip paneli yayında değil.");
  // Alıcı: sahip panelinin hesabının e-postası (denetim raporunun gittiği adres). Ekrana yazılmaz.
  const eposta = sahipSorgu("select eposta from yoneticiler where silinme_zamani is null limit 1;");
  if (!eposta.includes("@")) throw new Error("Sahip panelinin hesabı okunamadı.");

  const temizle = async (): Promise<string[]> => {
    const hatalar: string[] = [];
    for (let deneme = 0; deneme < 30; deneme++) {
      try {
        await yayinKilidiyle(ipv4, () => {
          const siteler = yayindakiSiteleriOku(ipv4);
          delete siteler[kodAdi];
          onKapiyiKur(ipv4, siteler);
          const sonuc = sshKomutu(ipv4, "bash -s", {
            sure: 300_000,
            girdi: `${kaldirmaBetigi(ortam, kodAdi, denemeSiteNumarasi)}\n`,
          });
          if (!sonuc.stdout.includes(`kaldirildi ${ortam}/${kodAdi}`)) {
            hatalar.push(`kaldırma betiği bitmedi: ${sonuc.stderr.trim()}`);
          }
        });
        break;
      } catch (hata) {
        if (deneme === 29) hatalar.push(`kaldırılamadı: ${(hata as Error).message}`);
        await uyu(10_000);
      }
    }
    hatalar.push(...duranlar());
    console.log(
      hatalar.length === 0
        ? `silindi     deneme sitesi ${kodAdi} (kayıtları ölçüldü)`
        : `HATA        temizlik: ${hatalar.join("; ")}`,
    );
    return hatalar;
  };

  const kayit = yayinKilitleri();
  console.log(`kilitler    geçti (kayıt ${kayit.slice(0, 12)})`);
  const etiket = yayinGoruntusunuHazirla(cekirdekSurumu, kayit);
  const { birinci: logo } = await denemeLogolari();
  const { klasor, site } = denemeSiteKlasoru({
    klasorKoku: join(kok, "sunucu", "olusan", "olay-haberi-denemesi"),
    kayit,
    kodAdi,
    gorunenAd: "Haber Denemesi",
    logo,
    satistakiGercek: true,
  });

  let haber: ReturnType<typeof haberCiktisiniOku> = null;
  let panelSatiri = 0;
  let epostaKaydi = 0;
  let kalanlar: string[] = [];
  try {
    const yayin = await yayinla({
      ipv4,
      ortam,
      kimlik: site.kimlik,
      siteNumarasi: denemeSiteNumarasi,
      klasor,
      etiket,
      kayit,
      yaz: console.log,
    });
    if (yayin.sonuc !== "basarili") throw new Error(`yayın başarısız: ${yayin.neden ?? ""}`);
    console.log(`yayın       ${kodAdi} yayın ${yayin.etkin}`);
    const ac = sshKomutu(
      ipv4,
      yoneticiBetigi(
        "ac",
        ortam,
        kodAdi,
        denemeSiteNumarasi,
        yayinGoruntusu(ortam, kodAdi, yayin.etkin),
        eposta,
      ),
    );
    // Şifre ekrana yazılmaz: yalnız hesabın açıldığı anlaşılır.
    if (sifreyiOku(ac.stdout) === null) throw new Error("Tam yetkili yönetici açılamadı.");
    console.log("yönetici    tam yetkili yönetici açıldı (sahip panelinin hesabının e-postası)");

    // Yoklama siteyi "satışta" görene kadar.
    const bas = Date.now();
    for (;;) {
      const satista = sahipSorgu(
        `select coalesce(cevap->'satis'->>'satista', '') from site_durumlari where site = '${olayHaberiDenemeYeri}';`,
      );
      if (satista === "true") break;
      if (Date.now() - bas > satisBeklemeMs) throw new Error("yoklama siteyi satışta görmedi");
      await uyu(10_000);
    }
    console.log(`yoklama     satışta görüldü (${Math.round((Date.now() - bas) / 1000)} sn)`);

    const arac = sshKomutu(
      ipv4,
      `docker exec ${sahipKutusu(sahipNo)} node sahip/sunucuda.mjs olay-haberi-denemesi`,
    );
    console.log(arac.stdout.trim());
    if (arac.status !== 0) console.log(`HATA        araç: ${arac.stderr.trim()}`);
    haber = haberCiktisiniOku(arac.stdout);
    if (haber !== null) {
      panelSatiri = Number(
        psql(
          siteVeritabaniAdi(kodAdi),
          ortam,
          `select count(*) from panel_bildirimleri where anahtar = 'olay-haberi:${haber.kimlik}';`,
        ),
      );
      epostaKaydi = Number(
        sahipSorgu(
          `select count(*) from sahip_epostalari where kaynak = '${haber.kimlik}' and tur = 'olay-haberi' and hizmet_kimligi is not null;`,
        ),
      );
      console.log(`ölçüm       panel satırı ${panelSatiri}, e-postanın kaydı ${epostaKaydi}`);
    }
  } catch (hata) {
    console.log(`HATA        deneme çalışmadı: ${(hata as Error).message}`);
  } finally {
    kalanlar = await temizle();
  }
  const acikUyari = Number(
    sahipSorgu(
      `select count(*) from bekci_uyarilari where yer = '${olayHaberiDenemeYeri}' and kapanma is null;`,
    ),
  );
  const hatalar = haberDenemesiHatalari({ haber, panelSatiri, epostaKaydi, acikUyari, kalanlar });
  for (const h of hatalar) console.log(`HATA        ${h}`);
  return hatalar.length === 0;
};

if (import.meta.main) {
  try {
    const yesil = await calis();
    console.log(yesil ? "Deneme yeşil." : "Deneme kırmızı.");
    process.exitCode = yesil ? 0 : 1;
  } catch (hata) {
    console.error(`Deneme çalışmadı: ${(hata as Error).message}`);
    process.exitCode = 1;
  }
}
