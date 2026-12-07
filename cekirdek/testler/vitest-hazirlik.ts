// Her birim testinden önce çalışır (vitest.config.ts, setupFiles). Hata katmanının tekrar penceresi (kart 0050)
// sürecin ortak alanındadır: önceki testin kaydettiği hata sonraki testte tekrar sayılmasın, testler birbirine
// bağlı olmasın.
import { beforeEach } from "vitest";
import { tekrarlariUnut } from "../izleme/hata-katmani.ts";

beforeEach(() => {
  tekrarlariUnut();
});
