// Sunucuda sahip panelinin veritabanını günceller ve altyapı sahibinin hesabını açar (kart 0398, karar 0237).
// Çekirdeğin görüntüsünde tek dosya olarak durur (/uygulama/sahip/sunucuda.mjs), değişiklik dosyaları yanındaki
// degisiklikler/ klasöründedir. Komut sahip panelinin kutu kullanıcısıyla, sahip panelinin ağında ve gizli bilgi
// dosyasıyla, günlüğü kapalı geçici kutuda çalışır (komutlar/sahip-paneli-yayini.mts):
//   node sahip/sunucuda.mjs guncelle
//   node sahip/sunucuda.mjs hesap-ac <e-posta>
//   node sahip/sunucuda.mjs hesap-sayisi
//   node sahip/sunucuda.mjs sifre-yenile [iki-asama-sifirla]   (kart 0408)
//   node sahip/sunucuda.mjs olay-haberi-denemesi              (kart 0442; çalışan sahip kutusunda, docker exec ile)
//   node sahip/sunucuda.mjs acik-olaylar                      (kart 0443)
//   node sahip/sunucuda.mjs olay-kapat <kimlik>   < not.json  (kart 0443; not standart girdiden, beş alanlı JSON)
//   node sahip/sunucuda.mjs olay-ac               < olay.json (kart 0443; panelin "Olay aç" alanları)
//   node sahip/sunucuda.mjs olay-haberi <kimlik>  < haber.json (kart 0443; panelin haber penceresinin alanları)
// Olay kapatma panelin ekranının servisiyle (olayiKapat) kapatır, kapatan "sunucu-araci" yazılır; veritabanına elle
// yazılmaz. Pnpm komutları: sunucu-sahip-acik-olaylar, sunucu-sahip-olay-kapat (komutlar/sunucu-sahip-olay.mts).
// Olay haberi denemesi yalnız geçici deneme sitesine (olayHaberiDenemeYeri) haber gönderir: olayı açar, haberi panelin
// servisiyle gönderir, olayı deneme notuyla kapatır. Ana anahtar, gönderici ve sunucu kayıtları kutunun kendisinindir.
// Adres yalnız gizliBilgi() ile okunur ve ekrana basılmaz; adres sahip panelinin değilse hiçbir şey yapılmaz. Şifreyi
// hesap-ac ve sifre-yenile burada üretir, yalnız standart çıktıya bir kez yazar.
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { isNull } from "drizzle-orm";
import { gizliBilgi } from "../cekirdek/ayar-semasi/gizli-bilgi.ts";
import { BilinenHata } from "../cekirdek/kapi/zarf.ts";
import { baglan, baglantiyiKapat } from "../cekirdek/veritabani/baglanti.ts";
import { siteVeritabaniniGuncelle } from "../cekirdek/veritabani/guncelle.ts";
import { olayHaberiDenemeYeri, sahipPaneliAdi, sahipVeritabaniAdi } from "./ad.ts";
import { sahipHesabiAc, sahipSifresiniYenile } from "./hesap.ts";
import {
  acikOlaylar,
  aractanHaberGonder,
  aractanOlayKapat,
  haberGirdisiniOku,
  kapanisNotunuOku,
  olayGirdisiniOku,
} from "./olaylar/arac.ts";
import { haberGonder } from "./olaylar/haber.ts";
import { haberBaglami } from "./olaylar/haber-baglami.ts";
import { olayAc, olayAyrintisi, olayiKapat } from "./olaylar/servis.ts";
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
  bulunamadi: "Sahip panelinde hesap yok. Önce hesabı açın.",
};

const olayHataMesajlari: Record<string, string> = {
  dogrulama: "Kapanış notu geçersiz; hiçbir şey yazılmadı.",
  bulunamadi: "Olay bulunamadı.",
  "is-kurali": "Olay kapanamadı",
  cakisma: "Olay bu arada değişti; yeniden deneyin.",
};

// Görüntüde değişiklik dosyaları bu dosyanın yanındadır; kaynakta sahip panelinin kendi klasöründe.
const degisiklikKlasoru =
  process.env["SAHIP_DEGISIKLIK_KLASORU"] ?? join(import.meta.dirname, "degisiklikler");

const [islem, eposta, ...ekler] = process.argv.slice(2);

const girdiyiOku = async (): Promise<string> => {
  const parcalar: Buffer[] = [];
  for await (const parca of process.stdin) parcalar.push(parca as Buffer);
  return Buffer.concat(parcalar).toString("utf8");
};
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
  } else if (
    islem === "sifre-yenile" &&
    ekler.length === 0 &&
    (eposta === undefined || eposta === "iki-asama-sifirla")
  ) {
    const sifre = randomBytes(24).toString("base64url");
    const ikiAsamaSifirla = eposta === "iki-asama-sifirla";
    const hesap = await sahipSifresiniYenile(veritabani, { sifre, ikiAsamaSifirla });
    yaz(`yenilendi   sahip paneli: ${hesap.eposta}`);
    yaz(`şifre       ${sifre}`);
    yaz(
      ikiAsamaSifirla
        ? "Eski şifre ve oturumlar geçmez. İki aşamalı giriş sıfırlandı: ilk girişte yeniden kurulur."
        : "Eski şifre ve oturumlar geçmez. Şifre bir daha gösterilmez, güvenli bir yere yazın.",
    );
  } else if (islem === "olay-haberi-denemesi" && eposta === undefined) {
    const an = new Date();
    const olay = await olayAc(
      veritabani,
      {
        baslik: "Deneme: mağaza sahibine olay haberi (kart 0442)",
        tur: "site-erisilemez",
        onem: "dusuk",
        siteler: [olayHaberiDenemeYeri],
        baslangic: null,
      },
      an,
    );
    const surum = async () => (await olayAyrintisi(veritabani, olay))?.olay.surum ?? 0;
    try {
      const sonuc = await haberGonder(
        veritabani,
        haberBaglami(),
        {
          olay,
          surum: await surum(),
          yer: olayHaberiDenemeYeri,
          tur: "acilis",
          konu: "Deneme: altyapıdan haber",
          metin:
            "Bu bir deneme haberidir; sitenizde bir sorun yok.\n\nAltyapıdan gelen haberlerin panelinize ve e-postanıza ulaştığını ölçüyoruz.",
        },
        new Date(),
      );
      yaz(
        `haber       kimlik=${sonuc.kimlik} panel=${sonuc.panel} eposta=${sonuc.eposta} alici=${sonuc.alici}`,
      );
    } finally {
      await olayiKapat(
        veritabani,
        olay,
        await surum(),
        {
          neOldu: "Bilerek yapılan deneme: geçici deneme sitesine olay haberi gönderildi.",
          neden: "Kart 0442'nin ölçümü; gerçek bir sorun yok.",
          yapilanlar: "Haber panelin servisiyle gönderildi, deneme sitesi sonra kaldırıldı.",
          etkisi: "Yok; gerçek bir mağaza etkilenmedi.",
          acilanKartlar: "Yok (kart 0442).",
        },
        new Date(),
        "sunucu-araci",
      );
      yaz(`olay        ${olay} kapandı`);
      await baglantiyiKapat();
    }
  } else if (islem === "acik-olaylar" && eposta === undefined) {
    for (const o of await acikOlaylar(veritabani)) {
      yaz(`acik        ${o.kimlik} ${o.fark.toISOString()} ${o.baslik}`);
    }
  } else if (islem === "olay-ac" && eposta === undefined) {
    const kimlik = await olayAc(veritabani, olayGirdisiniOku(await girdiyiOku()), new Date());
    yaz(`acildi      ${kimlik}`);
  } else if (islem === "olay-haberi" && eposta !== undefined && ekler.length === 0) {
    const sonuc = await aractanHaberGonder(
      veritabani,
      haberBaglami(),
      eposta,
      haberGirdisiniOku(await girdiyiOku()),
      new Date(),
    );
    yaz(
      `haber       kimlik=${sonuc.kimlik} panel=${sonuc.panel} eposta=${sonuc.eposta} alici=${sonuc.alici}`,
    );
    // Haber çekirdeğin ortak bağlantısını da açar (deneme komutuyla aynı).
    await baglantiyiKapat();
  } else if (islem === "olay-kapat" && eposta !== undefined && ekler.length === 0) {
    await aractanOlayKapat(veritabani, eposta, kapanisNotunuOku(await girdiyiOku()), new Date());
    yaz(`kapandi     ${eposta.toLowerCase()} (kapatan: sunucu aracı)`);
  } else if (islem === "hesap-sayisi") {
    const satirlar = await veritabani
      .select({ kimlik: yoneticiler.kimlik })
      .from(yoneticiler)
      .where(isNull(yoneticiler.silinme_zamani));
    yaz(`hesap-sayisi ${satirlar.length}`);
  } else {
    hata(
      "Kullanım: node sahip/sunucuda.mjs guncelle | hesap-ac <e-posta> | hesap-sayisi | sifre-yenile [iki-asama-sifirla] | olay-haberi-denemesi | acik-olaylar | olay-ac | olay-haberi <kimlik> | olay-kapat <kimlik>",
    );
  }
} catch (sorun) {
  if (
    (islem === "olay-kapat" || islem === "olay-ac" || islem === "olay-haberi") &&
    sorun instanceof BilinenHata
  ) {
    // Girdinin ve olayın hatası: alanın adı ve kodu (too_small, too_big, kisisel-veri, yer-tutucu, satista-degil,
    // olay-kapandi). Hiçbir şey yazılmaz.
    const ayrinti = Array.isArray(sorun.ayrinti)
      ? (sorun.ayrinti as { alan: string; kod: string }[])
          .map((a) => `${a.alan || "-"}:${a.kod}`)
          .join(", ")
      : "";
    hata(`${olayHataMesajlari[sorun.kod] ?? sorun.kod}${ayrinti === "" ? "" : ` (${ayrinti})`}`);
  } else {
    const mesaj = sorun instanceof BilinenHata ? hataMesajlari[sorun.kod] : undefined;
    hata(mesaj ?? (sorun as Error).message);
  }
} finally {
  await veritabani.$client.end();
}
