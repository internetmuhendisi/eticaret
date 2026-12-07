-- Geri dönüş: geri alınabilir. Sahip panelinin e-postaları, teslim olayları ve satırından önce gelen olaylar (kart 0430); yeni tablolar, eski kod onları okumaz. Uyarı bildiriminin denetimi yalnız genişler (gonderilmez): eski kodun yazdığı her değer geçer, eski kod gonderilmez satırını göndermek için seçmez.
CREATE TABLE "sahip_eposta_bekleyen_olaylari" (
	"olay_kimligi" text PRIMARY KEY NOT NULL,
	"hizmet_kimligi" text NOT NULL,
	"durum" text NOT NULL,
	"an" timestamp with time zone NOT NULL,
	"gelis" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sahip_eposta_bekleyen_olaylari_durum" CHECK ("sahip_eposta_bekleyen_olaylari"."durum" in ('gecikti', 'teslim-edildi', 'basarisiz', 'engellendi', 'geri-dondu', 'sikayet'))
);
--> statement-breakpoint
CREATE TABLE "sahip_eposta_olaylari" (
	"olay_kimligi" text PRIMARY KEY NOT NULL,
	"eposta" uuid NOT NULL,
	"durum" text NOT NULL,
	"an" timestamp with time zone NOT NULL,
	CONSTRAINT "sahip_eposta_olaylari_durum" CHECK ("sahip_eposta_olaylari"."durum" in ('gecikti', 'teslim-edildi', 'basarisiz', 'engellendi', 'geri-dondu', 'sikayet'))
);
--> statement-breakpoint
CREATE TABLE "sahip_epostalari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tur" text NOT NULL,
	"kaynak" uuid NOT NULL,
	"alici" text NOT NULL,
	"hizmet_kimligi" text,
	"gonderim" timestamp with time zone DEFAULT now() NOT NULL,
	"durum" text,
	"durum_ani" timestamp with time zone,
	CONSTRAINT "sahip_epostalari_tur" CHECK ("sahip_epostalari"."tur" in ('uyari-acilis', 'uyari-kapanis', 'denetim')),
	CONSTRAINT "sahip_epostalari_durum" CHECK (("sahip_epostalari"."durum" is null) = ("sahip_epostalari"."durum_ani" is null) and ("sahip_epostalari"."durum" is null or "sahip_epostalari"."durum" in ('gecikti', 'teslim-edildi', 'basarisiz', 'engellendi', 'geri-dondu', 'sikayet')))
);
--> statement-breakpoint
ALTER TABLE "bekci_uyarilari" DROP CONSTRAINT "bekci_uyarilari_bildirim";--> statement-breakpoint
ALTER TABLE "sahip_eposta_olaylari" ADD CONSTRAINT "sahip_eposta_olaylari_eposta_sahip_epostalari_kimlik_fk" FOREIGN KEY ("eposta") REFERENCES "public"."sahip_epostalari"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sahip_eposta_bekleyen_olaylari_hizmet_kimligi" ON "sahip_eposta_bekleyen_olaylari" USING btree ("hizmet_kimligi");--> statement-breakpoint
CREATE INDEX "sahip_eposta_bekleyen_olaylari_gelis" ON "sahip_eposta_bekleyen_olaylari" USING btree ("gelis");--> statement-breakpoint
CREATE INDEX "sahip_eposta_olaylari_eposta" ON "sahip_eposta_olaylari" USING btree ("eposta");--> statement-breakpoint
CREATE UNIQUE INDEX "sahip_epostalari_hizmet_kimligi" ON "sahip_epostalari" USING btree ("hizmet_kimligi");--> statement-breakpoint
CREATE INDEX "sahip_epostalari_kaynak" ON "sahip_epostalari" USING btree ("kaynak");--> statement-breakpoint
CREATE INDEX "sahip_epostalari_gonderim" ON "sahip_epostalari" USING btree ("gonderim" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "bekci_uyarilari" ADD CONSTRAINT "bekci_uyarilari_bildirim" CHECK ("bekci_uyarilari"."acilis_bildirimi" in ('bekliyor', 'gonderildi', 'gidemedi', 'gonderilmez') and ("bekci_uyarilari"."kapanis_bildirimi" is null or "bekci_uyarilari"."kapanis_bildirimi" in ('bekliyor', 'gonderildi', 'gidemedi', 'gonderilmez')));