-- Geri dönüş: geri alınabilir. Varsayılan yalnız içe aktarma işleminin ayarını okur; ayar yokken alan eskisi gibi boştur.
-- Kart 0347: örnek işaretinin varsayılanı (planlar/demo-ice-aktarma.md, karar 3).
ALTER TABLE "etiketler" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "blog_kategorileri" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "blog_yazilari" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "sabit_sayfalar" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "kuponlar" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "kategoriler" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "markalar" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "menuler" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "ozellikler" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;--> statement-breakpoint
ALTER TABLE "urunler" ALTER COLUMN "ice_aktarma_kimligi" SET DEFAULT nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid;