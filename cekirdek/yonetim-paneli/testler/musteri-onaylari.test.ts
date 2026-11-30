// Müşterinin onay geçmişinde satırın durumu (kart 0371, karar 0220): verilen izin "verildi"; aynı türün daha eski bir
// satırı verilmişse (servis veritabanından söyler) verilmemiş satır "geri alındı", değilse "verilmedi"; KVKK aydınlatma
// metni "bilgilendirildi".
import { describe, expect, it } from "vitest";
import { onayDurumlari } from "../musteriler/veri.ts";

const satir = (verildi: boolean, oncedenVerilmis = false, bilgilendirme = false) => ({
  verildi,
  oncedenVerilmis,
  bilgilendirme,
});

describe("onay geçmişinin durumu", () => {
  it("verildi, geri alındı, verilmedi, bilgilendirildi", () => {
    expect(
      onayDurumlari([
        satir(true),
        satir(true, false, true),
        satir(false),
        satir(false, true),
        satir(true, true),
      ]),
    ).toEqual(["verildi", "bilgilendirildi", "verilmedi", "geri-alindi", "verildi"]);
  });
});
