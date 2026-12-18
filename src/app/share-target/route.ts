/**
 * Web Share Target fallback. The service worker normally answers POST /share-target itself
 * (and keeps shared files). If it isn't running yet, the text and link still reach /share;
 * files can then be picked again on that screen.
 */
export async function POST(request: Request) {
  const query = new URLSearchParams();
  try {
    const form = await request.formData();
    for (const key of ["title", "text", "url"]) {
      const value = form.get(key);
      if (typeof value === "string" && value.trim()) query.set(key, value.slice(0, 4000));
    }
  } catch {
    // Not a form: open the empty share screen.
  }
  return Response.redirect(new URL(`/share?${query}`, request.url), 303);
}
