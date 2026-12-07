// Sahip panelinin e-posta göndericisi (karar 0241): kendi anahtarıyla; anahtar okunamazsa gönderici yoktur. Gönderen
// adresi kutunun değişkeninden (BEKCI_GONDEREN). Bekçiler, denetim raporu ve olay haberi (kart 0442) kullanır.
import { disaridanGizliBilgi } from "../../cekirdek/ayar-semasi/disaridan-gizli-bilgi.ts";
import { epostaGondericisi } from "../../cekirdek/moduller/eposta/gonderici.ts";
import { bekciGonderenDegiskeni } from "../yoklama/kayit.ts";

export const sahipGondericisi = () => {
  try {
    return epostaGondericisi(undefined, undefined, () => disaridanGizliBilgi("EPOSTA_ANAHTARI"));
  } catch {
    return undefined;
  }
};

export const sahipGonderenAdresi = (): string | null => process.env[bekciGonderenDegiskeni] || null;
