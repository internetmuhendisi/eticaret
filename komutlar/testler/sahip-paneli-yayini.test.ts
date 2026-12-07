// Sahip panelinin yayınının kuralları (kart 0398, karar 0237): kutunun tanımı, ön kapının satırı ve ağı, veritabanı
// kutusunun ağı, gizli bilgilerin yeri, sunucu aracının betiği, kayıtlar, denetimin karar kuralları ve gece yedeği.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gizliBilgiler } from "../../cekirdek/kayitlar/gizli-bilgiler.ts";
import { sahipUretmeBetigi, uretmeBetigi, yerlesimHatalari } from "../gizli-bilgi.mts";
import {
  ayrilmisAltAdlar,
  kurmaBetigi,
  onKapiTanimi,
  sahipAdresi,
  sahipEtkiniCoz,
  sahipSatiri,
} from "../on-kapi.mts";
import { sahipAdi, sahipAgi, sahipKullanicisi, sahipOlcumOneki } from "../sahip-paneli-adlari.mts";
import { sahipDisaridanHatalari, sahipKutusuHatalari } from "../sahip-paneli-olcumleri.mts";
import {
  sahipAraciBetigi,
  sahipKutusunuAcmaBetigi,
  sahipKutuTanimi,
  sahipSaklanacaklar,
  sahipVeritabaniAcmaBetigi,
  sahipYeniNumara,
} from "../sahip-paneli-yayini.mts";
import { agHatalari, veritabaniTanimi } from "../sunucu-veritabani.mts";
import { butunKayitlarBetigi, kayitlariCoz, type YayinKaydi } from "../yayin.mts";
import {
  kayitHatalari,
  sahipYedekSorunlariniAyir,
  veritabaniHatalari,
  yedekAyariHatalari,
} from "../yedek.mts";

const kok = join(import.meta.dirname, "..", "..");

describe("sahip panelinin kutusu", () => {
  const tanim = sahipKutuTanimi(3, "https://hata.example/api/1/store/");
  const kutu = tanim.services.uygulama;

  it("kendi kullanıcısıyla, salt okunur, yetkisiz, yalnız kendi ağında, portsuz", () => {
    expect(kutu.user).toBe(`${sahipKullanicisi}:${sahipKullanicisi}`);
    expect(kutu.read_only).toBe(true);
    expect(kutu.cap_drop).toEqual(["ALL"]);
    expect(kutu.cap_add).toEqual([]);
    expect(kutu.security_opt).toEqual(["no-new-privileges:true"]);
    expect(kutu.networks).toEqual([sahipAgi]);
    expect("ports" in kutu).toBe(false);
    expect(kutu.command).toEqual(["node", "sahip-paneli/server.js"]);
    expect(kutu.container_name).toBe(`${sahipAdi}-3`);
  });

  it("gizli bilgiler dosyadan, sahip panelinin klasöründen; ortam değişkeninde değer yok", () => {
    // Ana anahtar da (kart 0399): sitelerin durum anahtarları ondan türetilir.
    for (const { dosya } of [...Object.values(gizliBilgiler), { dosya: "sahip_ana_anahtari" }]) {
      expect(Object.values(tanim.secrets).map((g) => g.file)).toContain(
        `/srv/altyapi/gizli/deneme/${sahipAdi}/${dosya}`,
      );
    }
    // Değer taşıyan değişken yalnız gizli bilgi değildir: yoklamanın açıklığı ve ön kapının kutu adı (kart 0399).
    for (const [ad, deger] of Object.entries(kutu.environment)) {
      expect(
        deger.startsWith("/run/secrets/") ||
          deger.startsWith("https://") ||
          deger === "deneme" ||
          (ad === "YOKLAMA" && deger === "acik") ||
          (ad === "YOKLAMA_ON_KAPI" && deger === "on-kapi") ||
          // Bekçilerin uyarı e-postasının göndereni (kart 0400): kişisel veri ve gizli değer değil.
          (ad === "BEKCI_GONDEREN" && deger === "bekci@posta.eticaretmagazasi.com"),
        ad,
      ).toBe(true);
    }
    expect(kutu.volumes).toEqual([
      "/srv/altyapi/yayin:/sunucu/yayin:ro",
      "/srv/altyapi/okuma:/sunucu/okuma:ro",
    ]);
    expect((kutu.environment as Record<string, string>)["VERITABANI_ADRESI_DOSYASI"]).toBe(
      "/run/secrets/veritabani_adresi",
    );
  });

  it("bekçilerin e-posta anahtarı yalnız sunucuda varsa bağlanır, hizmetiyle birlikte (kart 0400)", () => {
    const ortam = (anahtar: boolean) =>
      sahipKutuTanimi(1, undefined, { epostaAnahtari: anahtar }).services.uygulama
        .environment as Record<string, string>;
    expect(ortam(false)["EPOSTA_ANAHTARI_DOSYASI"]).toBeUndefined();
    expect(ortam(false)["EPOSTA_HIZMETI"]).toBeUndefined();
    expect(ortam(true)["EPOSTA_ANAHTARI_DOSYASI"]).toBe("/run/secrets/eposta_anahtari");
    expect(ortam(true)["EPOSTA_HIZMETI"]).toBe("resend");
    expect(
      Object.values(sahipKutuTanimi(1, undefined, { epostaAnahtari: true }).secrets).map(
        (g) => g.file,
      ),
    ).toContain(`/srv/altyapi/gizli/deneme/${sahipAdi}/eposta_anahtari`);
    expect(ortam(true)["SAHIP_ADRESI"]).toBe("https://sahip.eticaretmagazasi.com");
  });

  it("e-posta olaylarının imza anahtarı yalnız sunucuda varsa bağlanır (kart 0430)", () => {
    const tanim = (anahtar: boolean) => sahipKutuTanimi(1, undefined, { olayAnahtari: anahtar });
    const ortam = (anahtar: boolean) =>
      tanim(anahtar).services.uygulama.environment as Record<string, string>;
    expect(ortam(false)["EPOSTA_OLAY_ANAHTARI_DOSYASI"]).toBeUndefined();
    expect(ortam(true)["EPOSTA_OLAY_ANAHTARI_DOSYASI"]).toBe("/run/secrets/eposta_olay_anahtari");
    const dosya = `/srv/altyapi/gizli/deneme/${sahipAdi}/eposta_olay_anahtari`;
    expect(Object.values(tanim(true).secrets).map((g) => g.file)).toContain(dosya);
    expect(Object.values(tanim(false).secrets).map((g) => g.file)).not.toContain(dosya);
  });

  it("denetimin rapor anahtarı yalnız sunucuda varsa bağlanır (kart 0425)", () => {
    const tanim = (anahtar: boolean) => sahipKutuTanimi(1, undefined, { denetimAnahtari: anahtar });
    const ortam = (anahtar: boolean) =>
      tanim(anahtar).services.uygulama.environment as Record<string, string>;
    expect(ortam(false)["DENETIM_RAPOR_ANAHTARI_DOSYASI"]).toBeUndefined();
    expect(ortam(true)["DENETIM_RAPOR_ANAHTARI_DOSYASI"]).toBe(
      "/run/secrets/denetim_rapor_anahtari",
    );
    expect(Object.values(tanim(true).secrets).map((g) => g.file)).toContain(
      `/srv/altyapi/gizli/deneme/${sahipAdi}/denetim_rapor_anahtari`,
    );
    expect(Object.values(tanim(false).secrets).map((g) => g.file)).not.toContain(
      `/srv/altyapi/gizli/deneme/${sahipAdi}/denetim_rapor_anahtari`,
    );
  });

  it("hata izleme adresi verilmezse araç bağlanmaz", () => {
    expect(Object.keys(sahipKutuTanimi(1).services.uygulama.environment)).not.toContain(
      "HATA_IZLEME_ADRESI",
    );
  });

  it("açma betiği tanımı yazar, kutuyu sağlığını bekleyerek açar, bozuk görüntü kimliğini reddeder", () => {
    const betik = sahipKutusunuAcmaBetigi(3, tanim, `sha256:${"a".repeat(64)}`);
    expect(betik).toContain("up -d --wait");
    // Kutunun bağladığı sunucu kayıtları klasörü kutudan önce vardır (kart 0399).
    expect(betik).toContain("/srv/altyapi/yayin /srv/altyapi/okuma");
    expect(betik).toContain("/kapi/herkese-acik/saglik");
    expect(() => sahipKutusunuAcmaBetigi(3, tanim, "altyapi:1; rm -rf /")).toThrow();
  });
});

describe("ön kapı", () => {
  it("sahip panelinin adresi ayrılmış, hiçbir siteye alt adres olamaz", () => {
    expect(sahipAdresi).toBe("sahip.eticaretmagazasi.com");
    expect(ayrilmisAltAdlar).toContain("sahip");
  });

  it("satır arama motorlarına kapalı, gövde sınırlı, sağlık ucu kutuya gider, kapalı kutuda 503", () => {
    const satir = sahipSatiri(`${sahipAdi}-2:3000`);
    expect(satir.startsWith(`${sahipAdresi} {`)).toBe(true);
    expect(satir).toContain("import arama-kapali");
    expect(satir).toContain("max_size");
    expect(satir).toContain("health_uri /kapi/herkese-acik/saglik");
    expect(satir).toContain("handle_errors 502 503 504");
    expect(() => sahipSatiri("kutu:3000\n}\n:80 {")).toThrow();
  });

  it("sahip paneli yayındayken ön kapı onun ağına bağlanır, değilken bağlanmaz", () => {
    const acik = onKapiTanimi({ "ornek-magaza": 1 }, 2);
    expect(Object.keys(acik.services.caddy.networks)).toContain(sahipAgi);
    expect(acik.networks).toHaveProperty(sahipAgi, { name: sahipAgi, external: true });
    expect(Object.keys(onKapiTanimi({ "ornek-magaza": 1 }).services.caddy.networks)).not.toContain(
      sahipAgi,
    );
  });

  it("kurma betiği sahip panelinin satırını kendi dosyasına yazar", () => {
    const betik = kurmaBetigi({ [sahipAdi]: sahipSatiri(`${sahipAdi}-2:3000`) }, {}, 2);
    expect(betik).toContain(`siteler/${sahipAdi}.caddy`);
    expect(betik).toContain(sahipAgi);
  });

  it.each([
    ["yok", undefined],
    ["4\n", 4],
  ])("etkin yayın okunur: %j", (cikti, beklenen) => {
    expect(sahipEtkiniCoz(cikti)).toBe(beklenen);
  });

  it.each(["", "0", "abc", "3 4"])("okunamayan etkin yayın hatadır: %j", (cikti) => {
    expect(() => sahipEtkiniCoz(cikti)).toThrow();
  });
});

describe("veritabanı ve gizli bilgiler", () => {
  it("veritabanı kutusu sahip panelinin ağına veritabani adıyla bağlıdır", () => {
    expect(veritabaniTanimi("deneme", []).services.veritabani.networks).toEqual({
      [sahipAgi]: { aliases: ["veritabani"] },
    });
    expect(agHatalari([sahipAgi], "deneme", [])).toEqual([]);
  });

  it("veritabanı açma betiği sahip panelinin adını ve dosyasını kullanır", () => {
    const betik = sahipVeritabaniAcmaBetigi();
    expect(betik).toContain("sahip_paneli");
    expect(betik).toContain(`/srv/altyapi/gizli/deneme/${sahipAdi}/veritabani_adresi`);
    expect(betik).not.toContain("site_");
  });

  it("gizli bilgiler sahip panelinin kullanıcısına aittir, adres sahip panelinin veritabanını gösterir", () => {
    const betik = sahipUretmeBetigi("deneme");
    expect(betik).toContain(`chown ${sahipKullanicisi}:${sahipKullanicisi}`);
    expect(betik).toContain("postgres://sahip_paneli:");
    expect(betik).toContain("@veritabani:5432/sahip_paneli");
    expect(uretmeBetigi("deneme", "ornek-magaza", 1)).not.toContain("sahip_paneli");
  });

  it("sunucudaki yerleşim: sahip panelinin dosyaları onun kullanıcısıyla geçer, başkasıyla geçmez", () => {
    const k = `/srv/altyapi/gizli/deneme/${sahipAdi}`;
    expect(
      yerlesimHatalari([`d 700 0 ${k}`, `f 400 ${sahipKullanicisi} ${k}/veritabani_adresi`], {}),
    ).toEqual([]);
    expect(yerlesimHatalari([`f 400 30001 ${k}/veritabani_adresi`], {})).not.toEqual([]);
    expect(yerlesimHatalari([`f 400 ${sahipKullanicisi} ${k}/baska`], {})).not.toEqual([]);
  });

  it("sunucu aracı geçici kutuda, günlüksüz, yalnız adres dosyasıyla çalışır; bozuk girdiyi reddeder", () => {
    const betik = sahipAraciBetigi("altyapi-cekirdek:0.87.0", "guncelle");
    expect(betik).toContain("docker run --rm --log-driver none");
    expect(betik).toContain(`--network ${sahipAgi}`);
    expect(betik).toContain("node sahip/sunucuda.mjs guncelle");
    expect(betik).not.toContain("iki_asama_anahtari");
    expect(sahipAraciBetigi("altyapi-sahip:2", { hesapAc: "can@ornek.com" })).toContain(
      "hesap-ac can@ornek.com",
    );
    // Kart 0408: şifre yenileme yalnız iki sabit biçimde gider, girdi taşımaz.
    expect(
      sahipAraciBetigi("altyapi-sahip:2", { sifreYenile: { ikiAsamaSifirla: false } }),
    ).toContain("node sahip/sunucuda.mjs sifre-yenile\n");
    expect(
      sahipAraciBetigi("altyapi-sahip:2", { sifreYenile: { ikiAsamaSifirla: true } }),
    ).toContain("node sahip/sunucuda.mjs sifre-yenile iki-asama-sifirla\n");
    expect(() => sahipAraciBetigi("x", { hesapAc: "a@b.com; rm -rf /" })).toThrow();
    expect(() => sahipAraciBetigi("x; rm", "guncelle")).toThrow();
  });
});

describe("kayıtlar", () => {
  const kayit = (no: number, sonuc: "basarili" | "basarisiz"): YayinKaydi => ({
    no,
    tur: "yayin",
    etkin: no,
    kayit: "a".repeat(40),
    surum: "0.87.0",
    goruntu: "",
    zaman: "2026-12-02T00:00:00Z",
    sonuc,
    degisiklikToplami: null,
    degisiklikNotlari: [],
  });

  it("yeni numara kayıttan, klasörlerden ve etkin yayından büyüktür", () => {
    expect(sahipYeniNumara([], [])).toBe(1);
    expect(sahipYeniNumara([kayit(2, "basarisiz")], [5], 3)).toBe(6);
  });

  it("etkin yayın ve ondan önceki son başarılı yayın saklanır", () => {
    const kayitlar = [
      kayit(1, "basarili"),
      kayit(2, "basarili"),
      kayit(3, "basarisiz"),
      kayit(4, "basarili"),
    ];
    expect(sahipSaklanacaklar(kayitlar, 4).sort()).toEqual([2, 4]);
  });

  it("sahip panelinin kayıtları sürüm denetimine girer", () => {
    const klasor = mkdtempSync(join(tmpdir(), "sahip-kayit-"));
    const dosya = join(klasor, "sahip.jsonl");
    writeFileSync(dosya, `${JSON.stringify(kayit(1, "basarili"))}\n`);
    const cikti = spawnSync("sh", ["-c", butunKayitlarBetigi(join(klasor, "yok"), dosya)], {
      encoding: "utf8",
    }).stdout;
    expect(cikti).toContain(`### deneme/${sahipAdi}`);
    expect(kayitlariCoz(cikti.split("\n").slice(1).join("\n"))[0]?.no).toBe(1);
  });
});

describe("sunucu denetiminin karar kuralları", () => {
  const saglam = `true|false|${sahipKullanicisi}:${sahipKullanicisi}|true|null|["ALL"]|["no-new-privileges:true"]|unless-stopped|1073741824|1073741824|healthy|{}|${sahipAgi} |/srv/altyapi/gizli/deneme/altyapi--sahip/veritabani_adresi>/run/secrets/veritabani_adresi>false /srv/altyapi/yayin>/sunucu/yayin>false /srv/altyapi/okuma>/sunucu/okuma>false `;

  it("tanımla aynı kutu temizdir", () => {
    expect(sahipKutusuHatalari(saglam, 2)).toEqual([]);
  });

  it.each([
    ["sağlıksız", saglam.replace("|healthy|", "|unhealthy|")],
    ["açık port", saglam.replace("|{}|", '|{"3000/tcp":[{"HostPort":"3000"}]}|')],
    ["başka ağ", saglam.replace(`|${sahipAgi} `, `|${sahipAgi} altyapi `)],
    ["kök kullanıcı", saglam.replace(`${sahipKullanicisi}:${sahipKullanicisi}`, "")],
    // Kart 0399: sunucu kayıtları yalnız salt okunur ve yalnız ikisi bağlı.
    ["yazılabilir kayıt", saglam.replace("/sunucu/yayin>false", "/sunucu/yayin>true")],
    ["eksik bağlantı", saglam.replace(" /srv/altyapi/okuma>/sunucu/okuma>false", "")],
    [
      "fazla bağlantı",
      saglam.replace(
        " /srv/altyapi/okuma>",
        " /srv/altyapi>/sunucu/hepsi>false /srv/altyapi/okuma>",
      ),
    ],
  ])("bozuk kutu kırmızıdır: %s", (_, satir) => {
    expect(sahipKutusuHatalari(satir, 2)).not.toEqual([]);
  });

  const iyi = {
    saglik: {
      durum: 200,
      govde: '{"basarili":true,"veri":{"cekirdekSurumu":"0.87.0","veritabani":"ayakta"}}',
    },
    giris: { durum: 200, robots: "noindex, nofollow" },
    robotsTxt: { durum: 200, govde: "User-agent: *\nDisallow: /\n" },
    surum: "0.87.0",
  };

  it("dışarıdan sağlıklı ve kapalı panel temizdir", () => {
    expect(sahipDisaridanHatalari(iyi)).toEqual([]);
  });

  it.each([
    ["başka sürüm", { ...iyi, surum: "0.86.0" }],
    ["kayıt yok", { ...iyi, surum: undefined }],
    ["sağlık 503", { ...iyi, saglik: { durum: 503, govde: "" } }],
    ["arama motoruna açık", { ...iyi, giris: { durum: 200, robots: "" } }],
    ["robots.txt açık", { ...iyi, robotsTxt: { durum: 200, govde: "User-agent: *\nAllow: /\n" } }],
    ["giriş açılmıyor", { ...iyi, giris: { durum: 502, robots: "noindex" } }],
  ])("bozuk görünüş kırmızıdır: %s", (_, olcum) => {
    expect(sahipDisaridanHatalari(olcum)).not.toEqual([]);
  });

  it("ölçümlerin metni yayın komutunun tanıdığı önekle başlar", () => {
    const kaynak = readFileSync(join(kok, "komutlar", "sahip-paneli-olcumleri.mts"), "utf8");
    const olcumler = [...kaynak.matchAll(/olcum\(\s*[^,]+,\s*`([^`]*)`/g)].map((e) => e[1]);
    expect(olcumler.length).toBeGreaterThanOrEqual(3);
    // Kaynaktaki metin şablonun ham hâlidir: önekin yer tutucusuyla başlamalı.
    const yerTutucu = ["$", "{sahipOlcumOneki}"].join("");
    for (const metin of olcumler) expect(metin?.startsWith(yerTutucu)).toBe(true);
    expect(sahipOlcumOneki).toBe("sahip paneli");
  });
});

describe("gece yedeği", () => {
  const ayar = JSON.parse(readFileSync(join(kok, "sunucu", "yedek", "ayar.json"), "utf8"));

  it("sahip panelinin anahtarı yalnız sahip panelinin ortamında geçerli", () => {
    const sahipli = structuredClone(ayar);
    sahipli.siteler.deneme[sahipAdi] = { acik_anahtar: `age1${"q".repeat(58)}`, saklama_gun: 30 };
    expect(yedekAyariHatalari(sahipli, "fsn1")).toEqual([]);
    const canlida = structuredClone(ayar);
    canlida.siteler.canli = {
      [sahipAdi]: { acik_anahtar: `age1${"q".repeat(58)}`, saklama_gun: 30 },
    };
    expect(yedekAyariHatalari(canlida, "fsn1")).toContain(`canli/${sahipAdi}: geçersiz kod adı`);
  });

  it("sahip panelinde dosya yedeği istenmez, veritabanı yedeği ve ikinci kopya istenir", () => {
    const simdi = Date.parse("2026-12-02T10:00:00Z");
    const satir = (tur: string) => ({
      zaman: "2026-12-02T03:00:00Z",
      ortam: "deneme",
      site: sahipAdi,
      tur,
      sonuc: "basarili",
      sebep: "",
      dosya: "",
      boyut: 1,
    });
    const siteler = [{ ortam: "deneme", kodAdi: sahipAdi }];
    expect(kayitHatalari([satir("gece"), satir("ikinci")] as never, siteler, simdi)).toEqual([]);
    expect(kayitHatalari([satir("ikinci")] as never, siteler, simdi)).not.toEqual([]);
    expect(kayitHatalari([satir("gece")] as never, siteler, simdi)).not.toEqual([]);
  });

  // İlk yayından önce sahip panelinin yedeği olamaz: sorunları kendi ölçümündedir, yayın komutu onları tanır.
  it("sahip panelinin yedek sorunları sitelerinkinden ayrılır", () => {
    const simdi = Date.parse("2026-12-02T12:00:00Z");
    const siteler = [
      { ortam: "deneme", kodAdi: "ornek-magaza" },
      { ortam: "deneme", kodAdi: sahipAdi },
    ];
    const hatalar = [...kayitHatalari([], siteler, simdi), "yedek kaydı okunamadı"];
    const { sahip, siteler: oteki } = sahipYedekSorunlariniAyir(hatalar);
    expect(sahip).toEqual([
      `deneme/${sahipAdi}: gece yedeği kaydı yok`,
      `deneme/${sahipAdi}: ikinci kopya kaydı yok`,
    ]);
    expect(oteki).toEqual([
      "deneme/ornek-magaza: gece yedeği kaydı yok",
      "deneme/ornek-magaza: dosya yedeği kaydı yok",
      "deneme/ornek-magaza: ikinci kopya kaydı yok",
      "yedek kaydı okunamadı",
    ]);
    // Adı sahip panelinin adıyla başlayan başka bir ad sahibinki sayılmaz.
    expect(sahipYedekSorunlariniAyir([`deneme/${sahipAdi}x: y`]).sahip).toEqual([]);
  });

  it("sunucu denetimi sahip panelinin yedeğini yayın komutunun tanıdığı önekle ölçer", () => {
    const kaynak = readFileSync(join(kok, "komutlar", "sunucu-denetle.mts"), "utf8");
    expect(kaynak).toContain("sahipYedekSorunlariniAyir(yedekDenetimi(");
    expect(kaynak).toMatch(/yedekSorunlari\.sahip\.length === 0,\s*`\$\{sahipOlcumOneki\} /);
    expect(kaynak).toMatch(/yedekSorunlari\.siteler\.length === 0,/);
  });

  it("sahip panelinin anahtarı veritabanı listesini bozmaz", () => {
    const sahipli = structuredClone(ayar);
    sahipli.siteler.deneme[sahipAdi] = { acik_anahtar: `age1${"q".repeat(58)}`, saklama_gun: 30 };
    expect(veritabaniHatalari(["deneme site_ornek_magaza"], sahipli)).toEqual([]);
  });

  it("gece betiği sahip panelinin veritabanını adıyla yedekler, dosya yedeğini atlar", () => {
    const betik = readFileSync(join(kok, "sunucu", "yedek", "gece.sh"), "utf8");
    const adi = spawnSync(
      "bash",
      [
        "-c",
        `${betik.match(/veritabani_adi\(\) \{[\s\S]*?\n\}/)?.[0]}\nveritabani_adi "$1"; veritabani_adi "$2"`,
        "_",
        sahipAdi,
        "ornek-magaza",
      ],
      { encoding: "utf8" },
    ).stdout;
    expect(adi).toBe("sahip_paneli\nsite_ornek_magaza\n");
    expect(betik).toMatch(/if \[ "\$kod" = "altyapi--sahip" \]; then\n\s*:\n\s*elif dosya_yedekle/);
  });
});
