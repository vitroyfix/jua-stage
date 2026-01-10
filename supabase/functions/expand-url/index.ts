// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Define the expected payload
interface ReqPayload {
  url: string;
}

// CORS headers are required so your React app (localhost or production) can access this function
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

console.info('Expand-URL Server Started');

Deno.serve(async (req: Request) => {
  // 1. Handle CORS Preflight Request (The browser checks if it's allowed to connect)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // 2. Parse the body to get the short URL
    const { url }: ReqPayload = await req.json();

    if (!url) {
      throw new Error("No URL provided");
    }

    console.log(`Expanding: ${url}`);

    // 3. Fetch the URL. 
    // fetch() follows redirects by default. 'response.url' will be the final destination.
    // We use method: 'HEAD' to be faster (we only need the URL, not the page content).
    const upstreamResponse = await fetch(url, {
      method: 'HEAD', 
      redirect: 'follow',
    });

    const longUrl = upstreamResponse.url;

    console.log(`Result: ${longUrl}`);

    // 4. Return the long URL to your React App
    return new Response(
      JSON.stringify({ longUrl }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    // Handle Errors
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400
      }
    );
  }
});