-- Geri dönüş: geri alınabilir. Eski kod alanı okumaz; eski kodun davetle açtığı hesap varsayılanla "sunucu" yazılır, açılış kontrolü onu altyapı hesabı sayıp kırmızı verir (güvenli yönde, ileri yayında elle değil yeni değişiklikle düzeltilir).
-- Kart 0461 (karar 0261): yönetici hesabının nasıl açıldığı. Var olan hesaplar: davetle gelen "davet" (davetin bağlı hesabı ya da kabul kaydı), öteki "sunucu".
ALTER TABLE "yoneticiler" ADD COLUMN "acilis_yolu" text DEFAULT 'sunucu' NOT NULL;--> statement-breakpoint
ALTER TABLE "yoneticiler" ADD CONSTRAINT "yoneticiler_acilis_yolu" CHECK ("yoneticiler"."acilis_yolu" in ('davet', 'destek', 'sunucu'));--> statement-breakpoint
UPDATE "yoneticiler" SET "acilis_yolu" = 'davet' WHERE "kimlik" IN (SELECT "yonetici_kimligi" FROM "yonetici_davetleri" WHERE "yonetici_kimligi" IS NOT NULL UNION SELECT "kim_kimligi" FROM "degisiklik_kayitlari" WHERE "islem" = 'yonetici-daveti.kabul-edildi' AND "kim_kimligi" IS NOT NULL);
