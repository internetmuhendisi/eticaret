// Sitenin zorunlu çerezleri ve tarayıcı depoları (kart 0370, karar 0219): çerez politikasındaki maddeleriyle. Politika
// metni her maddeyi "<li><madde>:" ile yazar (bas); metnin maddeleri ve sitenin kullandığı çerez adları bu kayıtla
// aynıdır (cekirdek/testler/cerez-politikasi.test.ts). Yeni bir çerez ya da depo anahtarı eklenince buraya da yazılır.
// Tarayıcı koduna gitmez (öteki kayıtları içe aktarır).

import { cerezTercihi } from "./cerezler.ts";
import { favoriCerezi, favoriDepoAnahtari } from "./favori.ts";
import { girisAdimiCerezi, oturumCerezAdlari } from "./oturum.ts";
import { sepetCerezi, sepetDepoAnahtari, sepetKuponAnahtari } from "./sepet.ts";
import { siparisErisimCerezi, siparisTakipCerezi } from "./siparis.ts";
import { temaDemosu } from "./tema.ts";

export const zorunluCerezler = {
  oturum: {
    bas: "Oturum",
    cerezler: [
      ...Object.values(oturumCerezAdlari).flatMap((adlar) => Object.values(adlar)),
      girisAdimiCerezi,
    ],
    // Şifre yenileme ve ekibe davet bağlantısının anahtarı sekmenin deposunda, form gönderilene kadar
    // (cekirdek/moduller/oturum/sifirlama-formlari.tsx, cekirdek/yonetim-paneli/davet-kabul-formu.tsx).
    depolar: ["sifre-sifirlama-anahtari", "yonetici-davet-anahtari"],
  },
  "sepet-favoriler": {
    bas: "Sepet ve favoriler",
    cerezler: [sepetCerezi.ad, favoriCerezi.ad],
    depolar: [sepetDepoAnahtari, sepetKuponAnahtari, favoriDepoAnahtari],
  },
  siparis: {
    bas: "Sipariş",
    cerezler: [siparisErisimCerezi.ad, siparisTakipCerezi.ad],
    // Kartla ödemeye giden sekmenin bilgileri (sekmenin deposu, cekirdek/vitrin/odeme/kart-donusu.ts).
    depolar: ["odeme-oturumu", "odeme-taslagi"],
  },
  tercihler: {
    bas: "Tercihler",
    cerezler: [cerezTercihi.ad, temaDemosu.cerez],
    depolar: [],
  },
} as const satisfies Record<
  string,
  { bas: string; cerezler: readonly string[]; depolar: readonly string[] }
>;
