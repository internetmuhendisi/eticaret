// Yasal metin şablonları ve doldurma kuralı (kart 0063, karar 0216). Veritabanı gerekmez.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  type YasalBilgi,
  yasalBilgiler,
  yasalMetinKodlari,
  yasalMetinler,
} from "../../../kayitlar/yasal-metinler.ts";
import { takvimGunuMu } from "../../../metinler/bicimleyici.ts";
import { aciklamayiTemizle } from "../../urun/aciklama.ts";
import {
  duzenleyicidenIsaretlere,
  isaretHatalari,
  isaretlerdenDuzenleyiciye,
} from "../isaretler.ts";
import { yasalMetniDoldur, yasalSablonlar } from "../servis.ts";

const etiket = (bilgi: YasalBilgi) => `etiket-${bilgi}`;
const hepsiDolu = Object.fromEntries(
  Object.keys(yasalBilgiler).map((b) => [b, `deger-${b}`]),
) as Record<YasalBilgi, string>;

describe.each(Object.entries(yasalSablonlar))("%s şablonları", (_ulke, sablonlar) => {
  it("kayıttaki her metnin şablonu var, fazlası yok", () => {
    expect(Object.keys(sablonlar).sort()).toEqual([...yasalMetinKodlari].sort());
  });

  // Sürüm koruması: şablonun içeriği değişince yeni sürüm yazılmadıysa kırmızıdır. Onay kaydı sürümü yazar; içerik
  // sürümsüz değişseydi eski onay yeni metne verilmiş görünürdü.
  it.each(yasalMetinKodlari)(
    "%s: son sürümün özeti metnin özetiyle aynı, sürümler sırayla",
    (kod) => {
      const sablon = sablonlar[kod];
      const ozet = createHash("sha256").update(sablon.html).digest("hex");
      expect(
        sablon.surumler.at(-1)?.ozet,
        `şablon değişti, yeni sürüm yazılmalı (özet ${ozet})`,
      ).toBe(ozet);
      expect(sablon.surumler.map((s) => s.surum)).toEqual(sablon.surumler.map((_, i) => i + 1));
      for (const { tarih } of sablon.surumler) expect(takvimGunuMu(tarih)).toBe(true);
      expect(new Set(sablon.surumler.map((s) => s.ozet)).size).toBe(sablon.surumler.length);
    },
  );

  it.each(yasalMetinKodlari)(
    "%s: yalnız kayıttaki bilgiler; zorunlu olmayan yalnız koşullu parçada",
    (kod) => {
      const { html } = sablonlar[kod];
      const kosulsuz = html.replace(/\{\?([a-zA-Z]+)\}[\s\S]*?\{\/\}/g, "");
      const kullanilan = [...html.matchAll(/\{\??([a-zA-Z]+)\}/g)].map((e) => e[1] ?? "");
      for (const ad of kullanilan) expect(Object.keys(yasalBilgiler), ad).toContain(ad);
      for (const [, ad] of kosulsuz.matchAll(/\{([a-zA-Z]+)\}/g)) {
        expect(yasalBilgiler[ad as YasalBilgi].zorunlu, `${ad} koşulsuz yazılmış`).toBe(true);
      }
    },
  );

  it.each(yasalMetinKodlari)(
    "%s: biçimli metin temizliğinden değişmeden geçer, başlıkla başlar",
    (kod) => {
      const dolu = yasalMetniDoldur(sablonlar[kod].html, hepsiDolu, etiket);
      const etiketler = (h: string) => [...h.matchAll(/<\/?([a-z0-9]+)/g)].map((e) => e[1]);
      const ham = sablonlar[kod].html.replace(/\{\/\}|\{\?[a-zA-Z]+\}/g, "");
      expect(etiketler(dolu.html.replace(/<(\/?)h2[^>]*>/g, "<$1h3>"))).toEqual(etiketler(ham));
      expect(dolu.html.startsWith("<h2")).toBe(true);
      expect(dolu.eksikler).toEqual([]);
    },
  );

  // Şablona dönüş ve düzenleyici aynı denetimden geçer (kart 0368): koşullu parça tek bloğun içindedir.
  it.each(yasalMetinKodlari)("%s: işaretleri panelin denetiminden geçer", (kod) => {
    expect(isaretHatalari(sablonlar[kod].html)).toEqual([]);
    expect(duzenleyicidenIsaretlere(isaretlerdenDuzenleyiciye(sablonlar[kod].html, etiket))).toBe(
      sablonlar[kod].html,
    );
  });

  it("her zorunlu bilgi en az bir metinde geçer", () => {
    const hepsi = Object.values(sablonlar)
      .map((s) => s.html)
      .join("");
    for (const [ad, { zorunlu }] of Object.entries(yasalBilgiler)) {
      if (zorunlu) expect(hepsi, ad).toContain(`{${ad}}`);
    }
  });
});

describe("yasalMetniDoldur", () => {
  it("değeri HTML'e kaçırarak yazar", () => {
    const { html } = yasalMetniDoldur(
      "<p>{saticiUnvani}</p>",
      { saticiUnvani: `A <script>alert(1)</script> & "B"` },
      etiket,
    );
    expect(html).not.toContain("<script");
    expect(html).toContain("A &lt;script&gt;alert(1)&lt;/script&gt; &amp;");
  });

  it("boş zorunlu bilgi köşeli parantezli adıyla görünür ve eksik sayılır, sırası kayıttaki gibi", () => {
    const sonuc = yasalMetniDoldur(
      "<p>{telefon} {saticiUnvani} {telefon} {eposta}</p>",
      { eposta: "e@ornek.test", telefon: "  " },
      etiket,
    );
    expect(sonuc.html).toBe(
      "<p>[etiket-telefon] [etiket-saticiUnvani] [etiket-telefon] e@ornek.test</p>",
    );
    expect(sonuc.eksikler).toEqual(["saticiUnvani", "telefon"]);
  });

  it("koşullu parça bilgi boşsa hiç görünmez, doluysa görünür; zorunlu olmayan bilgi eksik sayılmaz", () => {
    const sablon = "<p>A.{?mersisNumarasi} MERSİS: {mersisNumarasi}.{/} B.</p>";
    expect(yasalMetniDoldur(sablon, {}, etiket)).toEqual({
      html: "<p>A. B.</p>",
      basliklar: [],
      eksikler: [],
    });
    expect(yasalMetniDoldur(sablon, { mersisNumarasi: "0123" }, etiket).html).toBe(
      "<p>A. MERSİS: 0123. B.</p>",
    );
  });

  it("iç içe ya da kapanmamış koşullu parça hatadır (vitrine işaret olarak düşmez)", () => {
    for (const sablon of [
      "<p>{?kepAdresi}a{?mersisNumarasi}b{/}c{/}</p>",
      "<p>{?kepAdresi}yarım</p>",
      "<p>fazla{/}</p>",
    ]) {
      expect(
        () => yasalMetniDoldur(sablon, { kepAdresi: "k", mersisNumarasi: "m" }, etiket),
        sablon,
      ).toThrow(/koşullu/);
      expect(() => yasalMetniDoldur(sablon, {}, etiket), sablon).toThrow(/koşullu/);
    }
  });

  it("içindekilerde başlık düz yazıdır (HTML varlığı çözülür)", () => {
    const { basliklar } = yasalMetniDoldur("<h3>Şikâyet &amp; itiraz 'x'</h3>", {}, etiket);
    expect(basliklar).toEqual([{ kimlik: "bolum-1", baslik: "Şikâyet & itiraz 'x'" }]);
  });

  it("kayıtta olmayan bilgi hatadır", () => {
    expect(() => yasalMetniDoldur("<p>{olmayan}</p>", {}, etiket)).toThrow(/olmayan/);
    expect(() => yasalMetniDoldur("<p>{?olmayan}x{/}</p>", {}, etiket)).toThrow(/olmayan/);
  });

  it("bölüm başlıkları h2 olur, sırayla kimlik alır; içindekiler düz yazıyla", () => {
    const sonuc = yasalMetniDoldur("<h3>Bir</h3><p>x</p><h3><strong>İki</strong></h3>", {}, etiket);
    expect(sonuc.html).toBe(
      '<h2 id="bolum-1">Bir</h2><p>x</p><h2 id="bolum-2"><strong>İki</strong></h2>',
    );
    expect(sonuc.basliklar).toEqual([
      { kimlik: "bolum-1", baslik: "Bir" },
      { kimlik: "bolum-2", baslik: "İki" },
    ]);
  });

  it("değerdeki bağlantı ya da etiket metne bağlantı olarak girmez", () => {
    const { html } = yasalMetniDoldur(
      "<p>{eposta}</p>",
      { eposta: '<a href="javascript:x">y</a>' },
      etiket,
    );
    expect(html).not.toContain("<a");
    expect(aciklamayiTemizle(html)).toBe(html);
  });

  it("adres adları tekil ve küçük harfli tireli", () => {
    const adlar = yasalMetinKodlari.map((k) => yasalMetinler[k].adresAdi);
    expect(new Set(adlar).size).toBe(adlar.length);
    for (const ad of adlar) expect(ad).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  it("koşullu parçanın içindeki satır sonu serbest, etiketteki işaret reddedilir", () => {
    expect(isaretHatalari("<p>{?telefon}Tel:<br>{telefon}{/}</p>")).toEqual([]);
    expect(isaretHatalari('<p><a href="{siteAdresi}">x</a></p>')).toEqual([
      { kod: "isaret-etikette" },
    ]);
  });
});
