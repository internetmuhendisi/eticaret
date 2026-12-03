// Sahip panelinin oturumlu uçlarının oturum denetimi (kart 0408, 0399): uçlar herkese açık girişte tanımlanır (sahip
// veritabanında rol yoktur), oturumu bununla sorar. Oturum açık değilse "oturum-yok", servis çağrılmaz.
import { istektekiAnahtarlar } from "../../cekirdek/kapi/oturum-cerezi";
import { BilinenHata } from "../../cekirdek/kapi/zarf";
import { sahipOturumu } from "../../cekirdek/kayitlar/oturum";
import { oturumunHesabi } from "../../cekirdek/moduller/oturum/servis";
import { sahipVeritabani } from "../oturum";

export const oturumuIste = async (istek: Request): Promise<string> => {
  const hesapKimligi = await oturumunHesabi(
    sahipVeritabani(),
    "yonetici",
    istektekiAnahtarlar(istek, "yonetici", sahipOturumu.cerezAdlari),
  );
  if (hesapKimligi === null) throw new BilinenHata("oturum-yok");
  return hesapKimligi;
};
