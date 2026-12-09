// Güncellemenin bekçi sorgusu gerçek sahip veritabanıyla (kart 0467, karar 0263): uyarının bilerek yapılan deneme diye
// işaretlenmiş olayı. Sorgu eski sahip panelinde (alan yokken) de çalışır ve her uyarıya null verir; alan varken yalnız
// işaretli olaya bağlı uyarı olayın kimliğini alır, işaretsiz olayınki ve olaya bağlı olmayan null kalır. Yerel
// veritabanı kutusu açık olmalı.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { baglan, type Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import { adres } from "../../cekirdek/veritabani/testler/adresler.ts";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../cekirdek/veritabani/testler/deneme-sitesi.ts";
import type { KontrolKodu } from "../../sahip-paneli/bekci/kontroller.ts";
import { bekciUyarilari } from "../../sahip-paneli/bekci/model.ts";
import { uyaridanOlay } from "../../sahip-paneli/olaylar/servis.ts";
import { sahipVeritabaniniGuncelle } from "../../sahip-paneli/veritabani/guncelle.ts";
import { bekciDurumuSemasi, bekciDurumuSorgusu } from "../guncelleme.mts";

const ad = `guncelleme_bekci_${randomBytes(4).toString("hex")}`;
const sifre = randomBytes(24).toString("base64url");
let vt: Veritabani;
const yer = "deneme/ornek-magaza";

beforeAll(async () => {
  await denemeVeritabaniAc(ad, sifre);
  vt = baglan(adres(ad, sifre, ad));
  await sahipVeritabaniniGuncelle(vt);
});
afterAll(async () => {
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

const uyariAc = async (kontrol: KontrolKodu, uyariYeri = yer) => {
  const [u] = await vt
    .insert(bekciUyarilari)
    .values({
      kontrol,
      yer: uyariYeri,
      ilk_neden: `${kontrol} kırmızı`,
      son_neden: "",
      // Sorgu açık ve kapanmış uyarıya aynı biçimde olayı verir; kapanmanın kuralı guncelleme.test.ts'tedir.
      acilma: new Date("2026-12-08T18:00:00Z"),
    })
    .returning();
  return u as typeof bekciUyarilari.$inferSelect;
};
const olayaBagla = (u: typeof bekciUyarilari.$inferSelect) =>
  vt.transaction(
    async (islem) =>
      (
        await uyaridanOlay(islem, {
          uyari: { ...u, kontrol: u.kontrol as KontrolKodu },
          baslik: `${u.yer}: ${u.kontrol}`,
          satista: false,
        })
      ).olay,
  );
const oku = async () => {
  const [satir] = (await vt.$client.query(bekciDurumuSorgusu(yer))).rows;
  const durum = bekciDurumuSemasi.parse(
    (satir as { json_build_object: unknown }).json_build_object,
  );
  return Object.fromEntries(durum.uyarilar.map((u) => [u.kontrol, u.deneme_olayi]));
};

describe("bekçi sorgusunda bilerek deneme", () => {
  it("alan yokken her uyarı null; alan varken yalnız işaretli olaya bağlı uyarı olayın kimliğini alır", async () => {
    // Bugünkü sahip panelinde alan yok: sorgu düşmez.
    const kolon = await vt.$client.query(
      "select 1 from information_schema.columns where table_name = 'olaylar' and column_name = 'bilerek_deneme'",
    );
    const alanVar = (kolon.rowCount ?? 0) > 0;
    const isaretlenecek = await olayaBagla(await uyariAc("hata-artisi"));
    await olayaBagla(await uyariAc("prova"));
    await uyariAc("site-acik");
    // Başka yerin uyarısı gelmez.
    await olayaBagla(await uyariAc("disk", "deneme/toprak-atolye"));
    expect(await oku()).toEqual({ "hata-artisi": null, prova: null, "site-acik": null });

    // Alan eklenmiş sahip paneli: işaret yalnız o olayı kapsar.
    if (!alanVar) {
      await vt.$client.query(
        "alter table olaylar add column bilerek_deneme boolean not null default false",
      );
    }
    await vt.$client.query("update olaylar set bilerek_deneme = true where kimlik = $1", [
      isaretlenecek,
    ]);
    expect(await oku()).toEqual({
      "hata-artisi": isaretlenecek,
      prova: null,
      "site-acik": null,
    });
  });
});
