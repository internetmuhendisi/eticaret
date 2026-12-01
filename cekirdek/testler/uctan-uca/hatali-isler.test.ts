// Hatalı işler ekranı tarayıcıda (kart 0059): mağaza sahibi menüden klavyeyle gelir, testin iki hatalı işini görür
// (girdi görünmez), birini boşlukla seçip onayla yeniden dener, ötekini siler; sonuç odakta. Liste, seçimli liste,
// onay penceresi iki renkte ve üç genişlikte taranır, yana kaymaz, konsolda hata yok. Paylaşılan veritabanında başka
// hatalı iş olabilir: test kendi işlerini benzersiz hata metniyle bulur. Tarayıcı testlerinde arka plan süreci yoktur:
// yeniden kuyruğa alınan iş beklemede kalır, test sonunda siler.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { inArray } from "drizzle-orm";
import { hataliIsSayisi } from "../../arka-plan-isleri/hatali-isler";
import { arkaPlanIsleri } from "../../arka-plan-isleri/model";
import { isDurumu } from "../../kayitlar/arka-plan";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { hataliIslerAdresi } from "../../yonetim-paneli/adresler";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;
const islerim: string[] = [];

test.afterAll(async () => {
  if (islerim.length > 0) {
    await vt.delete(arkaPlanIsleri).where(inArray(arkaPlanIsleri.kimlik, islerim));
  }
  await vt.$client.end();
});

const ikiRenkUcGenislik = async (page: Page, ne: string) => {
  for (const renk of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: renk });
    for (const boyut of genislikler) {
      await page.setViewportSize(boyut);
      await tara(page, `${ne} ${renk} ${boyut.width}`);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `${ne} ${renk} ${boyut.width} yana kaymaz`,
      ).toBe(true);
    }
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1280, height: 900 });
};

const gizliEposta = "gizli-musteri@ornek.test";
const hataliIsAc = async (tur: string, hata: string) => {
  const [satir] = await vt
    .insert(arkaPlanIsleri)
    .values({
      tur,
      girdi: { alici: gizliEposta },
      durum: isDurumu.hata,
      deneme_sayisi: 3,
      en_cok_deneme: 3,
      son_hata: hata,
      bitis_zamani: new Date(),
    })
    .returning({ kimlik: arkaPlanIsleri.kimlik });
  if (satir === undefined) throw new Error("İş yazılmadı.");
  islerim.push(satir.kimlik);
  return satir.kimlik;
};

test("hatalı işler: menüden klavyeyle, girdi görünmez, boşlukla seçip yeniden dene ve sil; tarama", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const hatalar = konsoluDinle(page);
  const ek = randomBytes(4).toString("hex");
  const hataA = `Deneme hatası A ${ek}`;
  const hataB = `Deneme hatası B ${ek}`;
  const a = await hataliIsAc("trendyol-baglanti-yoklamasi", hataA);
  const b = await hataliIsAc("eposta-gonder", hataB);
  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await paneleGir(page, yoneticiAc());

  const menu = page.getByRole("navigation", { name: metin("yonetim.cerceve.menu") });
  // Menüde hatalı iş sayısı (taslak): ekran okuyucu yazısı veritabanındaki sayıyla.
  const baglanti = menu.getByRole("link", {
    name: new RegExp(`^${metin("yonetim.sayfa.hataliIsler.ad")}`),
  });
  await expect(baglanti).toHaveAccessibleName(
    `${metin("yonetim.sayfa.hataliIsler.ad")} ${doldur(metin("yonetim.hataliIsler.menuSayisi"), {
      sayi: String(await hataliIsSayisi(vt)),
    })}`,
  );
  await baglanti.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${hataliIslerAdresi}$`));
  await sayfaHazir(page);

  const satirA = page.getByRole("row").filter({ hasText: hataA });
  const satirB = page.getByRole("row").filter({ hasText: hataB });
  await expect(satirA).toContainText(
    metin("yonetim.hataliIsler.isTuru.trendyol-baglanti-yoklamasi"),
  );
  await expect(satirB).toContainText(metin("yonetim.hataliIsler.isTuru.eposta-gonder"));
  // E-posta işi son hatada kaydını kapatır: yeniden denenemez yazar.
  await expect(satirB).toContainText(metin("yonetim.hataliIsler.yenidenDenenemez"));
  await expect(satirA).not.toContainText(metin("yonetim.hataliIsler.yenidenDenenemez"));
  await expect(satirA).toContainText("3 / 3");
  await expect(page.locator("main")).not.toContainText(gizliEposta);
  await ikiRenkUcGenislik(page, "hatalı işler listesi");

  // Yeniden dene: boşlukla seçim, çubuk, onay penceresi, sonuç odakta; iş kuyrukta bekler.
  const secA = satirA.getByRole("checkbox");
  await secA.focus();
  await page.keyboard.press("Space");
  await expect(secA).toBeChecked();
  const cubuk = page.getByRole("region", { name: metin("yonetim.liste.topluIslem") });
  await expect(cubuk).toBeVisible();
  await ikiRenkUcGenislik(page, "seçimli hatalı işler");
  await cubuk
    .getByRole("button", { name: metin("yonetim.hataliIsler.islem.yeniden-dene.ad") })
    .click();
  const onay = page.getByRole("alertdialog");
  await expect(onay).toContainText(
    doldur(metin("yonetim.hataliIsler.islem.yeniden-dene.baslik"), { sayi: "1" }),
  );
  await tara(page, "yeniden dene onayı");
  await onay
    .getByRole("button", { name: metin("yonetim.hataliIsler.islem.yeniden-dene.onay") })
    .click();
  const sonucA = doldur(metin("yonetim.hataliIsler.islem.yeniden-dene.basari"), { sayi: "1" });
  await expect(page.getByText(sonucA)).toBeVisible();
  await expect(page.locator(":focus")).toContainText(sonucA);
  await expect(satirA).toHaveCount(0);
  const durumlar = async () =>
    Object.fromEntries(
      (
        await vt
          .select({ kimlik: arkaPlanIsleri.kimlik, durum: arkaPlanIsleri.durum })
          .from(arkaPlanIsleri)
          .where(inArray(arkaPlanIsleri.kimlik, [a, b]))
      ).map((s) => [s.kimlik, s.durum]),
    );
  expect(await durumlar()).toEqual({ [a]: isDurumu.bekliyor, [b]: isDurumu.hata });

  // Sil: onayla, iş kalkar.
  const secB = satirB.getByRole("checkbox");
  await secB.focus();
  await page.keyboard.press("Space");
  await cubuk.getByRole("button", { name: metin("yonetim.hataliIsler.islem.sil.ad") }).click();
  await expect(onay).toContainText(
    doldur(metin("yonetim.hataliIsler.islem.sil.baslik"), { sayi: "1" }),
  );
  await tara(page, "sil onayı");
  await onay.getByRole("button", { name: metin("yonetim.hataliIsler.islem.sil.onay") }).click();
  const sonucB = doldur(metin("yonetim.hataliIsler.islem.sil.basari"), { sayi: "1" });
  await expect(page.locator(":focus")).toContainText(sonucB);
  await expect(satirB).toHaveCount(0);
  expect(await durumlar()).toEqual({ [a]: isDurumu.bekliyor });
  expect(hatalar).toEqual([]);
});
