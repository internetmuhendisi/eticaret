// Sahip panelinin hız ölçümü (kart 0398): giriş sayfası vitrinin hız ölçümüyle aynı ölçümle (cekirdek/testler/hiz/
// olcum.ts) ve aynı hedeflerle ölçülür; kod sınırı sahip panelinindir (sahipPaneliKodu). Etkileşim kısa şifreyle
// göndermektir: uyarı görünmezse ölçüm boştur, test kırmızıdır. Tepki 16 ms'den kısaysa 0 yazılır (tarayıcının en
// küçük eşiği). Sunucu şifreli vekilsiz, HTTP/1.1'dir (komutlar/sahip-tarayici-sunucusu.mts): koşul vitrininkinden
// ağırdır.
import { expect, type Page, test } from "@playwright/test";
import { hizHedefleri, olcumSayisi, sahipPaneliKodu } from "../../../cekirdek/testler/hiz/hedefler";
import { islemciYavaslatmasi, type Olcum, olc, ortanca } from "../../../cekirdek/testler/hiz/olcum";
import { metin } from "../../metin";

// Kısa şifre form doğrulamasında kalır: sunucuya istek gitmez, hesabın deneme sınırı dolmaz.
const kisaSifreyleGonder = async (sayfa: Page) => {
  await sayfa.getByLabel(metin("yonetim.giris.eposta")).fill("olcum@sahip.test");
  await sayfa.getByLabel(metin("yonetim.giris.sifre")).fill("x");
  await sayfa.getByRole("button", { name: metin("yonetim.giris.gonder") }).click();
  await expect(sayfa.getByText(metin("yonetim.giris.hataBilgi"))).toBeVisible();
};

test("hız ölçümü: sahip panelinin girişi", async ({ browser, baseURL }) => {
  const yavaslatma = await islemciYavaslatmasi(browser);
  const olcumler: Olcum[] = [];
  for (let sira = 0; sira < olcumSayisi; sira += 1)
    olcumler.push(await olc(browser, `${baseURL}/giris`, yavaslatma, kisaSifreyleGonder));
  const sonuc = {
    anaIcerik: ortanca(olcumler.map((o) => o.anaIcerik)),
    kayma: ortanca(olcumler.map((o) => o.kayma)),
    tepki: ortanca(olcumler.map((o) => o.tepki)),
    kod: ortanca(olcumler.map((o) => o.kod)),
  };
  const ozet = `sahip girişi: ana içerik ${Math.round(sonuc.anaIcerik)} ms, kayma ${sonuc.kayma.toFixed(3)}, tepki ${Math.round(sonuc.tepki)} ms, kod ${Math.round(sonuc.kod)} KB (işlemci ${yavaslatma}x)`;
  process.stdout.write(`${ozet}\n`);
  expect(sonuc.anaIcerik, ozet).toBeGreaterThan(0);
  const sinirlar = { ...hizHedefleri, kod: sahipPaneliKodu };
  for (const olcu of Object.keys(sinirlar) as (keyof typeof sinirlar)[]) {
    expect(sonuc[olcu], `${ozet}; ${olcu} sınırı ${sinirlar[olcu]}`).toBeLessThanOrEqual(
      sinirlar[olcu],
    );
  }
});
