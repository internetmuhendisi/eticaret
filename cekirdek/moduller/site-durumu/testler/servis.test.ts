// Sitenin durumu gerçek veritabanıyla (kart 0399, karar 0012 ve 0239): her alan kaynağının sonucuyla aynı (satış raporu,
// sipariş sayıları, kuyruk, açılış ölçümü, satış kuralı), biçim şemadan geçer, kişisel veri yoktur. Boş sitede de
// çalışır. Uçtaki anahtar denetimi cekirdek/kapi/testler/site-durumu-ucu.test.ts'te.
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { arkaPlanIsleri } from "../../../arka-plan-isleri/model.ts";
import { satistaMi, siparisAlinirMi } from "../../../ayar-semasi/satis.ts";
import { isDurumu } from "../../../kayitlar/arka-plan.ts";
import { gunEkle, takvimGunu } from "../../../metinler/bicimleyici.ts";
import { cekirdekSurumu } from "../../../surum.ts";
import { gizliGeciyor } from "../../../testler/gizli-deger.ts";
import { acilisOlcumu } from "../../acilis/olcum.ts";
import { satisRaporu } from "../../rapor/satis.ts";
import { hazirla, ode, site, tz, ver, yonetim } from "../../rapor/testler/ortak.ts";
import { siteDurumuSemasi } from "../sema.ts";
import { siteDurumu } from "../servis.ts";

vi.setConfig({ testTimeout: 120_000 });

const simdi = new Date("2026-11-20T10:00:00.000Z");
const dakika = 60_000;

describe("sitenin durumu", () => {
  it("her alan kaynağıyla aynı, biçim şemadan geçer, kişisel veri yok", async () => {
    const h = await hazirla("site-durumu");
    const birim = await h.urunAc({ fiyat: 12_500 });
    // Bugün ödenen sipariş (12.500 × 2), beş gün önce ödenen (12.500), ödeme bekleyen bir sipariş.
    await ode(h.vt, await ver(h.vt, [{ birim, adet: 2 }]), new Date(simdi.getTime() - dakika));
    await ode(
      h.vt,
      await ver(h.vt, [{ birim, adet: 1 }]),
      new Date(simdi.getTime() - 5 * 24 * 60 * dakika),
    );
    await ver(h.vt, [{ birim, adet: 3 }]);
    // Hatalı işler (iki türde üç), sırası gelmiş iki iş ve sırası gelmemiş bir iş.
    const is = (tur: string, durum: string, calisma: Date) => ({
      tur,
      girdi: {},
      durum,
      en_cok_deneme: 3,
      calisma_zamani: calisma,
      ...(durum === isDurumu.hata ? { bitis_zamani: simdi, son_hata: "deneme" } : {}),
    });
    await h.vt
      .insert(arkaPlanIsleri)
      .values([
        is("eposta-gonder", isDurumu.hata, simdi),
        is("eposta-gonder", isDurumu.hata, simdi),
        is("trendyol-baglanti-yoklamasi", isDurumu.hata, simdi),
        is("deneme-a", isDurumu.bekliyor, new Date(simdi.getTime() - 7 * dakika)),
        is("deneme-b", isDurumu.bekliyor, new Date(simdi.getTime() - dakika)),
        is("deneme-c", isDurumu.bekliyor, new Date(simdi.getTime() + 10 * dakika)),
      ]);

    const durum = await siteDurumu(h.vt, site, simdi);
    expect(siteDurumuSemasi.parse(durum)).toEqual(durum);

    // Elle bilinen değerler.
    expect(durum.siparisler.bugun).toEqual({ ciro: 25_000, siparis: 1 });
    expect(durum.siparisler.yediGun).toEqual({ ciro: 37_500, siparis: 2 });
    expect(durum.siparisler.odemeBekleyen).toBe(1);
    expect(durum.siparisler.paraBirimi).toBe(site.ayarlar.paraBirimi);
    expect(durum.isler.hatali).toEqual({
      toplam: 3,
      turler: { "eposta-gonder": 2, "trendyol-baglanti-yoklamasi": 1 },
    });
    expect(durum.isler.bekleyen).toEqual({ toplam: 2, enEskiSaniye: 7 * 60 });

    // Kaynaklarla aynı.
    const bugun = takvimGunu(simdi, tz);
    const rapor = satisRaporu(site);
    const gunluk = await rapor.ozet(h.vt, { baslangic: bugun, bitis: bugun });
    const haftalik = await rapor.ozet(h.vt, { baslangic: gunEkle(bugun, -6), bitis: bugun });
    expect(durum.siparisler.bugun).toEqual({
      ciro: gunluk.netSatis,
      siparis: gunluk.siparisSayisi,
    });
    expect(durum.siparisler.yediGun).toEqual({
      ciro: haftalik.netSatis,
      siparis: haftalik.siparisSayisi,
    });
    const sayilar = await yonetim.panoSayilari(h.vt, 0);
    expect(durum.siparisler.bakilacak).toBe(sayilar.bakilacak.adet);
    expect(durum.siparisler.iade).toBe(sayilar.iade.adet);
    expect(durum.acilis).toEqual(await acilisOlcumu(h.vt, site));
    expect(durum.cekirdek).toEqual({ surum: cekirdekSurumu, iz: null });
    expect(durum.eklentiler).toEqual(site.ayarlar.eklentiler);
    expect(durum.satis).toEqual({
      satista: satistaMi(site, simdi),
      siparisAliyor: siparisAlinirMi(site, simdi),
    });
    expect(durum.an).toBe(simdi.toISOString());

    // Kişisel veri yok: siparişin e-postası, adı, soyadı, telefonu, açık adresi ve posta kodu, üyenin e-postası.
    const uye = await h.uyeAc();
    await ver(h.vt, [{ birim, adet: 1 }], undefined, { musteri: uye });
    const metin = JSON.stringify(await siteDurumu(h.vt, site, simdi));
    for (const deger of [
      "misafir@ornek.test",
      "Deniz",
      "Yılmaz",
      "555 123 45 67",
      "Atatürk Bulvarı",
      "06420",
      "uye-",
      "@ornek.test",
    ]) {
      expect(gizliGeciyor(metin, deger), deger).toBe(false);
    }
  });

  it("parmak izi görüntüden gelir; boş sitede sayılar sıfırdır", async () => {
    const h = await hazirla("site-durumu-bos");
    const iz = `v1:${randomUUID()}`;
    vi.stubEnv("CEKIRDEK_IZI", iz);
    try {
      const durum = await siteDurumu(h.vt, site, simdi);
      expect(durum.cekirdek.iz).toBe(iz);
      expect(durum.siparisler).toMatchObject({
        bugun: { ciro: 0, siparis: 0 },
        yediGun: { ciro: 0, siparis: 0 },
        odemeBekleyen: 0,
        bakilacak: 0,
        iade: 0,
      });
      expect(durum.isler).toEqual({
        hatali: { toplam: 0, turler: {} },
        bekleyen: { toplam: 0, enEskiSaniye: null },
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
