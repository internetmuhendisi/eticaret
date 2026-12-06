-- Geri dönüş: geri alınabilir. Haftalık denetimin raporları (kart 0425); yeni tablo, eski kod onu okumaz.
CREATE TABLE "denetim_raporlari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ozet" text NOT NULL,
	"hafta" text NOT NULL,
	"sonuc" text NOT NULL,
	"rapor_ani" timestamp with time zone NOT NULL,
	"gelis" timestamp with time zone DEFAULT now() NOT NULL,
	"rapor" jsonb NOT NULL,
	"sayilar" jsonb NOT NULL,
	"eposta" text DEFAULT 'bekliyor' NOT NULL,
	"eposta_hatasi" text,
	"eposta_denemesi" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "denetim_raporlari_sonuc" CHECK ("denetim_raporlari"."sonuc" in ('tamam', 'yarida-kaldi', 'calisamadi')),
	CONSTRAINT "denetim_raporlari_eposta" CHECK ("denetim_raporlari"."eposta" in ('bekliyor', 'gonderildi', 'gidemedi')),
	CONSTRAINT "denetim_raporlari_ozet" CHECK ("denetim_raporlari"."ozet" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "denetim_raporlari_ozet_tekil" ON "denetim_raporlari" USING btree ("ozet");--> statement-breakpoint
CREATE INDEX "denetim_raporlari_rapor_ani" ON "denetim_raporlari" USING btree ("rapor_ani" DESC NULLS LAST);