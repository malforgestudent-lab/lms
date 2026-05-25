const apiKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhma2pzeXp1d3NlYWVkcnRocGxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0NDM5MTYsImV4cCI6MjA5MTAxOTkxNn0.HmahDobTUg7ow3otAnaACGx487wzYp4LKImeVUuPW3Y";
const baseUrl = "https://xfkjsyzuwseaedrthplh.supabase.co/rest/v1";

async function run() {
  try {
    const res = await fetch(`${baseUrl}/categories?select=*`, {
      headers: {
        "apikey": apiKey,
        "Authorization": `Bearer ${apiKey}`
      }
    });
    console.log("Categories Status:", res.status);
    const categories = await res.json();
    console.log("Categories:", categories);

    const res2 = await fetch(`${baseUrl}/modules?select=*`, {
      headers: {
        "apikey": apiKey,
        "Authorization": `Bearer ${apiKey}`
      }
    });
    console.log("Modules Status:", res2.status);
    const modules = await res2.json();
    console.log("Modules:", modules);
  } catch (err) {
    console.error(err);
  }
}

run();
