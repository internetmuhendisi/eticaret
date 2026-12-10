// Mağazanın yapılandırılmış verisinin mağaza ayarlarından kurulması (kart 0379, karar 0268): il ve ilçe koddan
// adla, sosyal hesaplar adresleriyle, logo logo ucunun yoluyla; boş bilgi yazılmaz, ad yoksa kimlikteki ad.
import { describe, expect, it } from "vitest";
import { logonunYolu, logoUcuYolu } from "../../moduller/magaza-ayarlari/logo.ts";
import { magazaBilgisi } from "../yapilandirilmis-veri.tsx";

const logo = {
  kaynak: "yuklenen",
  icerik: Buffer.from(""),
  mime: "image/png",
  etiket: "0123456789abcdef0123",
} as const;

describe("mağazanın bilgisi", () => {
  it("ayarlardan: il ve ilçe adla, sosyal hesap adresle, logo ucun yoluyla", () => {
    const bilgi = magazaBilgisi(
      {
        magazaAdi: "Deneme Dükkânı",
        iletisimTelefonu: "+90 555 000 00 00",
        iletisimEpostasi: "iletisim@magaza.example",
        magazaAdresi: {
          ulke: "TR",
          il: "TR-06",
          ilce: "TR-06-007",
          adres: "Deneme Sokak No: 1",
          postaKodu: "06000",
        },
        sosyalHesaplar: [{ site: "instagram", hesap: "deneme" }],
      },
      logo,
      "Kimlikteki ad",
    );
    expect(bilgi).toEqual({
      ad: "Deneme Dükkânı",
      logo: logonunYolu(logo),
      telefon: "+90 555 000 00 00",
      eposta: "iletisim@magaza.example",
      adres: {
        sokak: "Deneme Sokak No: 1",
        ilce: "Çankaya",
        il: "Ankara",
        postaKodu: "06000",
        ulke: "TR",
      },
      sosyalHesaplar: ["https://www.instagram.com/deneme"],
    });
    expect(bilgi.logo?.startsWith(logoUcuYolu)).toBe(true);
  });

  it("boş bilgi yazılmaz, ad yoksa kimlikteki ad", () => {
    expect(
      magazaBilgisi(
        {
          magazaAdi: undefined,
          iletisimTelefonu: undefined,
          iletisimEpostasi: undefined,
          magazaAdresi: undefined,
          sosyalHesaplar: [],
        },
        undefined,
        "Kimlikteki ad",
      ),
    ).toEqual({ ad: "Kimlikteki ad", sosyalHesaplar: [] });
  });
});
