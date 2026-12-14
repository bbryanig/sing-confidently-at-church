ALTER TABLE public.authorized_access DROP CONSTRAINT authorized_access_pkey;
ALTER TABLE public.authorized_access ADD CONSTRAINT authorized_access_pkey PRIMARY KEY (email, product_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.authorized_access TO service_role;
ALTER TABLE public.authorized_access ENABLE ROW LEVEL SECURITY;