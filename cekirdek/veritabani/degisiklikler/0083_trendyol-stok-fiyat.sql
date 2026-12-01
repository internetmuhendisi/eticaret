-- Geri dönüş: geri alınabilir. Yeni tablolar ve bağlantı durumunun yeni sütunları (kart 0388): eski kod okumaz ve yazmaz; geri dönerken kalabilir.
CREATE TABLE "trendyol_stok_fiyat_degisiklikleri" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"birim_kimligi" uuid NOT NULL,
	"tur" text NOT NULL,
	"zaman" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trendyol_stok_fiyat_degisiklikleri_tur" CHECK ("trendyol_stok_fiyat_degisiklikleri"."tur" in ('stok', 'fiyat'))
);
--> statement-breakpoint
CREATE TABLE "trendyol_stok_fiyatlari" (
	"barkod" text PRIMARY KEY NOT NULL,
	"urun_kimligi" uuid NOT NULL,
	"birim_kimligi" uuid NOT NULL,
	"miktar" integer NOT NULL,
	"liste_fiyati" integer,
	"satis_fiyati" integer,
	"gonderilme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"toplu_istek" text,
	"toplu_istek_zamani" timestamp with time zone,
	"nedenler" text[] DEFAULT '{}'::text[] NOT NULL,
	"kontrol_zamani" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "trendyol_stok_istekleri" (
	"ozet" text PRIMARY KEY NOT NULL,
	"zaman" timestamp with time zone DEFAULT now() NOT NULL,
	"is_kimligi" text,
	"kabul" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trendyol_baglanti_durumu" ADD COLUMN "son_stok_zamani" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "trendyol_baglanti_durumu" ADD COLUMN "son_fiyat_zamani" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "trendyol_baglanti_durumu" ADD COLUMN "son_stok_taramasi_zamani" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "trendyol_baglanti_durumu" ADD COLUMN "son_stok_taramasi_uyusmazlik" integer;--> statement-breakpoint
CREATE INDEX "trendyol_stok_fiyatlari_urun" ON "trendyol_stok_fiyatlari" USING btree ("urun_kimligi");--> statement-breakpoint
CREATE INDEX "trendyol_stok_fiyatlari_toplu_istek" ON "trendyol_stok_fiyatlari" USING btree ("toplu_istek") WHERE "trendyol_stok_fiyatlari"."toplu_istek" is not null;