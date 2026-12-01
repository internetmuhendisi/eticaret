// Arka plan işinin türünün okunur adı (kart 0059): panelin Hatalı işler ekranı, zilin satırı ve hatalı iş e-postası
// kullanır. Her kayıtlı işin adı metin dosyasındadır (`yonetim.hataliIsler.isTuru.<tür>`, testi
// cekirdek/yonetim-paneli/testler/hatali-isler.test.ts). Kayıttan kalkmış eski bir türün adı yoksa türün kodu yazılır.
import type { MetinAnahtari } from "../../metinler/metin.ts";

export const isTuruAnahtari = (tur: string): MetinAnahtari =>
  `yonetim.hataliIsler.isTuru.${tur}` as MetinAnahtari;

export const isTuruAdi = (metin: (anahtar: MetinAnahtari) => string, tur: string): string => {
  try {
    return metin(isTuruAnahtari(tur));
  } catch {
    return tur;
  }
};
