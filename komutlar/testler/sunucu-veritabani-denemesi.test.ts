// Sunucu veritabanı denemesi Örnek Mağaza'nın veritabanına yalnız yayındaki çekirdeğin görüntüsüyle dokunur (kart 0058).
// Görüntünün sürümü ve etiketi bilgisayardaki çekirdeğinkidir, Örnek Mağaza'nın kimliğindeki sürüm değil (kart 0366).
// Her kuralın bozuk bir örneği yakalanır.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { denemeSiteNumarasi, ikinciDenemeSiteNumarasi } from "../gizli-bilgi.mts";
import { kok } from "../sunucu.mts";
import { denemeninSiteleri, yayindakiCekirdekMi } from "../sunucu-veritabani.mts";

const izler: Record<string, string> = { aaaaaaa: "v1:A", bbbbbbb: "v1:A", ccccccc: "v1:C" };
const kayittanIz = (kayit: string): string => {
  const iz = izler[kayit];
  if (!iz) throw new Error("kayıt bilgisayarda yok");
  return iz;
};
const yayin = { surum: "0.81.0", kayit: "aaaaaaa" };

describe("Örnek Mağaza'nın veritabanı kullanılır mı", () => {
  it("hiç yayınlanmamış site kullanılır", () => {
    expect(yayindakiCekirdekMi({ surum: "0.81.0", goruntuKaydi: "ccccccc" }, kayittanIz)).toEqual({
      kullanilir: true,
    });
  });

  it("aynı sürüm ve aynı çekirdek (başka kayıttan üretilmiş olsa da) kullanılır", () => {
    for (const goruntuKaydi of ["aaaaaaa", "bbbbbbb"]) {
      expect(yayindakiCekirdekMi({ surum: "0.81.0", goruntuKaydi, yayin }, kayittanIz)).toEqual({
        kullanilir: true,
      });
    }
  });

  it("yeni sürüm kullanılmaz, nedeni iki sürümü söyler", () => {
    const sonuc = yayindakiCekirdekMi(
      { surum: "0.82.0", goruntuKaydi: "aaaaaaa", yayin },
      kayittanIz,
    );
    expect(sonuc).toEqual({
      kullanilir: false,
      neden: "yayında 0.81.0 (aaaaaaa), denemenin sürümü 0.82.0",
    });
  });

  it("aynı sürüm ama başka çekirdek kullanılmaz (karar 0205)", () => {
    const sonuc = yayindakiCekirdekMi(
      { surum: "0.81.0", goruntuKaydi: "ccccccc", yayin },
      kayittanIz,
    );
    expect(sonuc).toMatchObject({
      kullanilir: false,
      neden: expect.stringMatching(/başka bir çekirdek/),
    });
  });

  it.each([
    ["kaydedilmemiş değişiklikten üretilmiş", "aaaaaaa-kirli"],
    ["kaydı bilinmeyen", ""],
    ["kaydı uydurma", "bilinmiyor"],
  ])("%s görüntü kullanılmaz", (_, goruntuKaydi) => {
    const sonuc = yayindakiCekirdekMi({ surum: "0.81.0", goruntuKaydi, yayin }, kayittanIz);
    expect(sonuc).toMatchObject({
      kullanilir: false,
      neden: expect.stringMatching(/görüntünün kaydı/),
    });
  });

  it("izi hesaplanamayan kayıt kullanılmaz", () => {
    const sonuc = yayindakiCekirdekMi(
      { surum: "0.81.0", goruntuKaydi: "ddddddd", yayin },
      kayittanIz,
    );
    expect(sonuc).toMatchObject({
      kullanilir: false,
      neden: expect.stringMatching(/iz hesaplanamadı/),
    });
  });

  it("yayın kaydındaki bu biçimdeki iz git kaydından önce gelir, eski biçim yeniden hesaplanır", () => {
    const kayitli = { ...yayin, kayit: "eeeeeee", cekirdekIzi: "v1:A" };
    expect(
      yayindakiCekirdekMi({ surum: "0.81.0", goruntuKaydi: "aaaaaaa", yayin: kayitli }, kayittanIz),
    ).toEqual({ kullanilir: true });
    const eski = { ...yayin, cekirdekIzi: "v0:C" };
    expect(
      yayindakiCekirdekMi({ surum: "0.81.0", goruntuKaydi: "aaaaaaa", yayin: eski }, kayittanIz),
    ).toEqual({ kullanilir: true });
  });
});

describe("denemenin siteleri (kart 0366)", () => {
  it("Örnek Mağaza çekirdekten gerideyken sürüm ve etiket bilgisayardaki çekirdeğinkidir, üç sitede aynı", () => {
    const deneme = denemeninSiteleri("0.82.2", { kodAdi: "ornek-magaza", numara: 1 });
    expect(deneme.surum).toBe("0.82.2");
    expect(deneme.surumunEtiketi).toBe("altyapi-cekirdek:0.82.2");
    expect(deneme.etiket).toBe("altyapi-cekirdek:0.82.2-vt-deneme");
    expect(deneme.ornek).toEqual({
      kodAdi: "ornek-magaza",
      numara: 1,
      surum: "0.82.2",
      etiket: "altyapi-cekirdek:0.82.2-vt-deneme",
    });
    expect(deneme.gecici).toEqual({
      kodAdi: "vt-deneme",
      numara: denemeSiteNumarasi,
      surum: "0.82.2",
      etiket: deneme.etiket,
    });
    expect(deneme.yedek).toEqual({
      kodAdi: "vt-deneme-2",
      numara: ikinciDenemeSiteNumarasi,
      surum: "0.82.2",
      etiket: deneme.etiket,
    });
  });
});

// Denemenin kararı kullanması yalnız yazıyla denetlenir: deneme sunucuya bağlanır.
describe("sunucu veritabanı denemesi kararı kullanır", () => {
  const metin = readFileSync(join(kok, "komutlar", "sunucu-veritabani-denemesi.mts"), "utf8");
  const ortak = readFileSync(join(kok, "komutlar", "yayindaki-cekirdek.mts"), "utf8");

  it("Örnek Mağaza'nın veritabanını hazırlamadan önce yayındaki çekirdeği sorar", () => {
    const karar = metin.indexOf("sitedeKullanilirMi(ipv4, ortam, ornek.kodAdi");
    expect(karar).toBeGreaterThan(0);
    expect(karar).toBeLessThan(metin.indexOf("siteVeritabaniniHazirla(ipv4, ortam, a)"));
    const dal = metin.slice(metin.indexOf("if (!karar.kullanilir) {"), metin.indexOf("a = yedek;"));
    expect(dal.length).toBeGreaterThan(0);
    expect(dal.length).toBeLessThan(400);
  });

  it("Örnek Mağaza yalnız kararla kullanılır, karar sunucuya gidecek görüntüye bakar", () => {
    // ornekSite yalnız tanımında ve a'nın ilk değerinde geçer; a yalnız karar kullanılamaz derse değişir.
    expect(metin.match(/ornekSite/g)?.length).toBe(2);
    expect(metin).toMatch(/let a = ornekSite;/);
    // İlk değer ve karar dalındaki tek atama.
    expect(metin.match(/\ba = /g)?.length).toBe(2);
    expect(metin).toMatch(/surum: deneme\.surum,\s+etiket: denemeEtiketi,/);
    expect(metin.indexOf('"image", "tag", surumunEtiketi, denemeEtiketi')).toBeLessThan(
      metin.indexOf("sitedeKullanilirMi("),
    );
  });

  it("kayıtsız etkin yayın kullanılabilir sayılmaz", () => {
    expect(ortak).toMatch(
      /etkin === undefined \? undefined : \(yayin \?\? \{ surum: "bilinmiyor", kayit: "" \}\)/,
    );
  });

  it("siteler, etiket ve kararın sürümü bilgisayardaki çekirdeğin sürümünden (kart 0366)", () => {
    expect(metin).toMatch(/denemeninSiteleri\(cekirdekSurumu, \{/);
    expect(metin).toMatch(/import \{ cekirdekSurumu \} from "\.\.\/cekirdek\/surum\.ts";/);
    expect(metin).toMatch(
      /const \{ surumunEtiketi, etiket: denemeEtiketi, ornek: ornekSite, gecici: b, yedek \} = deneme;/,
    );
    expect(ortak).toMatch(
      /surum: goruntu\.surum,\s+goruntuKaydi: goruntununKaydi\(goruntu\.etiket\),/,
    );
    // Örnek Mağaza'nın kimliğindeki sürüm hiçbir yerde kullanılmaz.
    expect(metin).not.toMatch(/ornek\.cekirdekSurumu/);
  });

  it("görüntü sunucuya sürümün etiketiyle değil, denemenin kendi etiketiyle gider ve silinir", () => {
    expect(metin).toMatch(/goruntuyuGonder\(ipv4, denemeEtiketi\)/);
    expect(metin).not.toMatch(/goruntuyuGonder\(ipv4, surum/);
    expect(metin).toMatch(/docker image rm \$\{denemeEtiketi\}/);
  });

  it("ikinci geçici site temizlikte silinir", () => {
    expect(metin).toMatch(/geciciler\.unshift\(yedek\.kodAdi\)/);
    expect(metin).toMatch(/temizle\(ipv4, eskiKopya, geciciler\)/);
  });
});

// pnpm sunucu-veritabani da aynı kuralla (kart 0355): yayındaki siteye başka çekirdeğin değişikliklerini uygulamaz,
// görüntüyü kendi etiketiyle gönderir. Komut sunucuya bağlandığı için yazıyla denetlenir.
describe("pnpm sunucu-veritabani yayındaki siteye dokunmadan önce kararı sorar", () => {
  const metin = readFileSync(join(kok, "komutlar", "sunucu-veritabani-ac.mts"), "utf8");
  const komutlar = join(kok, "komutlar");

  it("karar veritabanını hazırlamadan önce, kullanılamazsa hiçbir şeye dokunmadan durur", () => {
    const karar = metin.indexOf("sitedeKullanilirMi(sunucu.ipv4, ortami, kodAdi, {");
    const hazirla = metin.indexOf("siteVeritabaniniHazirla(");
    expect(karar).toBeGreaterThan(0);
    expect(karar).toBeLessThan(hazirla);
    const dal = metin.slice(metin.indexOf("if (!karar.kullanilir) {"), hazirla);
    expect(dal).toMatch(/^if \(!karar\.kullanilir\) \{\s+throw new Error\(/);
    expect(metin.match(/siteVeritabaniniHazirla\(/g)?.length).toBe(1);
  });

  it("kararın ve hazırlamanın görüntüsü aynı, komutun kendi etiketi; sonunda kaldırılır", () => {
    expect(metin).toMatch(/const etiket = kendiEtiketi\(cekirdekSurumu, `vt-\$\{kodAdi\}`\);/);
    expect(metin).toMatch(/kodAdi, \{\s+surum: cekirdekSurumu,\s+etiket,\s+\}\);/);
    expect(metin).toMatch(/surum: cekirdekSurumu, etiket \},/);
    expect(metin).toMatch(/finally \{\s+kendiEtiketiniKaldir\(sunucu\.ipv4, etiket\);/);
  });

  it("komutlar sürümün etiketini doğrudan göndermez, yedek denemesi kendi etiketini kullanıp kaldırır", () => {
    // Etiketi önce değişkene alan yazılış yakalanmaz (yalnız disiplin); yayının etiketi yayin.mts'te girdi olarak gelir.
    const gonderenler = readdirSync(komutlar)
      .filter((ad) => ad.endsWith(".mts"))
      .filter((ad) =>
        /etiket: surumEtiketi\(|goruntuyuGonder\([^)]*surumEtiketi/.test(
          readFileSync(join(komutlar, ad), "utf8"),
        ),
      );
    expect(gonderenler).toEqual([]);
    const yedek = readFileSync(join(komutlar, "yedek-denemesi.mts"), "utf8");
    expect(yedek).toMatch(/etiket: kendiEtiketi\(cekirdekSurumu, "yedek-deneme"\)/);
    expect(yedek).toMatch(/kendiEtiketiniKaldir\(ipv4, b\.etiket\)/);
  });
});
