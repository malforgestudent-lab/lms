-- Activity logs (all actors)
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  user_name text,
  user_role text,
  action text NOT NULL,
  target_type text,
  target_id uuid,
  target_label text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can insert their own activity"
ON public.activity_logs FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "Users can view their own activity"
ON public.activity_logs FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can view all activity"
ON public.activity_logs FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_activity_logs_created_at ON public.activity_logs (created_at DESC);
CREATE INDEX idx_activity_logs_user_id ON public.activity_logs (user_id);

-- Module attachments
CREATE TABLE public.module_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_url text NOT NULL,
  file_size bigint,
  mime_type text,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.module_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view attachments"
ON public.module_attachments FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Admins manage attachments"
ON public.module_attachments FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_module_attachments_module_id ON public.module_attachments (module_id);

-- Storage bucket for attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('module-attachments', 'module-attachments', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read module attachments"
ON storage.objects FOR SELECT
USING (bucket_id = 'module-attachments');

CREATE POLICY "Admins upload module attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'module-attachments' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins update module attachments"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'module-attachments' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete module attachments"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'module-attachments' AND has_role(auth.uid(), 'admin'::app_role));
