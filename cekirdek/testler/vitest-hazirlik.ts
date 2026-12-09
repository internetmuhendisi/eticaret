// Her birim testinden önce çalışır (vitest.config.ts, setupFiles). Hata katmanının tekrar penceresi (kart 0050)
// sürecin ortak alanındadır: önceki testin kaydettiği hata sonraki testte tekrar sayılmasın, testler birbirine
// bağlı olmasın.
import { beforeEach } from "vitest";
import { tekrarlariUnut } from "../izleme/hata-katmani.ts";
import { sozlukler } from "../metinler/metin.ts";
import { testPanelSozlukleriniKoy } from "../metinler/panel-metni.tsx";
import { yonlendirmeOnbelleginiBosalt } from "../moduller/gorunurluk/yonlendirme-onbellegi.ts";

// Ekran bileşenlerinin testleri düzensiz çizer: panelin okuyucusu bütün metin dosyasını okur (kart 0413).
testPanelSozlukleriniKoy(sozlukler);

beforeEach(() => {
  tekrarlariUnut();
  // Ara katmanın yönlendirme tablosu da sürecin ortak alanındadır (kart 0472): her test kendi sitesini okur.
  yonlendirmeOnbelleginiBosalt();
});
