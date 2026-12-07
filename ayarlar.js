// =====================================================================
// PaceQR · Bağlantı ayarları (tek yer)
//
// İki alan BOŞ ise ekranlar eskisi gibi DEMO modunda çalışır: veri yalnızca
// bu tarayıcıda tutulur (localStorage), internet bağlantısı gerekmez.
//
// Supabase hesabı açtıktan sonra Project Settings > API (ya da "API Keys")
// sayfasındaki iki bilgiyi aşağıya yapıştırın; iki ekran da canlı moda geçer.
// =====================================================================
window.AKILLIMASA_AYAR = {
  supabaseUrl: "https://tbepixkoykuhodztfelw.supabase.co",   // örnek: "https://abcdefghijkl.supabase.co"
  anahtar: "sb_publishable_dqQzpQlWjPvNdPtXrw28-w_s-GHE-Ze",       // "Publishable key" (sb_publishable_...) ya da eski adıyla "anon public" key
  isletme: "cinaralti", // QR bağlantısında ?isletme= yoksa kullanılacak işletme
  googlePlaceId: ""    // yalnızca demo modu için; canlıda Supabase > isletmeler.google_place_id kullanılır
};
