// Sahip panelinin veritabanındaki adları (kart 0398, karar 0237). Başka hiçbir şeyi içe aktarmaz: sayfalar ve açılış
// dosyası da okur, sunucu kodunu derlemeye çekmez.

// Veritabanı kimliğinde yazan ad. İki tireli adı hiçbir site alamaz (komutlar/on-kapi.mts).
export const sahipPaneliAdi = "sahip--paneli";

// Veritabanının ve veritabanı kullanıcısının adı. Sitelerinki site_ ile başlar (siteVeritabaniAdi): çakışmaz.
export const sahipVeritabaniAdi = "sahip_paneli";

// Sunucudaki adı: gizli bilgi klasörü, yayın ve yedek kaydı (komutlar/sahip-paneli-adlari.mts, sahipAdi).
export const sahipSunucuAdi = "altyapi--sahip";

// Olay haberi denemesinin geçici sitesi (kart 0442, komutlar/olay-haberi-denemesi.mts): sunucu aracının denemesi yalnız
// bu yere haber gönderir, gerçek bir mağazaya gitmez.
export const olayHaberiDenemeKodu = "haber-deneme";
export const olayHaberiDenemeYeri = `deneme/${olayHaberiDenemeKodu}`;
