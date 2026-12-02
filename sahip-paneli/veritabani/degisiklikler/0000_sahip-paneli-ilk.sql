-- Geri dönüş: geri alınabilir. Sahip panelinin ilk tablolarıdır, veritabanı silinerek geri alınır; altyapı sahibinin hesabı sunucudaki komutla yeniden açılır.
CREATE TABLE "veritabani_kimligi" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_kod_adi" text NOT NULL,
	"olusturulma_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "veritabani_kimligi_site_kod_adi_unique" UNIQUE("site_kod_adi")
);
--> statement-breakpoint
CREATE TABLE "yonetici_giris_adimlari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"yonetici_kimligi" uuid NOT NULL,
	"anahtar_ozeti" text NOT NULL,
	"bitis" timestamp with time zone NOT NULL,
	"bekleyen_gizli" text,
	"olusturulma_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "yonetici_iki_asama" (
	"yonetici_kimligi" uuid PRIMARY KEY NOT NULL,
	"sifreli_gizli" text NOT NULL,
	"son_kod_adimi" bigint NOT NULL,
	"onay_zamani" timestamp with time zone NOT NULL,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "yonetici_oturumlari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hesap_kimligi" uuid NOT NULL,
	"kisa_anahtar_ozeti" text NOT NULL,
	"kisa_anahtar_bitis" timestamp with time zone NOT NULL,
	"yenileme_anahtari_ozeti" text NOT NULL,
	"onceki_yenileme_ozeti" text,
	"yenileme_zamani" timestamp with time zone,
	"oturum_bitis" timestamp with time zone NOT NULL,
	"kapanma_zamani" timestamp with time zone,
	"iki_asama_zamani" timestamp with time zone,
	"olusturulma_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "yonetici_yedek_kodlari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"yonetici_kimligi" uuid NOT NULL,
	"kod_ozeti" text NOT NULL,
	"kullanilma_zamani" timestamp with time zone,
	"olusturulma_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "yoneticiler" (
	"ad" text,
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"eposta" text NOT NULL,
	"sifre_ozeti" text NOT NULL,
	"olusturulma_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"silinme_zamani" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "yonetici_giris_adimlari" ADD CONSTRAINT "yonetici_giris_adimlari_yonetici_kimligi_yoneticiler_kimlik_fk" FOREIGN KEY ("yonetici_kimligi") REFERENCES "public"."yoneticiler"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "yonetici_iki_asama" ADD CONSTRAINT "yonetici_iki_asama_yonetici_kimligi_yoneticiler_kimlik_fk" FOREIGN KEY ("yonetici_kimligi") REFERENCES "public"."yoneticiler"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "yonetici_oturumlari" ADD CONSTRAINT "yonetici_oturumlari_hesap_kimligi_yoneticiler_kimlik_fk" FOREIGN KEY ("hesap_kimligi") REFERENCES "public"."yoneticiler"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "yonetici_yedek_kodlari" ADD CONSTRAINT "yonetici_yedek_kodlari_yonetici_kimligi_yoneticiler_kimlik_fk" FOREIGN KEY ("yonetici_kimligi") REFERENCES "public"."yoneticiler"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "yonetici_giris_adimlari_benzersiz" ON "yonetici_giris_adimlari" USING btree ("anahtar_ozeti");--> statement-breakpoint
CREATE INDEX "yonetici_giris_adimlari_hesap" ON "yonetici_giris_adimlari" USING btree ("yonetici_kimligi");--> statement-breakpoint
CREATE UNIQUE INDEX "yonetici_oturumlari_kisa_anahtar_benzersiz" ON "yonetici_oturumlari" USING btree ("kisa_anahtar_ozeti");--> statement-breakpoint
CREATE UNIQUE INDEX "yonetici_oturumlari_yenileme_anahtari_benzersiz" ON "yonetici_oturumlari" USING btree ("yenileme_anahtari_ozeti");--> statement-breakpoint
CREATE INDEX "yonetici_oturumlari_onceki_yenileme" ON "yonetici_oturumlari" USING btree ("onceki_yenileme_ozeti");--> statement-breakpoint
CREATE INDEX "yonetici_oturumlari_hesap" ON "yonetici_oturumlari" USING btree ("hesap_kimligi");--> statement-breakpoint
CREATE UNIQUE INDEX "yonetici_yedek_kodlari_benzersiz" ON "yonetici_yedek_kodlari" USING btree ("yonetici_kimligi","kod_ozeti");--> statement-breakpoint
CREATE UNIQUE INDEX "yoneticiler_eposta_benzersiz" ON "yoneticiler" USING btree ("eposta") WHERE "yoneticiler"."silinme_zamani" is null;