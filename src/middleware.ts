import { createServerClient, type SetAllCookies } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
export async function middleware(request: NextRequest) {
 let response = NextResponse.next({request});
 const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{cookies:{getAll:()=>request.cookies.getAll(),setAll(items: Parameters<SetAllCookies>[0]){items.forEach(({name,value})=>request.cookies.set(name,value));response=NextResponse.next({request});items.forEach(({name,value,options})=>response.cookies.set(name,value,options));}}});
 const {data:{user}} = await supabase.auth.getUser();
 if (request.nextUrl.pathname.startsWith('/api/') || request.nextUrl.pathname === '/manifest.webmanifest') return response;
 // Keep the authenticated layout and its data loaders out of guest requests.
 if (!user && request.nextUrl.pathname === '/') {
   const destination = request.nextUrl.clone();
   destination.pathname = '/welcome';
   const welcome = NextResponse.rewrite(destination);
   response.cookies.getAll().forEach(cookie => welcome.cookies.set(cookie));
   return welcome;
 }
 if (request.nextUrl.pathname === '/welcome') {
   return user ? NextResponse.redirect(new URL('/', request.url)) : response;
 }
 if (!user && !['/login','/signup'].includes(request.nextUrl.pathname)) return NextResponse.redirect(new URL('/login',request.url));
 if (user && ['/login','/signup'].includes(request.nextUrl.pathname)) return NextResponse.redirect(new URL('/',request.url));
 return response;
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)']};

