// Olay haberi denemesinin kararı (kart 0442): aracın çıktısı okunur; haber, panel satırı, sahip panelinden giden
// e-postanın kaydı, açık uyarı ve kalan kayıt ayrı ayrı denetlenir. Denemenin kendisi sunucuda çalışır.
import { describe, expect, it } from "vitest";
import { haberCiktisiniOku, haberDenemesiHatalari } from "../olay-haberi-denemesi.mts";

const kimlik = "0b6d4c6e-3f6b-4b8a-9a1a-2f0c9d7e5a11";
const cikti = `haber       kimlik=${kimlik} panel=yazildi eposta=sahip-paneli alici=1\nolay        x kapandı\n`;
const tamam = {
  haber: haberCiktisiniOku(cikti),
  panelSatiri: 1,
  epostaKaydi: 1,
  acikUyari: 0,
  kalanlar: [] as string[],
};

describe("olay haberi denemesinin kararı", () => {
  it("aracın çıktısı okunur, bozuk çıktı null", () => {
    expect(haberCiktisiniOku(cikti)).toEqual({
      kimlik,
      panel: "yazildi",
      eposta: "sahip-paneli",
      alici: 1,
    });
    expect(haberCiktisiniOku("haber kimlik=x panel=yazildi")).toBeNull();
  });

  it("her eksik ayrı hata, tam ölçüm yeşil", () => {
    expect(haberDenemesiHatalari(tamam)).toEqual([]);
    const h = tamam.haber as NonNullable<typeof tamam.haber>;
    expect(haberDenemesiHatalari({ ...tamam, haber: null })).toEqual(["haber gönderilmedi"]);
    expect(haberDenemesiHatalari({ ...tamam, haber: { ...h, panel: "bekliyor" } })).toHaveLength(1);
    expect(haberDenemesiHatalari({ ...tamam, haber: { ...h, eposta: "site" } })).toHaveLength(1);
    expect(haberDenemesiHatalari({ ...tamam, haber: { ...h, alici: 0 } })).toEqual(["alıcı yok"]);
    expect(haberDenemesiHatalari({ ...tamam, panelSatiri: 0 })).toHaveLength(1);
    expect(haberDenemesiHatalari({ ...tamam, epostaKaydi: 0 })).toHaveLength(1);
    expect(haberDenemesiHatalari({ ...tamam, acikUyari: 1 })).toHaveLength(1);
    expect(haberDenemesiHatalari({ ...tamam, kalanlar: ["ağ duruyor"] })).toEqual(["ağ duruyor"]);
  });
});
