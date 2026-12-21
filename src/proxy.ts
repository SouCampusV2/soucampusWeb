import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  NAME_CLAIMED_COOKIE,
  NAME_CLAIMED_COOKIE_OPTIONS,
} from "@/lib/name-claimed-cookie";

// Методы, которые по смыслу ничего не меняют: их источник не проверяем.
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Origin запроса указывает на тот же хост, на который запрос пришёл. */
function sameHost(origin: string, host: string | null): boolean {
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    // "null" (песочница, file://) и мусор — не наши страницы.
    return false;
  }
}

// PostHog через свой домен (21.12, lib/posthog.ts).
//
// ⚠️ Раньше это были rewrites в next.config.ts, а они пересылают запрос КАК
// ЕСТЬ, вместе с Cookie. Для браузера /ingest — наш домен, поэтому он
// прикладывает куку сессии Supabase, и она уходила в чужой сервис с каждым
// событием (аудит 22.12). Кука сессии — это вход в аккаунт без пароля.
// В rewrites заголовок не убрать, поэтому пересылка живёт здесь.
// Самому PostHog куки не нужны: номер посетителя он шлёт в теле события.
function forwardToPostHog(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const path = pathname.slice("/ingest".length);
  const host = path.startsWith("/static/") ? "eu-assets.i.posthog.com" : "eu.i.posthog.com";

  const headers = new Headers(request.headers);
  headers.delete("cookie");
  headers.delete("authorization");
  headers.set("host", host);

  // Хост — константа, путь только дописывается: увести запрос на другой
  // сервер адресом вида /ingest//evil.com нельзя.
  return NextResponse.rewrite(new URL(`https://${host}${path}${search}`), {
    request: { headers },
  });
}

// Proxy — в Next 16 это бывший middleware (переименован, поведение то же;
// см. node_modules/next/dist/docs/.../16-proxy.md). Файл один на проект,
// лежит рядом с app/, функция называется proxy.
//
// Единственная задача здесь — продлевать сессию Supabase на каждом
// запросе: access-токен живёт недолго, и без обновления пользователь
// «разлогинивался» бы между переходами. Это не полноценная авторизация
// (её делают страницы/route handlers через createSupabaseServer), а
// только поддержание cookie сессии свежей.
export async function proxy(request: NextRequest) {
  // ── События PostHog: /ingest/* → EU-облако, БЕЗ кук входа (22.12) ───
  // Первым: ни сессия Supabase, ни гейт /welcome, ни правило косой черты
  // этим запросам не нужны.
  if (request.nextUrl.pathname.startsWith("/ingest/")) return forwardToPostHog(request);

  // ── Адрес с косой чертой на конце → без неё (21.12) ─────────────────
  //
  // Это делал сам Next, пока в next.config.ts не появился
  // skipTrailingSlashRedirect — он нужен PostHog (/ingest/e/), и выключает
  // правило для ВСЕГО сайта. Без него /about/ и /about стали бы двумя
  // страницами с одним текстом — для поиска это дубли. Поэтому правило
  // возвращено здесь; /ingest сюда не доходит (ветка выше).
  //
  // ⚠️ Адрес собирается из строки, а НЕ через request.nextUrl.clone():
  // NextURL помнит, что исходный путь был с косой чертой, и возвращает
  // её при сборке — /about/ перенаправлял сам на себя по кругу (прод
  // 21.12, пойман curl'ом через минуту после мёржа).
  const { pathname: rawPath, search } = request.nextUrl;
  if (rawPath.length > 1 && rawPath.endsWith("/")) {
    const target = new URL((rawPath.replace(/\/+$/, "") || "/") + search, request.url);
    return NextResponse.redirect(target, 308);
  }

  // ── Запись в /api — только со своих страниц (аудит 2026-11, S-27) ────
  //
  // До 12.11 от подделки запроса с чужого сайта (CSRF) защищало одно:
  // cookie сессии помечены SameSite=Lax, и браузер не прикладывает их к
  // POST с другого сайта. Этого хватает — пока сайт один. Поддомены
  // считаются ТЕМ ЖЕ сайтом: как только появится shop.soucampus.online
  // (план в IDEAS.md), страница на нём сможет слать POST сюда вместе с
  // cookie. Поэтому второй слой ставится заранее и здесь, в одном месте
  // на все обработчики: браузер сам называет, с какого адреса ушёл
  // запрос (Origin), и чужой адрес получает отказ.
  //
  // Заголовка нет — пропускаем: его не шлют серверы (Stripe, Discord-бот),
  // а у них своя защита — подпись. Сравниваем с Host, а не с SITE_URL:
  // preview и localhost обязаны работать без списка адресов.
  if (request.nextUrl.pathname.startsWith("/api/") && !SAFE_METHODS.has(request.method)) {
    const origin = request.headers.get("origin");
    if (origin && !sameHost(origin, request.headers.get("host"))) {
      return NextResponse.json({ error: "cross-site request" }, { status: 403 });
    }
  }

  // Ответ, который поедет дальше. Может быть пересоздан ниже, если
  // Supabase решит записать обновлённые cookie.
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Кладём новые cookie и в запрос (чтобы код ниже видел их сразу),
          // и в ответ (чтобы они ушли в браузер).
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // getUser() валидирует токен на сервере Supabase. Сам факт вызова
  // заставляет ssr при необходимости обновить cookie через setAll выше.
  // Не делать здесь никакой другой логики между createServerClient и
  // getUser — это рекомендация Supabase, иначе сессия может рассинхро-
  // низироваться.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ------------------------------------------------------------
  // Второй рубеж админки.
  //
  // Права проверяет и layout админки (src/app/admin/layout.tsx), и сам
  // обработчик /api/admin/*. Но опираться ТОЛЬКО на layout нельзя — это
  // прямая рекомендация Next.js: layout не перерендеривается на каждой
  // навигации, и есть сценарии прямых RSC-запросов, где он не отработает
  // как страж маршрута.
  //
  // Здесь проверка намеренно грубая — только «залогинен ли вообще».
  // Точную проверку is_admin оставляем layout'у: она требует запроса в
  // базу, а proxy выполняется на КАЖДЫЙ запрос сайта, и поход в БД
  // отсюда стоил бы задержки на всех страницах ради одного раздела.
  // Смысл этого рубежа — отсечь анонима до того, как он вообще дойдёт до
  // серверного рендера админки.
  if (!user && request.nextUrl.pathname.startsWith("/admin")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }

  // ------------------------------------------------------------
  // Вошёл, но ещё не назвался.
  //
  // Google ника не даёт, поэтому до выбора имени человек носит то, что
  // придумала база из его почты. Пока он не назвался — уводим на
  // /welcome с любого адреса: иначе он оставит комментарий и купит карту
  // под именем `stavytskyiyevhenii`, а увидит это уже потом.
  //
  // ⚠️ ЭТО УДОБСТВО, А НЕ ЗАЩИТА, и путать нельзя. Гейт можно обойти,
  // подделав cookie ниже, — и не получить ничего: бесплатная смена имени
  // висит на колонке username_claimed, а её из браузера не изменить
  // (guard_username_change берёт значение из old прежде любых решений).
  // Обошедший останется с именем из почты, чего сам и добивался.
  // Именно поэтому здесь допустим дешёвый признак; будь на кону право —
  // был бы недопустим.
  //
  // ЦЕНА ЗАПРОСА. Спросить базу — значит сходить в неё на КАЖДОМ переходе
  // каждого вошедшего. Поэтому спрашиваем один раз и запоминаем ответ
  // cookie: у всех, кто регистрировался формой, username_claimed = true
  // (default в миграции 20260825120000), они платят один запрос за сессию
  // и больше никогда.
  const pathname = request.nextUrl.pathname;
  const exempt =
    pathname.startsWith("/welcome") ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup");

  if (user && !exempt && !request.cookies.get(NAME_CLAIMED_COOKIE)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username_claimed")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.username_claimed === false) {
      const url = request.nextUrl.clone();
      url.pathname = "/welcome";
      url.search = "";
      return NextResponse.redirect(url);
    }

    // Назвался (или строки ещё нет — тогда не мешаем ходить по сайту).
    // Ставим признак, чтобы больше не спрашивать.
    response.cookies.set(NAME_CLAIMED_COOKIE, "1", NAME_CLAIMED_COOKIE_OPTIONS);
  }

  return response;
}

export const config = {
  // На чём proxy НЕ запускается: статика Next, картинки, favicon. На
  // остальном — да, чтобы сессия обновлялась на любых страницах.
  matcher: [
    // ⚠️ /ingest исключать нельзя (22.12): там снимаются куки входа.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
