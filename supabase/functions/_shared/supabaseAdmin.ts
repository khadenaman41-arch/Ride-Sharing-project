import { createClient, SupabaseClient, User } from "https://esm.sh/@supabase/supabase-js@2.49.1";

export function getAdminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getAuthenticatedUser(req: Request): Promise<{ user: User; adminClient: SupabaseClient }> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new Error("UNAUTHORIZED: Missing bearer token");
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY");
  }

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await userClient.auth.getUser();
  if (error || !data?.user) {
    throw new Error("UNAUTHORIZED: Invalid or expired token");
  }

  return { user: data.user, adminClient: getAdminClient() };
}

export async function requireAdmin(
  adminClient: SupabaseClient,
  userId: string,
  allowedRoles: string[] = ["super_admin", "moderator", "verifier"],
): Promise<string> {
  const { data: profile } = await adminClient
    .from("profiles")
    .select("is_suspended")
    .eq("id", userId)
    .single();

  if (!profile || profile.is_suspended) {
    throw new Error("FORBIDDEN: Account is suspended or missing");
  }

  const { data: roleRow, error } = await adminClient
    .from("admin_roles")
    .select("role")
    .eq("user_id", userId)
    .single();

  if (error || !roleRow || !allowedRoles.includes(roleRow.role)) {
    throw new Error("FORBIDDEN: Admin privileges required");
  }

  return roleRow.role;
}
