// Sunucuda sahip panelinin veritabanını günceller ve altyapı sahibinin hesabını açar (kart 0398, karar 0237).
// Çekirdeğin görüntüsünde tek dosya olarak durur (/uygulama/sahip/sunucuda.mjs), değişiklik dosyaları yanındaki
// degisiklikler/ klasöründedir. Komut sahip panelinin kutu kullanıcısıyla, sahip panelinin ağında ve gizli bilgi
// dosyasıyla, günlüğü kapalı geçici kutuda çalışır (komutlar/sahip-paneli-yayini.mts):
//   node sahip/sunucuda.mjs guncelle
//   node sahip/sunucuda.mjs hesap-ac <e-posta>
//   node sahip/sunucuda.mjs hesap-sayisi
// Adres yalnız gizliBilgi() ile okunur ve ekrana basılmaz; adres sahip panelinin değilse hiçbir şey yapılmaz. Şifreyi
// hesap-ac burada üretir, yalnız standart çıktıya bir kez yazar.
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { isNull } from "drizzle-orm";
import { gizliBilgi } from "../cekirdek/ayar-semasi/gizli-bilgi.ts";
import { BilinenHata } from "../cekirdek/kapi/zarf.ts";
import { baglan } from "../cekirdek/veritabani/baglanti.ts";
import { siteVeritabaniniGuncelle } from "../cekirdek/veritabani/guncelle.ts";
import { sahipPaneliAdi, sahipVeritabaniAdi } from "./ad.ts";
import { sahipHesabiAc } from "./hesap.ts";
import { yoneticiler } from "./veritabani/tablolar.ts";

const yaz = (satir: string): void => {
  process.stdout.write(`${satir}\n`);
};
const hata = (satir: string): void => {
  process.stderr.write(`${satir}\n`);
  process.exitCode = 1;
};

const hataMesajlari: Record<string, string> = {
  dogrulama: "E-posta geçersiz.",
  cakisma: "Sahip panelinde zaten bir hesap var. Panelde yalnız altyapı sahibinin tek hesabı olur.",
};

// Görüntüde değişiklik dosyaları bu dosyanın yanındadır; kaynakta sahip panelinin kendi klasöründe.
const degisiklikKlasoru =
  process.env["SAHIP_DEGISIKLIK_KLASORU"] ?? join(import.meta.dirname, "degisiklikler");

const [islem, eposta] = process.argv.slice(2);
const adres = new URL(gizliBilgi("VERITABANI_ADRESI"));
if (
  decodeURIComponent(adres.username) !== sahipVeritabaniAdi ||
  decodeURIComponent(adres.pathname.slice(1)) !== sahipVeritabaniAdi
) {
  hata("Veritabanı adresi sahip panelinin değil, hiçbir şey yapılmadı.");
  process.exit(1);
}

const veritabani = baglan(adres.href);
try {
  if (islem === "guncelle") {
    const { once, sonra } = await siteVeritabaniniGuncelle(
      veritabani,
      sahipPaneliAdi,
      degisiklikKlasoru,
    );
    yaz(`guncellendi ${sahipVeritabaniAdi} yeni=${sonra - once} toplam=${sonra}`);
  } else if (islem === "hesap-ac" && eposta) {
    const sifre = randomBytes(24).toString("base64url");
    await sahipHesabiAc(veritabani, { eposta, sifre });
    yaz(`açıldı      sahip paneli: ${eposta}`);
    yaz(`şifre       ${sifre}`);
    yaz(
      "Şifre bir daha gösterilmez, güvenli bir yere yazın. İlk girişte iki aşamalı giriş kurulur.",
    );
  } else if (islem === "hesap-sayisi") {
    const satirlar = await veritabani
      .select({ kimlik: yoneticiler.kimlik })
      .from(yoneticiler)
      .where(isNull(yoneticiler.silinme_zamani));
    yaz(`hesap-sayisi ${satirlar.length}`);
  } else {
    hata("Kullanım: node sahip/sunucuda.mjs guncelle | hesap-ac <e-posta> | hesap-sayisi");
  }
} catch (sorun) {
  const mesaj = sorun instanceof BilinenHata ? hataMesajlari[sorun.kod] : undefined;
  hata(mesaj ?? (sorun as Error).message);
} finally {
  await veritabani.$client.end();
}
