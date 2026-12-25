// Supabase Edge Function: admin-manage-user
// Securely creates/deactivates/reactivates DO Admin and Agent accounts using
// server-side SUPABASE_SERVICE_ROLE_KEY (NEVER exposed to the frontend).
//
// Deploy with: supabase functions deploy admin-manage-user

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(payload: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidMobile(mobile: string): boolean {
  const digits = mobile.replace(/\D/g, '');
  let core = digits;
  if (digits.length === 12 && digits.startsWith('91')) core = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) core = digits.slice(1);
  return /^[6-9]\d{9}$/.test(core);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Server environment is misconfigured.' }, 500);
    }

    // Extract & verify caller JWT via adminClient.auth.getUser (compatible with publishable & anon keys)
    const authHeader = req.headers.get('Authorization') ?? '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) {
      return jsonResponse({ error: 'Unauthorized: Missing bearer token.' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user: caller },
      error: authErr,
    } = await adminClient.auth.getUser(jwt);

    if (authErr || !caller) {
      return jsonResponse({ error: 'Unauthorized: Invalid or expired session.' }, 401);
    }

    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', caller.id)
      .single();

    if (!callerProfile || !callerProfile.is_active) {
      return jsonResponse({ error: 'Forbidden: Account is inactive or missing profile.' }, 403);
    }

    const body = await req.json();
    const { action } = body;

    // -------------------------------------------------------------------------
    // ACTION: create_user
    // -------------------------------------------------------------------------
    if (action === 'create_user') {
      const role = String(body.role ?? '');
      const fullName = String(body.full_name ?? '').trim();
      const email = String(body.email ?? '').trim().toLowerCase();
      const mobile = String(body.mobile ?? '').trim();
      const password = String(body.password ?? '');
      const branchArea = String(body.branch_area ?? '').trim();
      const territory = String(body.territory ?? '').trim();
      const requestedDoId: string | null = body.do_id ? String(body.do_id) : null;

      if (!['do_admin', 'agent'].includes(role)) {
        return jsonResponse({ error: 'Invalid role requested.' }, 400);
      }
      if (fullName.length < 2) {
        return jsonResponse({ error: 'Full name must be at least 2 characters.' }, 400);
      }
      if (!isValidEmail(email)) {
        return jsonResponse({ error: 'Please provide a valid email address.' }, 400);
      }
      if (mobile && !isValidMobile(mobile)) {
        return jsonResponse({ error: 'Please provide a valid 10-digit Indian mobile number.' }, 400);
      }
      if (password.length < 8) {
        return jsonResponse({ error: 'Temporary password must be at least 8 characters.' }, 400);
      }

      if (role === 'do_admin' && callerProfile.role !== 'master_admin') {
        return jsonResponse({ error: 'Forbidden: Only Master Admin can create Development Officers.' }, 403);
      }

      let resolvedDoId: string | null = requestedDoId;
      if (callerProfile.role === 'do_admin') {
        if (role !== 'agent') {
          return jsonResponse({ error: 'Forbidden: DO Admin can only create Agents.' }, 403);
        }
        const { data: myDo } = await adminClient
          .from('development_officers')
          .select('id, is_active')
          .eq('profile_id', caller.id)
          .single();
        if (!myDo || !myDo.is_active) {
          return jsonResponse({ error: 'Forbidden: Active DO record not found.' }, 403);
        }
        resolvedDoId = myDo.id;
      } else if (callerProfile.role !== 'master_admin') {
        return jsonResponse({ error: 'Forbidden: Agents cannot create accounts.' }, 403);
      }

      // Validate target DO if assigned
      if (role === 'agent' && resolvedDoId) {
        const { data: targetDo } = await adminClient
          .from('development_officers')
          .select('id, is_active')
          .eq('id', resolvedDoId)
          .maybeSingle();
        if (!targetDo || !targetDo.is_active) {
          return jsonResponse({ error: 'Selected Development Officer is inactive or invalid.' }, 400);
        }
      }

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, role },
      });

      if (createErr || !created.user) {
        return jsonResponse({ error: createErr?.message || 'Failed to create auth user.' }, 400);
      }

      const { error: profErr } = await adminClient.from('profiles').insert({
        id: created.user.id,
        full_name: fullName,
        email,
        mobile,
        role,
        is_active: true,
      });

      if (profErr) {
        await adminClient.auth.admin.deleteUser(created.user.id);
        return jsonResponse({ error: profErr.message }, 400);
      }

      // Insert role record with retry on unique code collision
      let roleErr: string | null = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const randCode = Math.floor(10000 + Math.random() * 90000);
        if (role === 'do_admin') {
          const { error } = await adminClient.from('development_officers').insert({
            profile_id: created.user.id,
            do_code: `DO-${randCode}`,
            branch_area: branchArea,
            is_active: true,
          });
          if (!error) {
            roleErr = null;
            break;
          }
          if (error.code !== '23505') {
            roleErr = error.message;
            break;
          }
          roleErr = error.message;
        } else {
          const { error } = await adminClient.from('agents').insert({
            profile_id: created.user.id,
            do_id: resolvedDoId,
            agent_code: `AGT-${randCode}`,
            territory,
            is_active: true,
          });
          if (!error) {
            roleErr = null;
            break;
          }
          if (error.code !== '23505') {
            roleErr = error.message;
            break;
          }
          roleErr = error.message;
        }
      }

      if (roleErr) {
        await adminClient.from('profiles').delete().eq('id', created.user.id);
        await adminClient.auth.admin.deleteUser(created.user.id);
        return jsonResponse({ error: `Failed to create ${role} record: ${roleErr}` }, 400);
      }

      return jsonResponse({ success: true, user_id: created.user.id }, 201);
    }

    // -------------------------------------------------------------------------
    // ACTION: set_active (Strictly scoped for DO Admin!)
    // -------------------------------------------------------------------------
    if (action === 'set_active') {
      const targetProfileId = String(body.target_profile_id ?? '');
      const isActive = Boolean(body.is_active);

      if (!targetProfileId) {
        return jsonResponse({ error: 'target_profile_id is required.' }, 400);
      }
      if (callerProfile.role === 'agent') {
        return jsonResponse({ error: 'Forbidden.' }, 403);
      }
      if (targetProfileId === caller.id && !isActive) {
        return jsonResponse({ error: 'You cannot deactivate your own account.' }, 400);
      }

      const { data: targetProfile } = await adminClient
        .from('profiles')
        .select('id, role')
        .eq('id', targetProfileId)
        .maybeSingle();

      if (!targetProfile) {
        return jsonResponse({ error: 'Target user not found.' }, 404);
      }
      if (targetProfile.role === 'master_admin') {
        return jsonResponse({ error: 'Forbidden: Master Admin account cannot be modified here.' }, 403);
      }

      if (callerProfile.role === 'do_admin') {
        if (targetProfile.role !== 'agent') {
          return jsonResponse({ error: 'Forbidden: DO Admin can only manage agents.' }, 403);
        }
        const { data: myDo } = await adminClient
          .from('development_officers')
          .select('id')
          .eq('profile_id', caller.id)
          .single();
        const { data: targetAgent } = await adminClient
          .from('agents')
          .select('id, do_id')
          .eq('profile_id', targetProfileId)
          .maybeSingle();
        if (!myDo || !targetAgent || targetAgent.do_id !== myDo.id) {
          return jsonResponse({ error: 'Forbidden: Cannot manage an agent outside your team.' }, 403);
        }
      }

      // If deactivating a DO, enforce zero active assigned agents
      if (targetProfile.role === 'do_admin' && !isActive) {
        const { data: targetDo } = await adminClient
          .from('development_officers')
          .select('id')
          .eq('profile_id', targetProfileId)
          .maybeSingle();
        if (targetDo) {
          const { count } = await adminClient
            .from('agents')
            .select('id', { count: 'exact', head: true })
            .eq('do_id', targetDo.id)
            .eq('is_active', true);
          if ((count ?? 0) > 0) {
            return jsonResponse(
              { error: `Cannot deactivate DO while ${count} active agent(s) remain assigned. Reassign all agents first.` },
              400
            );
          }
          const { error: doErr } = await adminClient
            .from('development_officers')
            .update({ is_active: false })
            .eq('id', targetDo.id);
          if (doErr) return jsonResponse({ error: doErr.message }, 400);
        }
      } else if (targetProfile.role === 'do_admin' && isActive) {
        await adminClient
          .from('development_officers')
          .update({ is_active: true })
          .eq('profile_id', targetProfileId);
      } else if (targetProfile.role === 'agent') {
        await adminClient
          .from('agents')
          .update({ is_active: isActive })
          .eq('profile_id', targetProfileId);
      }

      // Update profile status and revoke/restore auth session
      await adminClient.from('profiles').update({ is_active: isActive }).eq('id', targetProfileId);
      await adminClient.auth.admin.updateUserById(targetProfileId, {
        ban_duration: isActive ? 'none' : '876000h',
      });

      return jsonResponse({ success: true }, 200);
    }

    return jsonResponse({ error: 'Unsupported action.' }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Internal server error' }, 500);
  }
});
