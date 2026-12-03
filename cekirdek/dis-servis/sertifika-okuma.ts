// Karşı tarafın sertifikasını okuyan şifreli isteklerin bağlantı ayarı (kart 0412): sahip panelinin yoklaması (bekçinin
// sertifika kontrolü) ve sunucu denetiminin ön kapı ölçümleri. TLS oturumu saklanmaz: oturum yeni bağlantıda devam
// edince Node karşı tarafın sertifikasını boş döner (`getPeerCertificate()` boş nesne), sertifika ölçülemezdi. Açık
// kalan bağlantı yine kullanılır; onun sertifikası okunabilir.
import { Agent } from "node:https";

export const sertifikaOkuyanAjan = (): Agent => new Agent({ maxCachedSessions: 0 });
