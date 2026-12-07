// Sahip panelinin e-postalarının teslim durumu gerçek veritabanıyla (kart 0430, karar 0254): olay ucu yalnız geçerli
// Svix imzasıyla ve imzayı gövdeden önce sorarak yazar; dört olay türü kayda doğru yazılır, önceliği düşük olay durumu
// değiştirmez, aynı olay ikinci kez yazılmaz; tanınmayan tür, sahip panelinin olmayan ileti ve bozuk gövde hiçbir şey
// yazmaz. Yerel veritabanı kutusu açık olmalı (pnpm veritabani-baslat).
import { randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { baglan, baglantiyiKapat, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { kilitBekleyeniGor } from "../../../cekirdek/veritabani/testler/kilit-bekleyen";
import { epostaTeslimiKarari } from "../../bekci/kurallar";
import { epostaOlayiUcu } from "../../kapi/eposta-olayi";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import { anahtarGecerliMi, imzaDenetle, imzala } from "../imza";
import { epostaTeslimiAyari } from "../kayit";
import { sahipEpostaBekleyenOlaylari, sahipEpostalari, sahipEpostaOlaylari } from "../model";
import {
  aliciKisalt,
  epostalariTemizle,
  epostayiKaydet,
  kaynaklarinTeslimi,
  olayiIsle,
  sonTeslim,
} from "../servis";

const ad = `sahip_teslim_${randomBytes(4).toString("hex")}`;
const vtSifresi = randomBytes(24).toString("base64url");
const anahtar = `whsec_${randomBytes(24).toString("base64")}`;
let vt: Veritabani;
const eskiAdres = process.env["VERITABANI_ADRESI"];
const eskiAnahtar = process.env["EPOSTA_OLAY_ANAHTARI"];

const resendOlayi = (tur: string, kimlik: string, an = "2026-12-07T10:00:00.000Z") =>
  JSON.stringify({
    type: tur,
    created_at: an,
    data: { email_id: kimlik, to: ["gizli@ornek.test"], subject: "Konu" },
  });

let sira = 0;
const istek = (
  govde: string,
  basliklar: { kimlik?: string; zaman?: number; imza?: string | null } = {},
) => {
  const kimlik = basliklar.kimlik ?? `msg_${randomBytes(8).toString("hex")}`;
  const zaman = basliklar.zaman ?? Math.floor(Date.now() / 1000);
  const imza =
    basliklar.imza === undefined ? imzala(govde, kimlik, zaman, anahtar) : basliklar.imza;
  return epostaOlayiUcu(
    new Request("https://sahip.test/kapi/herkese-acik/eposta-olayi", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `10.97.0.${++sira % 250}`,
        "svix-id": kimlik,
        "svix-timestamp": String(zaman),
        ...(imza === null ? {} : { "svix-signature": imza }),
      },
      body: govde,
    }),
  );
};
const zarf = async (y: Response) =>
  (await y.json()) as { basarili: boolean; veri?: { durum: string }; hata?: { kod: string } };

const yeniEposta = async (tur: "denetim" | "uyari-acilis" = "denetim") => {
  const hizmetKimligi = randomUUID();
  const kaynak = randomUUID();
  await epostayiKaydet(vt, { tur, kaynak, alici: "altyapi@ornek.test", hizmetKimligi });
  return { hizmetKimligi, kaynak };
};
const satiri = async (hizmetKimligi: string) =>
  (
    await vt.select().from(sahipEpostalari).where(eq(sahipEpostalari.hizmet_kimligi, hizmetKimligi))
  )[0];

beforeAll(async () => {
  await denemeVeritabaniAc(ad, vtSifresi);
  const sahipAdresi = adres(ad, vtSifresi, ad);
  vt = baglan(sahipAdresi);
  await sahipVeritabaniniGuncelle(vt);
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = sahipAdresi;
  process.env["EPOSTA_OLAY_ANAHTARI"] = anahtar;
});

afterAll(async () => {
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = eskiAdres;
  if (eskiAnahtar === undefined) delete process.env["EPOSTA_OLAY_ANAHTARI"];
  else process.env["EPOSTA_OLAY_ANAHTARI"] = eskiAnahtar;
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

beforeEach(async () => {
  await vt.delete(sahipEpostaBekleyenOlaylari);
  await vt.delete(sahipEpostalari);
});

describe("imza", () => {
  const govde = resendOlayi("email.delivered", randomUUID());
  const simdi = new Date("2026-12-07T10:00:00Z");
  const zaman = Math.floor(simdi.getTime() / 1000);
  const b = (imza: string | null, z = String(zaman)) => ({ kimlik: "msg_1", zaman: z, imza });

  it("doğru imza geçer; birden çok imzadan biri tutarsa da geçer", () => {
    const imza = imzala(govde, "msg_1", zaman, anahtar);
    expect(imzaDenetle(govde, b(imza), anahtar, simdi)).toBe("gecerli");
    expect(imzaDenetle(govde, b(`v1,eski== ${imza}`), anahtar, simdi)).toBe("gecerli");
  });

  it("değişmiş gövde, başka anahtar, başka kimlik, eksik başlık ve tanınmayan sürüm geçmez", () => {
    const imza = imzala(govde, "msg_1", zaman, anahtar);
    expect(imzaDenetle(`${govde} `, b(imza), anahtar, simdi)).toBe("gecersiz");
    const baska = `whsec_${randomBytes(24).toString("base64")}`;
    expect(imzaDenetle(govde, b(imza), baska, simdi)).toBe("gecersiz");
    expect(
      imzaDenetle(govde, { kimlik: "msg_2", zaman: String(zaman), imza }, anahtar, simdi),
    ).toBe("gecersiz");
    expect(imzaDenetle(govde, b(null), anahtar, simdi)).toBe("eksik");
    expect(imzaDenetle(govde, b(imza.replace("v1,", "v2,")), anahtar, simdi)).toBe("gecersiz");
  });

  it("anahtar yoksa ya da whsec_ değilse geçmez", () => {
    const imza = imzala(govde, "msg_1", zaman, anahtar);
    expect(imzaDenetle(govde, b(imza), undefined, simdi)).toBe("gecersiz");
    expect(imzaDenetle(govde, b(imza), anahtar.slice("whsec_".length), simdi)).toBe("gecersiz");
  });

  it("boş ya da bozuk çözülen anahtar geçmez: boş anahtarla kurulan imza reddedilir", () => {
    for (const bozuk of ["whsec_", "whsec_!!!!", "whsec_YWJj", "whsec_abc"]) {
      expect(anahtarGecerliMi(bozuk)).toBe(false);
      const imza = imzala(govde, "msg_1", zaman, bozuk);
      expect(imzaDenetle(govde, b(imza), bozuk, simdi)).toBe("gecersiz");
    }
    expect(anahtarGecerliMi(anahtar)).toBe(true);
  });

  it("zamanı toleransın dışındaki olay geçmez, sınırda geçer", () => {
    const tolerans = epostaTeslimiAyari.imzaToleransiSaniye;
    for (const [fark, sonuc] of [
      [tolerans, "gecerli"],
      [-tolerans, "gecerli"],
      [tolerans + 1, "eski"],
      [-(tolerans + 1), "eski"],
    ] as const) {
      const z = zaman - fark;
      const imza = imzala(govde, "msg_1", z, anahtar);
      expect(imzaDenetle(govde, b(imza, String(z)), anahtar, simdi)).toBe(sonuc);
    }
    expect(imzaDenetle(govde, b("v1,x", "1e9"), anahtar, simdi)).toBe("gecersiz");
  });
});

describe("olay ucu", () => {
  it("imzasız, yanlış imzalı, eski zamanlı ve anahtarsız olay oturum-yok alır; hiçbir şey yazılmaz", async () => {
    const { hizmetKimligi } = await yeniEposta();
    const govde = resendOlayi("email.bounced", hizmetKimligi);
    const yanlis = `whsec_${randomBytes(24).toString("base64")}`;
    const eski = Math.floor(Date.now() / 1000) - epostaTeslimiAyari.imzaToleransiSaniye - 60;
    for (const y of [
      await istek(govde, { imza: null }),
      await istek(govde, { imza: imzala(govde, "msg_x", Math.floor(Date.now() / 1000), yanlis) }),
      await istek(govde, { zaman: eski }),
    ]) {
      expect(y.status).toBe(401);
      expect((await zarf(y)).hata?.kod).toBe("oturum-yok");
    }
    delete process.env["EPOSTA_OLAY_ANAHTARI"];
    try {
      expect((await zarf(await istek(govde))).hata?.kod).toBe("oturum-yok");
    } finally {
      process.env["EPOSTA_OLAY_ANAHTARI"] = anahtar;
    }
    expect(await vt.select().from(sahipEpostaOlaylari)).toHaveLength(0);
    expect(await vt.select().from(sahipEpostaBekleyenOlaylari)).toHaveLength(0);
    expect((await satiri(hizmetKimligi))?.durum).toBeNull();
  });

  it("satırından önce gelen olay satır yazılınca uygulanır ve bekleyenden silinir", async () => {
    const hizmetKimligi = randomUUID();
    expect(
      (await zarf(await istek(resendOlayi("email.suppressed", hizmetKimligi.toUpperCase())))).veri
        ?.durum,
    ).toBe("bekletildi");
    await olayiIsle(vt, "erken-2", resendOlayi("email.delivery_delayed", hizmetKimligi));
    await epostayiKaydet(vt, {
      tur: "uyari-acilis",
      kaynak: randomUUID(),
      alici: "altyapi@ornek.test",
      hizmetKimligi,
    });
    expect((await satiri(hizmetKimligi))?.durum).toBe("engellendi");
    expect(await vt.select().from(sahipEpostaOlaylari)).toHaveLength(2);
    expect(await vt.select().from(sahipEpostaBekleyenOlaylari)).toHaveLength(0);
  });

  it("aynı iletinin kaydı ve olayı sırayla çalışır: olay kaybolmaz (sıra kurularak)", async () => {
    const hizmetKimligi = randomUUID();
    let birak!: () => void;
    const bekle = new Promise<void>((r) => {
      birak = r;
    });
    let alindi!: () => void;
    const kilitAlindi = new Promise<void>((r) => {
      alindi = r;
    });
    const tutan = vt.transaction(async (islem) => {
      await islem.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`sahip-eposta:${hizmetKimligi}`}))`,
      );
      alindi();
      await bekle;
    });
    await Promise.race([kilitAlindi, tutan]);
    const kayit = epostayiKaydet(vt, {
      tur: "denetim",
      kaynak: randomUUID(),
      alici: "altyapi@ornek.test",
      hizmetKimligi,
    });
    await kilitBekleyeniGor(vt, 1);
    const olay = olayiIsle(vt, "yaris", resendOlayi("email.bounced", hizmetKimligi));
    await kilitBekleyeniGor(vt, 2);
    birak();
    await Promise.all([tutan, kayit, olay]);
    expect((await satiri(hizmetKimligi))?.durum).toBe("geri-dondu");
    expect(await vt.select().from(sahipEpostaBekleyenOlaylari)).toHaveLength(0);
  });

  it("imza gövdeden önce sorulur: imzasız bozuk gövde de oturum-yok alır", async () => {
    expect((await zarf(await istek("{bozuk", { imza: null }))).hata?.kod).toBe("oturum-yok");
  });

  it("altı olay türü kayda yazılır", async () => {
    for (const [tur, durum] of [
      ["email.delivered", "teslim-edildi"],
      ["email.bounced", "geri-dondu"],
      ["email.delivery_delayed", "gecikti"],
      ["email.complained", "sikayet"],
      ["email.suppressed", "engellendi"],
      ["email.failed", "basarisiz"],
    ] as const) {
      const { hizmetKimligi } = await yeniEposta();
      const y = await zarf(await istek(resendOlayi(tur, hizmetKimligi)));
      expect(y.veri).toEqual({ durum: "yazildi" });
      expect(await satiri(hizmetKimligi)).toMatchObject({
        durum,
        durum_ani: new Date("2026-12-07T10:00:00.000Z"),
      });
    }
  });

  it("aynı olay ikinci kez yazılmaz", async () => {
    const { hizmetKimligi } = await yeniEposta();
    const govde = resendOlayi("email.delivered", hizmetKimligi);
    expect((await zarf(await istek(govde, { kimlik: "msg_tekrar" }))).veri?.durum).toBe("yazildi");
    expect((await zarf(await istek(govde, { kimlik: "msg_tekrar" }))).veri?.durum).toBe("vardi");
    expect(await vt.select().from(sahipEpostaOlaylari)).toHaveLength(1);
  });

  it("tanınmayan tür ve bozuk gövde 200 alır, hiçbir şey yazmaz; satırı olmayan iletinin olayı bekletilir", async () => {
    const { hizmetKimligi } = await yeniEposta();
    const sonuclar = [
      await istek(resendOlayi("email.opened", hizmetKimligi)),
      await istek(resendOlayi("email.delivered", randomUUID())),
      await istek("{bozuk"),
      await istek(JSON.stringify({ type: "email.delivered", data: {} })),
    ];
    expect(await Promise.all(sonuclar.map(async (y) => (await zarf(y)).veri?.durum))).toEqual([
      "taninmayan-tur",
      "bekletildi",
      "bozuk",
      "bozuk",
    ]);
    expect(sonuclar.every((y) => y.status === 200)).toBe(true);
    expect(await vt.select().from(sahipEpostaOlaylari)).toHaveLength(0);
    expect(await vt.select().from(sahipEpostaBekleyenOlaylari)).toHaveLength(1);
    expect((await satiri(hizmetKimligi))?.durum).toBeNull();
  });

  it("büyük harfli ileti kimliği aynı satırı bulur", async () => {
    const { hizmetKimligi } = await yeniEposta();
    const y = await zarf(await istek(resendOlayi("email.delivered", hizmetKimligi.toUpperCase())));
    expect(y.veri?.durum).toBe("yazildi");
  });
});

describe("öncelik", () => {
  it("gecikti teslimi ezmez, şikâyet teslimi ezer; geliş sırası sonucu değiştirmez", async () => {
    const a = await yeniEposta();
    await olayiIsle(vt, "o1", resendOlayi("email.delivered", a.hizmetKimligi));
    await olayiIsle(vt, "o2", resendOlayi("email.delivery_delayed", a.hizmetKimligi));
    expect((await satiri(a.hizmetKimligi))?.durum).toBe("teslim-edildi");
    await olayiIsle(vt, "o3", resendOlayi("email.complained", a.hizmetKimligi));
    expect((await satiri(a.hizmetKimligi))?.durum).toBe("sikayet");

    const b = await yeniEposta();
    await olayiIsle(vt, "o4", resendOlayi("email.delivery_delayed", b.hizmetKimligi));
    expect((await satiri(b.hizmetKimligi))?.durum).toBe("gecikti");
    await olayiIsle(vt, "o5", resendOlayi("email.delivered", b.hizmetKimligi));
    expect((await satiri(b.hizmetKimligi))?.durum).toBe("teslim-edildi");
    // Olaylar yine kaydedilir (ölçüm), yalnız durum değişmez.
    expect(await vt.select().from(sahipEpostaOlaylari)).toHaveLength(5);
  });
});

describe("kayıt ve okuma", () => {
  it("alıcı kısaltılmış saklanır; kimliksiz (yerel kutu) e-posta da yazılır", async () => {
    expect(aliciKisalt("altyapi@ornek.test")).toBe("a***@ornek.test");
    const kaynak = randomUUID();
    await epostayiKaydet(vt, {
      tur: "uyari-acilis",
      kaynak,
      alici: "altyapi@ornek.test",
      hizmetKimligi: null,
    });
    await epostayiKaydet(vt, {
      tur: "uyari-acilis",
      kaynak,
      alici: "altyapi@ornek.test",
      hizmetKimligi: null,
    });
    const satirlar = await vt.select().from(sahipEpostalari);
    expect(satirlar).toHaveLength(2);
    expect(satirlar.every((s) => s.alici === "a***@ornek.test")).toBe(true);
    expect(JSON.stringify(satirlar)).not.toContain("altyapi@");
  });

  it("son teslim durumu bilinen ve gecikti olmayan en yeni e-postadır; kural ona göre karar verir", async () => {
    expect(await sonTeslim(vt)).toBeNull();
    expect(epostaTeslimiKarari({ olcumler: null, siteler: [], sonTeslim: null }).sonuc).toBe(
      "olculemedi",
    );
    const eski = await yeniEposta("uyari-acilis");
    await olayiIsle(vt, "s1", resendOlayi("email.bounced", eski.hizmetKimligi));
    const bilgi = await sonTeslim(vt);
    expect(bilgi).toMatchObject({
      tur: "uyari-acilis",
      durum: "geri-dondu",
      alici: "a***@ornek.test",
    });
    const karar = epostaTeslimiKarari({ olcumler: null, siteler: [], sonTeslim: bilgi });
    expect(karar.sonuc).toBe("sorun");
    expect(karar.neden).toContain("Bekçi uyarısı e-postası");
    expect(karar.neden).toContain("geri döndü");
    expect(karar.neden).toContain("a***@ornek.test");

    // Sonradan gönderilip yalnız geciken e-posta kararı değiştirmez; teslim edilen yeşile döndürür.
    await vt.update(sahipEpostalari).set({ gonderim: new Date(Date.now() - 60_000) });
    const geciken = await yeniEposta();
    await olayiIsle(vt, "s2", resendOlayi("email.delivery_delayed", geciken.hizmetKimligi));
    expect((await sonTeslim(vt))?.durum).toBe("geri-dondu");
    await olayiIsle(vt, "s3", resendOlayi("email.delivered", geciken.hizmetKimligi));
    const son = await sonTeslim(vt);
    expect(epostaTeslimiKarari({ olcumler: null, siteler: [], sonTeslim: son }).sonuc).toBe(
      "tamam",
    );
  });

  it("kaynağın her türden son e-postasının durumu okunur; durumsuz null, satırsız yok", async () => {
    const a = await yeniEposta();
    const b = await yeniEposta();
    await olayiIsle(vt, "k1", resendOlayi("email.bounced", a.hizmetKimligi));
    const kapanis = randomUUID();
    await epostayiKaydet(vt, {
      tur: "uyari-kapanis",
      kaynak: a.kaynak,
      alici: "altyapi@ornek.test",
      hizmetKimligi: kapanis,
    });
    await olayiIsle(vt, "k2", resendOlayi("email.delivered", kapanis));
    const harita = await kaynaklarinTeslimi(vt, [a.kaynak, b.kaynak, randomUUID()]);
    expect(harita.get(a.kaynak)).toEqual({
      denetim: "geri-dondu",
      "uyari-kapanis": "teslim-edildi",
    });
    expect(harita.get(b.kaynak)).toEqual({ denetim: null });
    expect(harita.size).toBe(2);
  });

  it("eski e-postaya sonradan gelen şikâyet son teslim olur; sonra gelen teslim onu geçer", async () => {
    const a = await yeniEposta();
    const b = await yeniEposta();
    await olayiIsle(
      vt,
      "e1",
      resendOlayi("email.delivered", a.hizmetKimligi, "2026-12-07T10:00:00Z"),
    );
    await olayiIsle(
      vt,
      "e2",
      resendOlayi("email.delivered", b.hizmetKimligi, "2026-12-07T11:00:00Z"),
    );
    await olayiIsle(
      vt,
      "e3",
      resendOlayi("email.complained", a.hizmetKimligi, "2026-12-09T09:00:00Z"),
    );
    expect((await sonTeslim(vt))?.durum).toBe("sikayet");
    const c = await yeniEposta();
    await olayiIsle(
      vt,
      "e4",
      resendOlayi("email.delivered", c.hizmetKimligi, "2026-12-09T10:00:00Z"),
    );
    expect((await sonTeslim(vt))?.durum).toBe("teslim-edildi");
  });

  it("temizlik süresi geçen e-postayı ve olaylarını siler", async () => {
    const a = await yeniEposta();
    await olayiIsle(vt, "t1", resendOlayi("email.delivered", a.hizmetKimligi));
    const b = await yeniEposta();
    await vt
      .update(sahipEpostalari)
      .set({ gonderim: new Date(Date.now() - (epostaTeslimiAyari.saklamaGun + 1) * 86_400_000) })
      .where(eq(sahipEpostalari.hizmet_kimligi, a.hizmetKimligi));
    await epostalariTemizle(vt, new Date());
    expect((await vt.select().from(sahipEpostalari)).map((s) => s.hizmet_kimligi)).toEqual([
      b.hizmetKimligi,
    ]);
    expect(await vt.select().from(sahipEpostaOlaylari)).toHaveLength(0);
  });

  it("satırı gelmeyen bekleyen olay bekleme süresinden sonra silinir, yenisi kalır", async () => {
    await olayiIsle(vt, "b-eski", resendOlayi("email.delivered", randomUUID()));
    await olayiIsle(vt, "b-yeni", resendOlayi("email.delivered", randomUUID()));
    await vt
      .update(sahipEpostaBekleyenOlaylari)
      .set({ gelis: new Date(Date.now() - (epostaTeslimiAyari.bekleyenSaat * 3_600_000 + 60_000)) })
      .where(eq(sahipEpostaBekleyenOlaylari.olay_kimligi, "b-eski"));
    await epostalariTemizle(vt, new Date());
    expect(
      (await vt.select().from(sahipEpostaBekleyenOlaylari)).map((o) => o.olay_kimligi),
    ).toEqual(["b-yeni"]);
  });
});
