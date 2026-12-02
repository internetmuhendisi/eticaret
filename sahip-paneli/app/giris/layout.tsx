// Giriş, kod ve kurulum sayfalarının sade düzeni: mağaza panelininkiyle aynı (cekirdek/yonetim-paneli/stil.ts),
// altyapı adı alt köşede küçük.
import type { ReactNode } from "react";
import { altyapiAdi } from "../../../cekirdek/kayitlar/altyapi";
import { stil } from "../../../cekirdek/yonetim-paneli/stil";

export default function GirisDuzeni({ children }: { children: ReactNode }) {
  return (
    <div className={stil.sarmal}>
      <div className={stil.icerik}>{children}</div>
      <small className={stil.altyapiAdi}>{altyapiAdi}</small>
    </div>
  );
}
