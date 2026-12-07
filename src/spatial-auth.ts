import {createClient} from '@supabase/supabase-js';
const url = import.meta.env.VITE_SPATIAL_SUPABASE_URL;
const key = import.meta.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key, {auth: {storageKey: 'eme-spatial:auth:v1', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce'}}) : null;
