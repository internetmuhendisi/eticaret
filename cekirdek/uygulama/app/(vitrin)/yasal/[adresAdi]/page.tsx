// Vitrinin yasal metin sayfası (kart 0063, karar 0216): /yasal/<adres adı>, metinler cekirdek/kayitlar/yasal-metinler.ts.
import type { Metadata } from "next";
import type { AdresParametreleri } from "../../../../../vitrin/kayit-sayfasi";
import { YasalSayfa, yasalSayfaBilgisi } from "../../../../../vitrin/yasal/yasal-sayfa";

type Ozellikler = { params: AdresParametreleri };

export const generateMetadata = ({ params }: Ozellikler): Promise<Metadata> =>
  yasalSayfaBilgisi(params);

export default function YasalSayfaAdresi({ params }: Ozellikler) {
  return <YasalSayfa parametreler={params} />;
}
