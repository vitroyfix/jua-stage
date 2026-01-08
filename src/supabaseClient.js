import { createClient } from '@supabase/supabase-js';

// Access variables from .env
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
// FIXED: Changed to match the standard name used in your .env file
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY; 

export const supabase = createClient(supabaseUrl, supabaseKey);