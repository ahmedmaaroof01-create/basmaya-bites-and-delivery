-- Keep public menu views subject to the underlying table RLS policies.
ALTER VIEW public.categories SET (security_invoker = true);
ALTER VIEW public.products SET (security_invoker = true);
