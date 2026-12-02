// Kategori kutularının görünüşü (kart 0110; Canlı Çarşı taslağı): ızgara ya da kaydırmalı şerit. Kutular, başlık ve
// ızgara izgara.tsx'tedir; bu dosya yalnız şeridi ekler (kart 0392).
import {
  Serit,
  SeritDugmeleri,
  SeritIcerigi,
  SeritOgesi,
} from "../../../../bilesenler/parcalar/serit";
import { metin } from "../../../metinler/site-metni";
import type { BolumGorunumuOzellikleri } from "../../bolum-kutuphanesi/cerceve-gorunumleri";
import { KategoriKutulariIzgarasi, type KategoriSeridi } from "./izgara";

export { kategoriKutulari } from "./izgara";

const serit: KategoriSeridi = (kutular, etiket) => (
  <Serit
    metinler={{
      etiket,
      seritTanimi: metin("ortak.parca.seritTanimi"),
      ogeTanimi: metin("ortak.parca.seritOgesi"),
      onceki: metin("ortak.parca.onceki"),
      sonraki: metin("ortak.parca.sonraki"),
    }}
  >
    <SeritIcerigi>
      {kutular.map((oge) => (
        <SeritOgesi key={oge.anahtar} className="basis-1/3 tablet:basis-1/4 masaustu:basis-1/6">
          {oge.icerik}
        </SeritOgesi>
      ))}
    </SeritIcerigi>
    <SeritDugmeleri />
  </Serit>
);

export function KategoriKutulariGorunumu(ozellikler: BolumGorunumuOzellikleri) {
  return <KategoriKutulariIzgarasi {...ozellikler} serit={serit} />;
}
