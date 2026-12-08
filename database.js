const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const supabaseKey = process.env.SUPABASE_KEY;

console.log('Supabase actif :', Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_KEY));

function isConfigured() {
  return Boolean(supabaseUrl && supabaseKey);
}

async function checkResponse(response) {
  if (response.ok) return;
  const body = await response.text();
  console.error("Supabase HTTP Error:", response.status, body);
  throw new Error(`Supabase request failed with status ${response.status}`);
}

export async function loadPlayer(pseudo, pin) {
  if (!isConfigured()) return null;

  const response = await fetch(
    `${supabaseUrl}/rest/v1/players_save?pseudo=eq.${encodeURIComponent(pseudo)}&select=*`,
    {
      method: "GET",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
    },
  );
  await checkResponse(response);

  const rows = await response.json();
  const record = Array.isArray(rows) ? rows[0] : null;
  if (!record) return null;
  if (record.pin !== pin) throw new Error("PIN incorrect pour ce pseudo.");

  const data = record.data && typeof record.data === "object" && !Array.isArray(record.data)
    ? record.data
    : {};
  return { ...data, pseudo: record.pseudo, pin: record.pin };
}

export async function savePlayer(pseudo, pin, playerData) {
  if (!isConfigured()) return false;

  const response = await fetch(`${supabaseUrl}/rest/v1/players_save`, {
    method: "POST",
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({ pseudo, pin, data: playerData }),
  });
  await checkResponse(response);
  return true;
}
