-- Allow admins to delete profiles (rejecting users)
CREATE POLICY "Admins can delete profiles"
ON public.profiles
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Allow admins to delete user_roles (already covered by ALL policy, but ensure)
-- The existing "Admins can manage roles" with command ALL already handles this.