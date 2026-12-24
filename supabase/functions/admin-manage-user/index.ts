// Supabase Edge Function: admin-manage-user
// Securely creates/updates/deactivates DO Admin and Agent accounts using
// server-side SUPABASE_SERVICE_ROLE_KEY (NEVER exposed to the frontend).
//
// Deploy with: supabase functions deploy admin-manage-user

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Verify caller JWT
    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user: caller },
      error: authErr,
    } = await userClient.auth.getUser();

    if (authErr || !caller) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', caller.id)
      .single();

    if (!callerProfile || !callerProfile.is_active) {
      return new Response(JSON.stringify({ error: 'Inactive or missing profile' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { action } = body;

    if (action === 'create_user') {
      const { role, full_name, email, mobile, password, branch_area, territory, do_id } = body;

      if (!['do_admin', 'agent'].includes(role)) {
        return new Response(JSON.stringify({ error: 'Invalid role requested.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (role === 'do_admin' && callerProfile.role !== 'master_admin') {
        return new Response(JSON.stringify({ error: 'Only Master Admin can create Development Officers.' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      let resolvedDoId: string | null = do_id || null;
      if (callerProfile.role === 'do_admin') {
        if (role !== 'agent') {
          return new Response(JSON.stringify({ error: 'DO Admin can only create Agents.' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const { data: myDo } = await adminClient
          .from('development_officers')
          .select('id')
          .eq('profile_id', caller.id)
          .single();
        if (!myDo) {
          return new Response(JSON.stringify({ error: 'DO record not found.' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        resolvedDoId = myDo.id;
      } else if (callerProfile.role !== 'master_admin') {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name, role },
      });

      if (createErr || !created.user) {
        return new Response(JSON.stringify({ error: createErr?.message || 'Failed to create auth user.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { error: profErr } = await adminClient.from('profiles').insert({
        id: created.user.id,
        full_name,
        email,
        mobile: mobile || '',
        role,
        is_active: true,
      });

      if (profErr) {
        await adminClient.auth.admin.deleteUser(created.user.id);
        return new Response(JSON.stringify({ error: profErr.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (role === 'do_admin') {
        const doCode = `DO-${Math.floor(1000 + Math.random() * 9000)}`;
        await adminClient.from('development_officers').insert({
          profile_id: created.user.id,
          do_code: doCode,
          branch_area: branch_area || '',
          is_active: true,
        });
      } else {
        const agentCode = `AGT-${Math.floor(1000 + Math.random() * 9000)}`;
        await adminClient.from('agents').insert({
          profile_id: created.user.id,
          do_id: resolvedDoId,
          agent_code: agentCode,
          territory: territory || '',
          is_active: true,
        });
      }

      return new Response(JSON.stringify({ success: true, user_id: created.user.id }), {
        status: 201,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'set_active') {
      const { target_profile_id, is_active } = body;
      if (callerProfile.role === 'agent') {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Immediately revoke sessions on deactivation
      if (!is_active) {
        await adminClient.auth.admin.updateUserById(target_profile_id, { ban_duration: '876000h' });
      } else {
        await adminClient.auth.admin.updateUserById(target_profile_id, { ban_duration: 'none' });
      }

      await adminClient.from('profiles').update({ is_active }).eq('id', target_profile_id);
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unsupported action.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
