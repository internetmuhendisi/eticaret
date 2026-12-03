// İki sürüm arasındaki notların özeti (kart 0402, karar 0243): güvenlik, sitenin yapması gerekenler, veritabanı ve
// yedekten dönüş, mağaza sahibinin göreceği değişiklikler. Adres: /surumler/aralik?eski=<sürüm>&yeni=<sürüm>.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { doldur } from "../../../../../cekirdek/metinler/doldur";
import { PanelSayfaIskeleti } from "../../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { surumlerAdresi } from "../../../../adresler";
import { metin } from "../../../../metin";
import { AralikEkrani } from "../../../../surumler/ekranlar";
import { aralikVerisi } from "../../../../surumler/veri";

export const dynamic = "force-dynamic";

type Sorgu = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const okunan = async (searchParams: Sorgu["searchParams"]) => {
  const sorgu = await searchParams;
  const tek = (d: string | string[] | undefined) => (typeof d === "string" ? d : "");
  return aralikVerisi(tek(sorgu["eski"]), tek(sorgu["yeni"]));
};

const baslik = (veri: NonNullable<Awaited<ReturnType<typeof okunan>>>) => {
  const site = veri.siteler.map((s) => s.ad).join(", ");
  return site === ""
    ? doldur(metin("sahip.surumler.aralik.baslik"), { eski: veri.eski, yeni: veri.yeni })
    : doldur(metin("sahip.surumler.aralik.basliksite"), { site, eski: veri.eski, yeni: veri.yeni });
};

export async function generateMetadata({ searchParams }: Sorgu): Promise<Metadata> {
  const veri = await okunan(searchParams);
  return { title: veri === null ? metin("sahip.surumler.aralik.bulunamadi") : baslik(veri) };
}

export default async function AralikSayfasi({ searchParams }: Sorgu) {
  const veri = await okunan(searchParams);
  if (veri === null) notFound();
  return (
    <PanelSayfaIskeleti
      yol={[
        { ad: metin("sahip.surumler.baslik"), adres: surumlerAdresi },
        { ad: metin("sahip.surumler.aralik.yol") },
      ]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={baslik(veri)}
      aciklama={doldur(metin("sahip.surumler.aralik.aciklama"), {
        sayi: String(veri.ozet.surumler.length),
      })}
    >
      <AralikEkrani veri={veri} />
    </PanelSayfaIskeleti>
  );
}
