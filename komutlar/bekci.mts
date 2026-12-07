// Bekçilerin sunucudaki toplayıcısı (kart 0400, karar 0241): kurulumu (pnpm bekci-kur) ve sunucu denetiminin onu
// ölçmesi. Toplayıcı sunucu/bekci/topla.sh, zamanlayıcısı aynı klasördeki iki systemd dosyasıdır. Kararlar sahip
// panelindedir (sahip-paneli/bekci/); burada yalnız toplayıcının kurulu, çalışan ve taze olduğu ölçülür.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bekciAyari } from "../sahip-paneli/bekci/kontroller.ts";
import { olcumlerDosyasi } from "../sahip-paneli/bekci/olcumler.ts";
import { hataIzlemeOrtami } from "../sahip-paneli/bekci/sunucu-kurallari.ts";
import { okumaKoku } from "../sahip-paneli/sunucu-kayitlari.ts";
import { gizliKok, hataIzlemeGizliBilgisi } from "./gizli-bilgi.mts";
import { heredoc } from "./yedek.mts";

const bekciKlasoru = join(import.meta.dirname, "..", "sunucu", "bekci");
export const bekciKoku = "/srv/altyapi/bekci";
export const toplayici = "topla.sh";
export const zamanlayici = "altyapi-bekci.timer";
export const zamanlayiciDosyalari = ["altyapi-bekci.service", zamanlayici] as const;
const olcumYolu = `${okumaKoku}/${olcumlerDosyasi}`;
// Toplayıcının hata izleme aracını okuduğu anahtar (kart 0440); pnpm sunucu-hata-izleme üretir.
export const hataOkumaAnahtari = `${gizliKok}/${hataIzlemeOrtami}/${hataIzlemeGizliBilgisi.klasor}/okuma_anahtari`;

const ozet = (yol: string): string =>
  createHash("sha256")
    .update(readFileSync(join(bekciKlasoru, yol)))
    .digest("hex");

// Kurulum kök kabuğunda çalışır; dosyalar betiğin içinde gider. Tekrar çalıştırılabilir. İlk ölçüm hemen alınır.
export const kurmaBetigi = (): string => `set -eu
sudo bash -s <<'KOK_SONU'
set -euo pipefail
install -d -m 0755 -o root -g root /srv/altyapi ${okumaKoku}
install -d -m 0700 -o root -g root ${bekciKoku}
${heredoc(`${bekciKoku}/${toplayici}`, readFileSync(join(bekciKlasoru, toplayici), "utf8"), "0700", "BEKCI_DOSYA_SONU")}
${zamanlayiciDosyalari.map((ad) => heredoc(`/etc/systemd/system/${ad}`, readFileSync(join(bekciKlasoru, ad), "utf8"), "0644", "BEKCI_DOSYA_SONU")).join("\n")}
systemctl daemon-reload
systemctl enable --now ${zamanlayici} >/dev/null 2>&1
systemctl start altyapi-bekci.service
echo bekci=kuruldu
KOK_SONU
`;

// Sunucu denetiminin ölçümü: zamanlayıcının durumu, kurulu dosyaların özeti, ölçümün yaşı (saniye) ve izni.
export const bekciOzetKomutu = `sudo sh -c 'systemctl is-enabled ${zamanlayici}; systemctl is-active ${zamanlayici}; for f in ${bekciKoku}/${toplayici} ${zamanlayiciDosyalari.map((ad) => `/etc/systemd/system/${ad}`).join(" ")}; do sha256sum "$f" | cut -d" " -f1; done; if [ -f ${olcumYolu} ]; then echo $(( $(date +%s) - $(stat -c %Y ${olcumYolu}) )); stat -c %a ${olcumYolu}; else echo yok; echo yok; fi; test -s ${hataOkumaAnahtari} && echo anahtar-var || echo anahtar-yok'`;

export const bekciDenetimHatalari = (cikti: string): string[] => {
  const [etkin, calisan, ...kalan] = cikti.trim().split("\n");
  const hatalar: string[] = [];
  if (etkin !== "enabled") hatalar.push("bekçilerin zamanlayıcısı etkin değil (pnpm bekci-kur)");
  if (calisan !== "active") hatalar.push("bekçilerin zamanlayıcısı çalışmıyor");
  [toplayici, ...zamanlayiciDosyalari].forEach((ad, i) => {
    if (kalan[i] !== ozet(ad)) hatalar.push(`${ad} projedekiyle aynı değil (pnpm bekci-kur)`);
  });
  const yas = kalan[3];
  const izin = kalan[4];
  if (yas === undefined || !/^-?\d+$/.test(yas)) hatalar.push("bekçilerin ölçümü yok");
  else if (Number(yas) > bekciAyari.olcumEnEskiSaniye)
    hatalar.push(`bekçilerin son ölçümü ${Math.round(Number(yas) / 60)} dakika önce`);
  if (izin !== undefined && izin !== "yok" && izin !== "644")
    hatalar.push(`bekçilerin ölçümü herkese okunur değil (${izin})`);
  if (kalan[5] !== "anahtar-var")
    hatalar.push("bekçilerin hata izleme okuma anahtarı yok (pnpm sunucu-hata-izleme)");
  return hatalar;
};
