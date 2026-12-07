// E-posta olaylarının imza anahtarını sunucuya kurar (kart 0430, karar 0254): Resend'in teslim bildirimi bu
// anahtarla doğrulanır. Değer Resend'de bildirim (webhook) açılınca verilen "whsec_..." anahtarıdır.
//
//   pnpm sunucu-sahip-eposta-olay-anahtari
//
// Değer .env'deki EPOSTA_OLAY_ANAHTARI satırından okunur ve sunucuya ssh'ın girdisinden gider: komut satırında,
// ekranda ve günlükte görünmez. Dosya sahip panelinin kutu kullanıcısına aittir, yalnız o okur (0400). Kutu dosyayı
// bir sonraki yayında bağlar (pnpm sahip-paneli-yayinla).
import { anahtarGecerliMi } from "../sahip-paneli/eposta-teslimi/imza.ts";
import { dosyaKurmaAdimlari } from "./gizli-bilgi.mts";
import { yayinKilidiyle } from "./on-kapi.mts";
import { sahipAdi, sahipKullanicisi, sahipOrtami } from "./sahip-paneli-adlari.mts";
import {
  sahipEpostaOlayAnahtari,
  sahipEpostaOlayAnahtariEnvAdi,
  sahipEpostaOlayAnahtariYolu,
} from "./sahip-paneli-yayini.mts";
import { kayitlariOku, sshKomutu } from "./sunucu.mts";

try {
  const deger = process.env[sahipEpostaOlayAnahtariEnvAdi]?.trim();
  if (!deger) throw new Error(`.env'de ${sahipEpostaOlayAnahtariEnvAdi} yok ya da boş.`);
  if (/[\r\n]/.test(deger))
    throw new Error(`${sahipEpostaOlayAnahtariEnvAdi} birden çok satır olamaz.`);
  if (!anahtarGecerliMi(deger))
    throw new Error(
      `${sahipEpostaOlayAnahtariEnvAdi} Resend'in "whsec_" ile başlayan imza anahtarı olmalı (base64, en az 16 bayt).`,
    );
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  const yol = sahipEpostaOlayAnahtariYolu();
  const adimlar = dosyaKurmaAdimlari({
    ortam: sahipOrtami,
    klasor: yol.slice(0, yol.lastIndexOf("/")),
    kullanici: sahipKullanicisi,
    dosya: sahipEpostaOlayAnahtari.dosya,
    baslik: `${sahipOrtami}/${sahipAdi}`,
  });
  await yayinKilidiyle(sunucu.ipv4, () => {
    const calistir = (komut: string, girdi: string) => {
      const sonuc = sshKomutu(sunucu.ipv4, komut, { girdi });
      if (sonuc.status !== 0) throw new Error(`Sunucuda kurulamadı: ${sonuc.stderr.trim()}`);
      return sonuc;
    };
    calistir("bash -s", adimlar.hazirla);
    calistir(adimlar.yaz, deger);
    process.stdout.write(calistir("bash -s", adimlar.bitir).stdout);
  });
  console.log("bilgi       kutu anahtarı bir sonraki yayında bağlar: pnpm sahip-paneli-yayinla");
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
