
-- 1. Create category_access table
CREATE TABLE public.category_access (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  granted_by UUID,
  granted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(user_id, category_id)
);

ALTER TABLE public.category_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own category access"
ON public.category_access FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage category access"
ON public.category_access FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- 2. Migrate access_requests: add category_id, make module_id nullable
ALTER TABLE public.access_requests 
  ADD COLUMN category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE;

ALTER TABLE public.access_requests
  ALTER COLUMN module_id DROP NOT NULL;

-- 3. Add threading to module_comments
ALTER TABLE public.module_comments
  ADD COLUMN parent_id UUID REFERENCES public.module_comments(id) ON DELETE CASCADE,
  ADD COLUMN is_admin_reply BOOLEAN NOT NULL DEFAULT false;

-- 4. Enable realtime for comments
ALTER PUBLICATION supabase_realtime ADD TABLE public.module_comments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.category_access;
