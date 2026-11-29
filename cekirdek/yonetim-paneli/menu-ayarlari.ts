// Panel menüsünde sayfayı açan site ayarlarının okunması (kart 0348), sunucuda. Sayfa ağacı ayarın adını taşır
// (menuAyari); ayarın anlamı modülündedir.
import type { Site } from "../ayar-semasi/site-klasoru";
import { demolarAcikMi } from "../moduller/demo/sunulan";
import type { MenuAyari } from "./sayfa-agaci";

export const menuAyariAcikMi: Record<MenuAyari, (site: Site) => boolean> = {
  demolarEkrani: (site) => demolarAcikMi(site.ayarlar),
};
