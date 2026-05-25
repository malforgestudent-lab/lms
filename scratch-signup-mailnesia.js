const apiKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhma2pzeXp1d3NlYWVkcnRocGxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0NDM5MTYsImV4cCI6MjA5MTAxOTkxNn0.HmahDobTUg7ow3otAnaACGx487wzYp4LKImeVUuPW3Y";
const url = "https://xfkjsyzuwseaedrthplh.supabase.co/auth/v1/signup";

async function run() {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "apikey": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email: "malforgeadmin@mailnesia.com",
        password: "M@lf0rg3_Ac@d3my_2026!",
        options: {
          data: { full_name: "Malforge Admin" }
        }
      })
    });
    console.log("Status:", res.status);
    const json = await res.json();
    console.log("Response:", JSON.stringify(json, null, 2));
  } catch (err) {
    console.error(err);
  }
}

run();
