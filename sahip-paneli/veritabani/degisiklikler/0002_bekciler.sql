-- Geri dönüş: geri alınabilir. Bekçilerin raporları ve uyarıları (kart 0400); tablolar silinince bekçiler yeniden doldurur, açık uyarıların geçmişi kaybolur.
CREATE TABLE "bekci_raporlari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kontrol" text NOT NULL,
	"yer" text NOT NULL,
	"sonuc" text NOT NULL,
	"neden" text,
	"an" timestamp with time zone DEFAULT now() NOT NULL,
	"sure_ms" integer NOT NULL,
	CONSTRAINT "bekci_raporlari_sonuc" CHECK ("bekci_raporlari"."sonuc" in ('tamam', 'sorun', 'olculemedi'))
);
--> statement-breakpoint
CREATE TABLE "bekci_uyarilari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kontrol" text NOT NULL,
	"yer" text NOT NULL,
	"ilk_neden" text NOT NULL,
	"son_neden" text NOT NULL,
	"acilma" timestamp with time zone DEFAULT now() NOT NULL,
	"kapanma" timestamp with time zone,
	"kapanma_nedeni" text,
	"acilis_bildirimi" text DEFAULT 'bekliyor' NOT NULL,
	"kapanis_bildirimi" text,
	"bildirim_hatasi" text,
	"bildirim_denemesi" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "bekci_uyarilari_bildirim" CHECK ("bekci_uyarilari"."acilis_bildirimi" in ('bekliyor', 'gonderildi', 'gidemedi') and ("bekci_uyarilari"."kapanis_bildirimi" is null or "bekci_uyarilari"."kapanis_bildirimi" in ('bekliyor', 'gonderildi', 'gidemedi'))),
	CONSTRAINT "bekci_uyarilari_kapanis" CHECK (("bekci_uyarilari"."kapanma" is null) = ("bekci_uyarilari"."kapanis_bildirimi" is null) and ("bekci_uyarilari"."kapanma" is null) = ("bekci_uyarilari"."kapanma_nedeni" is null) and ("bekci_uyarilari"."kapanma_nedeni" is null or "bekci_uyarilari"."kapanma_nedeni" in ('duzeldi', 'site-yok')))
);
--> statement-breakpoint
CREATE INDEX "bekci_raporlari_kontrol_yer_an" ON "bekci_raporlari" USING btree ("kontrol","yer","an" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "bekci_raporlari_an" ON "bekci_raporlari" USING btree ("an");--> statement-breakpoint
CREATE UNIQUE INDEX "bekci_uyarilari_acik" ON "bekci_uyarilari" USING btree ("kontrol","yer") WHERE "bekci_uyarilari"."kapanma" is null;--> statement-breakpoint
CREATE INDEX "bekci_uyarilari_kapanma" ON "bekci_uyarilari" USING btree ("kapanma");