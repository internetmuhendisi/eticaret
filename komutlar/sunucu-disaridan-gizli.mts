// Bir hizmetin verdiği anahtarı (dışarıdan gelen gizli bilgi) sitenin sunucudaki gizli bilgi klasörüne kurar (kart 0060,
// karar 0225).
//
//   pnpm sunucu-disaridan-gizli <site klasörü> <deneme|canli> <AD>
//
// Değer .env'deki `<AD>_<KOD ADI>` satırından okunur (ör. EPOSTA_ANAHTARI_TOPRAK_ATOLYE) ve sunucuya ssh'ın girdisinden
// gider: komut satırında, ekranda ve günlükte görünmez. Dosya kutunun kullanıcısına aittir, yalnız o okur (0400). Var olan
// değerin yerine yenisi konur; yayındaki kutu dosyayı zaten bağlıyorsa yeni değeri görsün diye yeniden başlatılır,
// bağlamıyorsa dosya bir sonraki yayınla bağlanır.

import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import {
  disaridanEnvAdi,
  disaridanGizliBilgiMi,
} from "../cekirdek/kayitlar/disaridan-gizli-bilgiler.ts";
import {
  disaridanKurmaAdimlari,
  kutuDosyayiBagliyor,
  ortamMi,
  siteNumarasiAl,
} from "./gizli-bilgi.mts";
import { yayinKilidiyle, yayinOrtami } from "./on-kapi.mts";
import { kayitlariOku, sshKomutu } from "./sunucu.mts";
import { etkinKutuyuYenidenBaslat } from "./yayin.mts";
import { etkinKutuAdi } from "./yedek.mts";

try {
  const [klasor, ortam, ad] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!klasor || !ortam || !ortamMi(ortam) || !ad || !disaridanGizliBilgiMi(ad)) {
    throw new Error("Kullanım: pnpm sunucu-disaridan-gizli <site klasörü> <deneme|canli> <AD>");
  }
  const sonuc = siteKlasorunuDogrula(klasor);
  if (!sonuc.gecerli) throw new Error(`${klasor} geçersiz:\n  ${sonuc.hatalar.join("\n  ")}`);
  const { kodAdi } = sonuc.site.kimlik;
  const envAdi = disaridanEnvAdi(ad, kodAdi);
  const deger = process.env[envAdi]?.trim();
  if (!deger) throw new Error(`.env'de ${envAdi} yok ya da boş.`);
  if (/[\r\n]/.test(deger)) throw new Error(`${envAdi} birden çok satır olamaz.`);
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  const numara = siteNumarasiAl(kodAdi);
  await yayinKilidiyle(sunucu.ipv4, () => {
    const adimlar = disaridanKurmaAdimlari(ortam, kodAdi, numara, ad);
    const calistir = (komut: string, girdi: string) => {
      const sonuc = sshKomutu(sunucu.ipv4, komut, { girdi });
      if (sonuc.status !== 0) throw new Error(`Sunucuda kurulamadı: ${sonuc.stderr.trim()}`);
      return sonuc;
    };
    calistir("bash -s", adimlar.hazirla);
    calistir(adimlar.yaz, deger);
    const calisma = calistir("bash -s", adimlar.bitir);
    process.stdout.write(calisma.stdout);
    // Yalnız dosyayı zaten bağlayan kutu yeniden başlatılır: bağlamayan kutu yeni değeri göremez, yalnız kesilirdi.
    const kutu = ortam === yayinOrtami ? etkinKutuAdi(sunucu.ipv4, ortam, kodAdi) : undefined;
    const ortamJson =
      kutu === undefined
        ? ""
        : sshKomutu(sunucu.ipv4, `docker inspect ${kutu} --format '{{json .Config.Env}}'`).stdout;
    if (kutu === undefined) {
      console.log(`bilgi       ${ortam}/${kodAdi} yayında değil, yeniden başlatılacak kutu yok`);
    } else if (!kutuDosyayiBagliyor(ortamJson, ad)) {
      console.log(
        `bilgi       ${ortam}/${kodAdi} yayındaki kutu bu dosyayı bağlamıyor, bir sonraki yayınla bağlanır`,
      );
    } else if (etkinKutuyuYenidenBaslat(sunucu.ipv4, ortam, kodAdi)) {
      console.log(`yeniden     ${ortam}/${kodAdi} yayındaki kutu yeni değerle başlatıldı`);
    }
  });
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
