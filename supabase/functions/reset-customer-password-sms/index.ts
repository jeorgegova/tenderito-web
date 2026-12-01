import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { documentNumber, newPassword, firebaseIdToken } = await req.json();

    if (!documentNumber || !newPassword || !firebaseIdToken) {
      return jsonResponse({ success: false, error: 'Faltan parámetros obligatorios.' }, 400);
    }

    if (String(newPassword).length < 6) {
      return jsonResponse({ success: false, error: 'La contraseña debe tener al menos 6 caracteres.' }, 400);
    }

    const firebaseApiKey = Deno.env.get('FIREBASE_WEB_API_KEY') || '';
    if (!firebaseApiKey) {
      return jsonResponse({ success: false, error: 'FIREBASE_WEB_API_KEY no configurada en Supabase Secrets.' }, 500);
    }

    // 1. Verificar el ID Token directamente con Google Identity Toolkit
    const fbRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: firebaseIdToken }),
      },
    );

    const fbData = await fbRes.json();
    const fbUser = fbData?.users?.[0];
    if (!fbRes.ok || !fbUser?.phoneNumber) {
      return jsonResponse(
        { success: false, error: 'El código SMS no es válido o expiró. Intenta de nuevo.' },
        401,
      );
    }

    const verifiedPhoneDigits = String(fbUser.phoneNumber).replace(/\D/g, '');
    const cleanDoc = String(documentNumber).trim().toUpperCase().replace(/[^0-9A-Z]/g, '');

    // 2. Conectar con Supabase Admin
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: customer, error: custErr } = await supabaseAdmin
      .from('customers')
      .select('id, user_id, phone, document_number')
      .ilike('document_number', cleanDoc)
      .maybeSingle();

    if (custErr || !customer || !customer.user_id) {
      return jsonResponse({ success: false, error: 'Cliente no encontrado o cuenta no activada.' }, 404);
    }

    const custPhoneDigits = String(customer.phone || '').replace(/\D/g, '');
    if (
      !custPhoneDigits ||
      (custPhoneDigits !== verifiedPhoneDigits &&
        custPhoneDigits.slice(-10) !== verifiedPhoneDigits.slice(-10))
    ) {
      return jsonResponse(
        { success: false, error: 'El número verificado por SMS no coincide con el registrado en la tienda.' },
        403,
      );
    }

    // 3. Actualizar la contraseña en Supabase Auth
    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(customer.user_id, {
      password: String(newPassword),
    });

    if (updateErr) {
      return jsonResponse({ success: false, error: updateErr.message }, 500);
    }

    return jsonResponse({ success: true, message: '¡Contraseña actualizada con éxito!' });
  } catch (err) {
    return jsonResponse(
      { success: false, error: err instanceof Error ? err.message : 'Error interno del servidor.' },
      500,
    );
  }
});
