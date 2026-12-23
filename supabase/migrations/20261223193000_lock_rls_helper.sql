-- Supabase's "enable RLS automatically" option adds this helper for its own event trigger.
-- Nobody needs to call it through the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
