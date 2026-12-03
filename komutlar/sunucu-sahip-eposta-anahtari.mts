// Sahip panelinin e-posta hizmeti anahtarını sunucuya kurar (kart 0400, karar 0241): bekçilerin uyarı e-postası bu
// anahtarla gider.
//
//   pnpm sunucu-sahip-eposta-anahtari
//
// Değer .env'deki SAHIP_EPOSTA_ANAHTARI satırından okunur ve sunucuya ssh'ın girdisinden gider: komut satırında,
// ekranda ve günlükte görünmez. Dosya sahip panelinin kutu kullanıcısına aittir, yalnız o okur (0400). Kutu dosyayı
// bir sonraki yayında bağlar (pnpm sahip-paneli-yayinla).
import { dosyaKurmaAdimlari } from "./gizli-bilgi.mts";
import { yayinKilidiyle } from "./on-kapi.mts";
import { sahipAdi, sahipKullanicisi, sahipOrtami } from "./sahip-paneli-adlari.mts";
import {
  sahipEpostaAnahtari,
  sahipEpostaAnahtariEnvAdi,
  sahipEpostaAnahtariYolu,
} from "./sahip-paneli-yayini.mts";
import { kayitlariOku, sshKomutu } from "./sunucu.mts";

try {
  const deger = process.env[sahipEpostaAnahtariEnvAdi]?.trim();
  if (!deger) throw new Error(`.env'de ${sahipEpostaAnahtariEnvAdi} yok ya da boş.`);
  if (/[\r\n]/.test(deger))
    throw new Error(`${sahipEpostaAnahtariEnvAdi} birden çok satır olamaz.`);
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  const yol = sahipEpostaAnahtariYolu();
  const adimlar = dosyaKurmaAdimlari({
    ortam: sahipOrtami,
    klasor: yol.slice(0, yol.lastIndexOf("/")),
    kullanici: sahipKullanicisi,
    dosya: sahipEpostaAnahtari.dosya,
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
