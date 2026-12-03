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
    // Mağazanın mağaza sahibine teslim edildiği gün (kart 0382, planlar/komutlar.md "Teslim" 8. adım): takvim günü,
    // YYYY-AA-GG. Yazılmışsa site teslim edilmiştir; yazılmamışsa edilmemiştir. Yalnız gerçek mağazada ve mağaza
    // sahibinin hesabı tamamken yazılır. Teslim edilmiş site komutla kaldırılmaz (site-kaldirma.mts), sahip paneli
    // teslim durumunu buradan okur (kart 0401).
    teslimTarihi: z.iso.date("Takvimde olan bir gün olmalı, YYYY-AA-GG biçiminde.").optional(),
    // Altyapı sahibinin onayladığı yönetici bildirimi alıcı listesinin özeti (kart 0383): açılış kontrolü
    // (pnpm acilis-kontrolu <site> --alicilari-onayla) yazar, bugünkü listenin özeti bununla aynı değilse madde
    // kırmızıdır. Adresler yazılmaz, yalnız özet (cekirdek/moduller/acilis/olcum.ts bildirimAlicilariOzeti).
    bildirimAlicilariOnayi: z
      .string()
      .regex(/^[0-9a-f]{64}$/, "SHA-256 özeti olmalı (64 onaltılık harf).")
      .optional(),
  })
  .refine((kimlik) => !kimlik.saticisiz || kimlik.tur === "gercek", {
    message: "Satıcısız mağaza işareti yalnız gerçek mağazada yazılır.",
    path: ["saticisiz"],
  })
  .refine((kimlik) => kimlik.teslimTarihi === undefined || kimlik.tur === "gercek", {
    message: "Teslim tarihi yalnız gerçek mağazada yazılır; demo site teslim edilmez.",
    path: ["teslimTarihi"],
  })
  .refine(
    (kimlik) =>
      kimlik.teslimTarihi === undefined || kimlik.teslimDurumu.magazaSahibiHesabi === "tamam",
    {
      message: "Teslim tarihi yalnız mağaza sahibinin hesabı tamamken yazılır.",
      path: ["teslimTarihi"],
    },
  );

export type Kimlik = z.output<typeof kimlikSemasi>;
