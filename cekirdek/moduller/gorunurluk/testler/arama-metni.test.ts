// Arama sonucunun başlığı ve açıklamasının tek kuralı (kart 0470, karar 0266): kaydın arama alanları doluyken onlar,
// boşken bugünkü kalıp (kart 0135) aynen; ana sayfada mağaza sahibinin ayarı, boşken mağaza adı ve varsayılan kalıp.
import { describe, expect, it } from "vitest";
import { aciklamaKisalt, anaSayfaAramaMetni, kaydinAramaMetni } from "../arama-metni.ts";

const kaliplar = {
  sekme: "{baslik} | {magaza}",
  aciklama: "{ad} ürününü {magaza} mağazasında inceleyin.",
};
const bos = { aramaBasligi: null, aramaAciklamasi: null };

describe("kaydın arama metni", () => {
  it("alanlar boşken kalıp: başlık adı, açıklama kaydın açıklaması ya da türün kalıbı", () => {
    expect(kaydinAramaMetni({ ad: "Matara", aciklama: null, ...bos }, "Kuzey", kaliplar)).toEqual({
      sayfaBasligi: "Matara",
      baslik: "Matara | Kuzey",
      aciklama: "Matara ürününü Kuzey mağazasında inceleyin.",
    });
    expect(
      kaydinAramaMetni({ ad: "Matara", aciklama: "  Çelik\n matara.  ", ...bos }, "Kuzey", kaliplar)
        .aciklama,
    ).toBe("Çelik matara.");
    // Yalnız boşluk boş sayılır.
    expect(
      kaydinAramaMetni(
        { ad: "Matara", aciklama: null, aramaBasligi: "   ", aramaAciklamasi: "\n" },
        "Kuzey",
        kaliplar,
      ).baslik,
    ).toBe("Matara | Kuzey");
  });

  it("alanlar doluyken onlar: başlık kalıba dökülür, arama açıklaması kısaltılmaz", () => {
    const uzun = `${"a ".repeat(150)}son`;
    expect(
      kaydinAramaMetni(
        {
          ad: "Matara",
          aciklama: "Kendi",
          aramaBasligi: "Alüminyum Matara 1 l",
          aramaAciklamasi: uzun,
        },
        "Kuzey",
        kaliplar,
      ),
    ).toEqual({
      sayfaBasligi: "Alüminyum Matara 1 l",
      baslik: "Alüminyum Matara 1 l | Kuzey",
      aciklama: uzun.replace(/\s+/g, " "),
    });
  });

  it("kaydın kendi açıklaması 160 harfte sözcük sonunda kısaltılır", () => {
    const uzun = "sözcük ".repeat(40);
    const sonuc = kaydinAramaMetni({ ad: "Matara", aciklama: uzun, ...bos }, "Kuzey", kaliplar);
    expect(sonuc.aciklama).toBe(aciklamaKisalt(uzun));
    expect(Array.from(sonuc.aciklama).length).toBeLessThanOrEqual(160);
    expect(sonuc.aciklama.endsWith("…")).toBe(true);
  });
});

describe("ana sayfanın arama metni", () => {
  const kalip = "{magaza} çevrimiçi mağazası.";
  it("ayar yokken mağaza adı ve varsayılan kalıp", () => {
    expect(anaSayfaAramaMetni(undefined, "Kuzey", kalip)).toEqual({
      baslik: "Kuzey",
      aciklama: "Kuzey çevrimiçi mağazası.",
    });
    expect(anaSayfaAramaMetni({ aramaBasligi: " " }, "Kuzey", kalip).baslik).toBe("Kuzey");
  });
  it("ayar doluyken onlar; başlığa mağaza adı eklenmez", () => {
    expect(
      anaSayfaAramaMetni(
        { aramaBasligi: "Matara ve matara", aramaAciklamasi: "Doğada kullanılan kaplar." },
        "Kuzey",
        kalip,
      ),
    ).toEqual({ baslik: "Matara ve matara", aciklama: "Doğada kullanılan kaplar." });
  });
});
