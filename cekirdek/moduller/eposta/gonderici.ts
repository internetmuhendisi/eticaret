// E-posta gönderim hizmetinin bağlandığı TEK yer (kart 0032, karar 0050; gerçek hizmet kart 0060, karar 0225). Hizmet
// değişince yalnız bu dosya ve hizmet tablosu (cekirdek/kayitlar/eposta.ts) değişir; gerisi EpostaGondericisi türünü bilir.
//
// İki yol vardır:
// - Gerçek hizmet: EPOSTA_HIZMETI tablodaki bir hizmetin adıdır ve sitenin anahtarı (EPOSTA_ANAHTARI, dışarıdan gelen gizli
//   bilgi) vardır. Gönderici yalnız tablodaki sunucuya, şifreli bağlantıyla (STARTTLS zorunlu, sertifika doğrulanır)
//   bağlanır. İkisinden biri yoksa gönderici yoktur: tek yanlış .env satırı e-postayı dışarı göndermez.
// - Yerel posta kutusu (Mailpit): EPOSTA_SUNUCUSU yalnız posta-kutusu, localhost ve 127.0.0.1 olabilir; geliştirmede
//   e-posta gerçek kişilere gitmez.
// Hiçbiri yoksa gönderici yoktur, e-posta "gönderilmedi" kalır.
import { disaridanGizliBilgi } from "../../ayar-semasi/disaridan-gizli-bilgi.ts";
import {
  type EpostaHizmeti,
  epostaAyari,
  epostaHizmetiDegiskeni,
  epostaHizmetleri,
} from "../../kayitlar/eposta.ts";

export type EpostaIletisi = {
  kimden: { ad: string; adres: string };
  yanitAdresi?: string;
  kime: string;
  konu: string;
  metin: string;
  html: string;
  // Her denemede aynıdır: hizmet tekrarı bununla tanır.
  mesajKimligi: string;
};

// Hizmetin kabul cevabı (kart 0430): hizmet iletiye kimlik verdiyse o kimlik; teslim olayları onu taşır. Yerel kutu ve
// kimlik yazmayan cevap null verir. Sonucu okumayan çağıran için değişen bir şey yoktur.
export type EpostaSonucu = { hizmetKimligi: string | null };

// Sinyal gelince (süreç kapanıyor) gönderim beklenmez, iş sıraya döner.
export type EpostaGondericisi = (
  ileti: EpostaIletisi,
  sinyal?: AbortSignal,
) => Promise<EpostaSonucu | undefined> | Promise<void>;

// SMTP cevabından hizmetin iletiye verdiği kimlik (kart 0430). Kalıp hizmet tablosundadır, küçük harfe çevrilir.
export const hizmetKimligi = (hedef: GonderimHedefi, cevap: unknown): string | null => {
  if (hedef.tur !== "hizmet" || typeof cevap !== "string") return null;
  const eslesme = epostaHizmetleri[hedef.hizmet].iletiKimligiKalibi.exec(cevap.trim());
  return eslesme?.[1]?.toLowerCase() ?? null;
};

const ayarliAdres = (): string | undefined => {
  const { EPOSTA_SUNUCUSU: adres } = process.env;
  return adres;
};

const ayarliHizmet = (): string | undefined => process.env[epostaHizmetiDegiskeni];

const yerelSunucular = new Set(["posta-kutusu", "localhost", "127.0.0.1"]);

const hizmetMi = (ad: string): ad is EpostaHizmeti => Object.hasOwn(epostaHizmetleri, ad);

// Bağlanılacak yer: gerçek hizmet ya da yerel kutu. Gizli anahtar yalnız burada ve taşıyıcının ayarında durur.
export type GonderimHedefi =
  | { tur: "hizmet"; hizmet: EpostaHizmeti; anahtar: string }
  | { tur: "yerel"; sunucu: string; port: number };

export const gonderimHedefi = ({
  adres,
  hizmet,
  anahtar,
}: {
  adres: string | undefined;
  hizmet: string | undefined;
  anahtar: () => string | undefined;
}): GonderimHedefi | undefined => {
  if (hizmet !== undefined && hizmet !== "") {
    // Tanınmayan hizmet adı yerel kutuya düşmez: yanlış yazılmış ayar sessizce başka yere göndermesin.
    if (!hizmetMi(hizmet)) return undefined;
    const deger = anahtar();
    return deger === undefined ? undefined : { tur: "hizmet", hizmet, anahtar: deger };
  }
  if (!adres) return undefined;
  let sunucu: URL;
  try {
    sunucu = new URL(adres);
  } catch {
    return undefined;
  }
  if (sunucu.protocol !== "smtp:" || !yerelSunucular.has(sunucu.hostname)) return undefined;
  return { tur: "yerel", sunucu: sunucu.hostname, port: Number(sunucu.port) };
};

// nodemailer taşıyıcısının ayarı. Hizmette düz bağlantıya düşülmez (requireTLS), sertifika doğrulanır.
export const tasiyiciAyari = (hedef: GonderimHedefi) => {
  const ortak = {
    connectionTimeout: epostaAyari.sunucuZamanAsimiMs,
    greetingTimeout: epostaAyari.sunucuZamanAsimiMs,
    socketTimeout: epostaAyari.sunucuZamanAsimiMs,
    // E-postaya sunucudaki dosya ya da uzak adres içeriği eklenemez.
    disableFileAccess: true,
    disableUrlAccess: true,
  };
  if (hedef.tur === "yerel") {
    return { ...ortak, host: hedef.sunucu, port: hedef.port, secure: false, ignoreTLS: true };
  }
  const hizmet = epostaHizmetleri[hedef.hizmet];
  return {
    ...ortak,
    host: hizmet.sunucu,
    port: hizmet.port,
    secure: false,
    requireTLS: true,
    tls: { servername: hizmet.sunucu, rejectUnauthorized: true, minVersion: "TLSv1.2" as const },
    auth: { user: hizmet.kullanici, pass: hedef.anahtar },
  };
};

export const epostaGondericisi = (
  adres: string | undefined = ayarliAdres(),
  hizmet: string | undefined = ayarliHizmet(),
  anahtar: () => string | undefined = () => disaridanGizliBilgi("EPOSTA_ANAHTARI"),
): EpostaGondericisi | undefined => {
  const hedef = gonderimHedefi({ adres, hizmet, anahtar });
  if (hedef === undefined) return undefined;
  return async (ileti, sinyal) => {
    const { createTransport } = await import("nodemailer");
    // Sinyal kitaplık yüklenirken gelmiş olabilir: gönderim hiç başlamaz. Başlamış gönderim iptalden
    // sonra bağlanıp hata verirse onu yakalayan kimse kalmazdı (kart 0095, ölçüldü: ECONNREFUSED/CONN).
    sinyal?.throwIfAborted();
    const tasiyici = createTransport(tasiyiciAyari(hedef));
    const gonderim = tasiyici.sendMail({
      from: { name: ileti.kimden.ad, address: ileti.kimden.adres },
      ...(ileti.yanitAdresi === undefined ? {} : { replyTo: ileti.yanitAdresi }),
      to: ileti.kime,
      subject: ileti.konu,
      text: ileti.metin,
      html: ileti.html,
      messageId: ileti.mesajKimligi,
    });
    const sonuc = (bilgi: { response?: unknown }): EpostaSonucu => ({
      hizmetKimligi: hizmetKimligi(hedef, bilgi.response),
    });
    if (sinyal === undefined) return sonuc(await gonderim);
    let dinleyici: (() => void) | undefined;
    const durduruldu = new Promise<never>((_, reddet) => {
      dinleyici = () => {
        // Bırakılan gönderimin sonraki hatası kimseye ulaşmaz; bağlantı da açık kalmaz.
        gonderim.catch(() => {});
        tasiyici.close();
        reddet(sinyal.reason);
      };
      sinyal.addEventListener("abort", dinleyici, { once: true });
    });
    try {
      return sonuc(await Promise.race([gonderim, durduruldu]));
    } finally {
      if (dinleyici) sinyal.removeEventListener("abort", dinleyici);
    }
  };
};

// Bu sitenin e-postası gerçekten gider mi (kart 0240): gönderici bağlı ve sitenin gönderen adresi var. "E-postanıza
// gönderdik" diyen ekran bunu sorar; gönderim de aynı iki koşulda "gönderilmedi" yazar (gonderim.ts).
export const epostaGidebilirMi = (ayarlar: {
  epostaGonderenAdresi?: string | undefined;
}): boolean => {
  if (ayarlar.epostaGonderenAdresi === undefined) return false;
  try {
    return epostaGondericisi() !== undefined;
  } catch {
    // Anahtar dosyası verilmiş ama okunamıyor: ekran "gönderdik" demez. Hata gönderim işinde kaydedilir.
    return false;
  }
};
