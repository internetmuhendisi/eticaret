// Destek hesabı ve hesabın açılış yolu gerçek veritabanıyla (kart 0461, karar 0261):
// - Destek hesabı tam yetkilidir, açılış yolu "destek"tir; sitede açık bir destek hesabı varken ikincisi açılmaz
//   (destek-var), kapatılınca yenisi açılır. Aynı anda iki açmadan biri geçer.
// - Destek hesabı şifreyle girişte ve şifre sıfırlama isteğinde kayıtlı olmayan e-posta gibidir; olağan hesap değildir.
// - Davetle gelen hesap "davet", sunucunun açtığı "sunucu" yazılır.
// - Değişiklik dosyasının doldurması (0090): davetin bağlı hesabı ya da kabul kaydı olan hesap "davet" olur, öteki
//   "sunucu" kalır.
// - Veritabanının denetimi kayıttaki listeyle aynıdır, kayıtta olmayan değeri reddeder.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { yoneticiAcilisYollari } from "../../../kayitlar/oturum.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { hesapSifresiniDogrula } from "../../oturum/servis.ts";
import { sifreSifirlamaIste } from "../../oturum/sifre-sifirlama.ts";
import { davetGonder, davetiKabulEt } from "../davet.ts";
import { roller, yoneticiler } from "../model.ts";
import {
  izniOlanYoneticiler,
  tamYetkiliYoneticiAc,
  tamYetkiliYoneticiEpostalari,
  yoneticiHesabiKapat,
} from "../servis.ts";

const ornekler = resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const ortak = globalThis as Record<symbol, unknown>;
let onceki: unknown;
beforeAll(() => {
  onceki = ortak[siteAnahtari];
  ortak[siteAnahtari] = site;
});
afterAll(() => {
  ortak[siteAnahtari] = onceki;
});

const sistem: DegisikligiYapan = { tur: "sistem", ad: "deneme" };
const sifre = "uzun-bir-deneme-sifresi";

const temizlenecekler: (() => Promise<void>)[] = [];
const siteAc = async (): Promise<Veritabani> => {
  const acilan = await denemeSitesiAc("destek-hesabi");
  temizlenecekler.push(acilan.sil);
  return acilan.vt;
};
afterEach(async () => {
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const yolu = async (vt: Veritabani, kimlik: string) => {
  const [satir] = await vt
    .select({ yol: yoneticiler.acilis_yolu })
    .from(yoneticiler)
    .where(eq(yoneticiler.kimlik, kimlik));
  return satir?.yol;
};

const anahtari = (baglanti: string) => {
  const anahtar = new URLSearchParams(new URL(baglanti).hash.slice(1)).get("anahtar");
  if (anahtar === null) throw new Error(`Bağlantıda anahtar yok: ${baglanti}`);
  return anahtar;
};

const hatasi = async (is: Promise<unknown>) => {
  const hata = await is.then(
    () => undefined,
    (yakalanan: unknown) => yakalanan,
  );
  if (!(hata instanceof BilinenHata)) throw new Error(`Bilinen hata beklenirdi: ${String(hata)}`);
  return hata;
};

describe("destek hesabı", () => {
  it("tam yetkili açılır, yolu destek; ikincisi açık destek varken açılmaz, kapatılınca açılır", async () => {
    const vt = await siteAc();
    const { hesapKimligi } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: "destek@ornek.test", sifre, acilisYolu: "destek" },
      sistem,
    );
    expect(await yolu(vt, hesapKimligi)).toBe("destek");
    const tamYetki = await vt.execute<{ tam: boolean }>(
      sql`select r.tam_yetki as tam from yonetici_rolleri yr join ${roller} r on r.kimlik = yr.rol_kimligi where yr.yonetici_kimligi = ${hesapKimligi}`,
    );
    expect(tamYetki.rows.map((r) => r.tam)).toEqual([true]);

    const hata = await hatasi(
      tamYetkiliYoneticiAc(
        vt,
        { eposta: "ikinci@ornek.test", sifre, acilisYolu: "destek" },
        sistem,
      ),
    );
    expect(hata.kod).toBe("is-kurali");
    expect(hata.ayrinti).toEqual([{ alan: "eposta", kod: "destek-var" }]);
    const [{ sayi } = { sayi: -1 }] = (
      await vt.execute<{ sayi: number }>(
        sql`select count(*)::int as sayi from yoneticiler where eposta = 'ikinci@ornek.test'`,
      )
    ).rows;
    expect(sayi).toBe(0);

    // Kapatmak için başka bir tam yetkili gerekir (son sahip kuralı).
    await tamYetkiliYoneticiAc(vt, { eposta: "sahip@ornek.test", sifre }, sistem);
    await yoneticiHesabiKapat(vt, { yoneticiKimligi: hesapKimligi }, sistem);
    const yeni = await tamYetkiliYoneticiAc(
      vt,
      { eposta: "ikinci@ornek.test", sifre, acilisYolu: "destek" },
      sistem,
    );
    expect(await yolu(vt, yeni.hesapKimligi)).toBe("destek");
  });

  it("aynı anda iki destek hesabı açmadan yalnız biri geçer", async () => {
    const vt = await siteAc();
    const sonuclar = await Promise.allSettled(
      ["a@ornek.test", "b@ornek.test"].map((eposta) =>
        tamYetkiliYoneticiAc(vt, { eposta, sifre, acilisYolu: "destek" }, sistem),
      ),
    );
    expect(sonuclar.filter((s) => s.status === "fulfilled")).toHaveLength(1);
    const [{ sayi } = { sayi: -1 }] = (
      await vt.execute<{ sayi: number }>(
        sql`select count(*)::int as sayi from yoneticiler where acilis_yolu = 'destek' and silinme_zamani is null`,
      )
    ).rows;
    expect(sayi).toBe(1);
  });

  it("şifreyle girişte ve şifre sıfırlamada kayıtlı olmayan e-posta gibidir; olağan hesap girer", async () => {
    const vt = await siteAc();
    await tamYetkiliYoneticiAc(
      vt,
      { eposta: "destek@ornek.test", sifre, acilisYolu: "destek" },
      sistem,
    );
    await tamYetkiliYoneticiAc(vt, { eposta: "olagan@ornek.test", sifre }, sistem);
    expect(
      await hesapSifresiniDogrula(vt, "yonetici", { eposta: "destek@ornek.test", sifre }),
    ).toBeNull();
    expect(
      await hesapSifresiniDogrula(vt, "yonetici", { eposta: "olagan@ornek.test", sifre }),
    ).not.toBeNull();
    const yol = "/yonetim/giris/sifre";
    expect(await sifreSifirlamaIste(vt, "yonetici", { eposta: "destek@ornek.test" }, yol)).toBe(
      "hesap-yok",
    );
    expect(await sifreSifirlamaIste(vt, "yonetici", { eposta: "olagan@ornek.test" }, yol)).toBe(
      "gonderildi",
    );
  });
});

describe("destek hesabı mağazanın sahibi ve alıcısı değildir", () => {
  it("bildirim ve e-posta alıcılarında yok; son sahip kuralında sayılmaz", async () => {
    const vt = await siteAc();
    const { hesapKimligi: destek } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: "destek@ornek.test", sifre, acilisYolu: "destek" },
      sistem,
    );
    const { hesapKimligi: sahip } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre, acilisYolu: "davet" },
      sistem,
    );
    expect(await tamYetkiliYoneticiEpostalari(vt)).toEqual(["sahip@ornek.test"]);
    expect(await izniOlanYoneticiler(vt, "ekip.gor")).toEqual([sahip]);
    expect(destek).not.toBe(sahip);
    // Destek hesabı açıkken bile mağazanın son sahibi kapatılamaz.
    const hata = await hatasi(yoneticiHesabiKapat(vt, { yoneticiKimligi: sahip }, sistem));
    expect(hata.ayrinti).toEqual([{ alan: "yonetici", kod: "son-sahip" }]);
  });
});

describe("açılış yolu", () => {
  it("davetle gelen davet, sunucunun açtığı sunucu yazılır", async () => {
    const vt = await siteAc();
    const { hesapKimligi: sahip } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre },
      sistem,
    );
    expect(await yolu(vt, sahip)).toBe("sunucu");
    const ben = { tur: "yonetici" as const, kimlik: sahip };
    const { baglanti } = await davetGonder(
      vt,
      { eposta: "gelen@ornek.test", roller: ["gorevli"], yenilemeYolu: "/yonetim/giris/davet" },
      ben,
    );
    const anahtar = anahtari(baglanti);
    await davetiKabulEt(vt, { anahtar, ad: "Gelen", sifre });
    const [gelen] = await vt
      .select({ kimlik: yoneticiler.kimlik })
      .from(yoneticiler)
      .where(eq(yoneticiler.eposta, "gelen@ornek.test"));
    expect(await yolu(vt, gelen?.kimlik ?? "")).toBe("davet");
  });

  it("değişiklik dosyasının doldurması: davetin hesabı ve kabul kaydı olan davet, öteki sunucu", async () => {
    const vt = await siteAc();
    const { hesapKimligi: sahip } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre },
      sistem,
    );
    const ben = { tur: "yonetici" as const, kimlik: sahip };
    const { baglanti } = await davetGonder(
      vt,
      { eposta: "gelen@ornek.test", roller: ["gorevli"], yenilemeYolu: "/yonetim/giris/davet" },
      ben,
    );
    await davetiKabulEt(vt, {
      anahtar: anahtari(baglanti),
      ad: "Gelen",
      sifre,
    });
    // Davet satırı temizlikle silinmiş, yalnız kabul kaydı kalmış hesap.
    const { baglanti: ikinci } = await davetGonder(
      vt,
      { eposta: "kayitli@ornek.test", roller: ["gorevli"], yenilemeYolu: "/yonetim/giris/davet" },
      ben,
    );
    await davetiKabulEt(vt, {
      anahtar: anahtari(ikinci),
      ad: "Kayıtlı",
      sifre,
    });
    await vt.execute(sql`delete from yonetici_davetleri where eposta = 'kayitli@ornek.test'`);
    // Değişiklikten önceki hâl: bütün satırlar varsayılan değerde.
    await vt.execute(sql`update yoneticiler set acilis_yolu = 'sunucu'`);
    const dosya = readFileSync(
      resolve(
        import.meta.dirname,
        "../../../veritabani/degisiklikler/0090_yonetici-acilis-yolu.sql",
      ),
      "utf8",
    );
    const doldurma = dosya
      .split("--> statement-breakpoint")
      .map((parca) => parca.trim())
      .find((parca) => parca.startsWith("UPDATE"));
    expect(doldurma).toBeDefined();
    // Satır depodaki dosyadandır, girdi taşımaz; değişiklik aracı gibi olduğu gibi çalıştırılır.
    await vt.$client.query(doldurma ?? "");
    const satirlar = await vt
      .select({ eposta: yoneticiler.eposta, yol: yoneticiler.acilis_yolu })
      .from(yoneticiler)
      .orderBy(yoneticiler.eposta);
    expect(satirlar).toEqual([
      { eposta: "gelen@ornek.test", yol: "davet" },
      { eposta: "kayitli@ornek.test", yol: "davet" },
      { eposta: "sahip@ornek.test", yol: "sunucu" },
    ]);
  });

  it("veritabanının denetimi kayıttaki listeyle aynı, kayıtta olmayanı reddeder", async () => {
    const vt = await siteAc();
    const tanim = await vt.execute<{ tanim: string }>(
      sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = 'yoneticiler_acilis_yolu'`,
    );
    const degerler = [...(tanim.rows[0]?.tanim ?? "").matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(degerler.sort()).toEqual([...yoneticiAcilisYollari].sort());
    const { hesapKimligi } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre },
      sistem,
    );
    await expect(
      vt.execute(sql`update yoneticiler set acilis_yolu = 'baska' where kimlik = ${hesapKimligi}`),
    ).rejects.toThrow();
  });
});
