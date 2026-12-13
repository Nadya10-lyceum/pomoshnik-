
const SUPABASE_URL = "https://zzwrexkupspreszulxfs.supabase.co/rest/v1/";
const SUPABASE_KEY = "sb_publishable_rHs6Ubr0-unPxRmBUX2awA_9xdI7s4Z";

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
