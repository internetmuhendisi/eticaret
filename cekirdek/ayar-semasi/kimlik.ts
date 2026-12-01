// Sitenin kimlik dosyasının (siteler/<kod-adi>/kimlik.json) şeması (kararlar 0010, 0011).
// Sitenin çekirdek sürümü yalnız burada yazar.
import { z } from "zod";
import { siteTurleri, teslimAdimiDurumlari } from "../kayitlar/site.ts";

const teslimAdimi = z.enum(teslimAdimiDurumlari);

export const kimlikSemasi = z
  .strictObject({
    // Klasörün adıyla aynıdır: küçük harf, rakam ve tire. Veritabanı adı bundan türer
    // (site_<kod adı>, karar 0022); PostgreSQL adları 63 harfte kestiği için en çok 40 harftir.
    kodAdi: z
      .string()
      .max(40)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Küçük harf, rakam ve tireden oluşmalı."),
    gorunenAd: z.string().trim().min(1),
    tur: z.enum(siteTurleri),
    // Adresler alan adı bağlanınca yazılır.
    adresler: z.strictObject({
      canli: z.url().optional(),
      deneme: z.url().optional(),
    }),
    // büyük.orta.küçük (karar 0011).
    cekirdekSurumu: z
      .string()
      .regex(/^\d+\.\d+\.\d+$/, "büyük.orta.küçük biçiminde olmalı, örneğin 1.0.0."),
    teslimDurumu: z.strictObject({
      magazaSahibiHesabi: teslimAdimi,
      yurtDisiAktarimBelgeleri: teslimAdimi,
      // Yasal metinlerin mağaza sahibinin hukukçusuna kontrol ettirilmesi (kart 0374, karar 0224): altyapı sahibinin
      // beyanı, açılış kontrolü "tamam" ister. Yazılmamışsa bekliyor.
      hukukcuOnayi: teslimAdimi.default("bekliyor"),
    }),
    // Satıcısız mağaza (karar 0227): gerçek mağaza gibi kurulup satışa açılan ama gerçek bir satıcısı olmayan site.
    // Açılış kontrolü bu sitede beyan maddesini uygulamaz, arama motorlarına kapalılığını ölçer. Yalnız gerçek
    // mağazada yazılır; yazılmamışsa değildir.
    saticisiz: z.boolean().default(false),
  })
  .refine((kimlik) => !kimlik.saticisiz || kimlik.tur === "gercek", {
    message: "Satıcısız mağaza işareti yalnız gerçek mağazada yazılır.",
    path: ["saticisiz"],
  });

export type Kimlik = z.output<typeof kimlikSemasi>;
