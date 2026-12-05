"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { Unbounded } from "next/font/google";
import { ArrowCircle } from "@/components/ArrowCircle";
import { ArrowButton } from "@/components/ArrowButton";
import { Button } from "@/components/Button";
import { PageGlow } from "@/components/PageGlow";
import { PORTFOLIO_HERO_SIZE, type Project } from "@/lib/projects";

// Same display font as the homepage Hero — rhymes the two "hero" headings.
const displayFont = Unbounded({
  weight: "800",
  subsets: ["latin"],
});

type Props = {
  projects: Project[];
};

// Size/Built in/Price — same three-line spec list shown next to the active
// project on both the mobile carousel and the desktop panel row.
function ProjectSpecs({ project }: { project: Project }) {
  return (
    <ul className="mt-3 space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
      <li>
        <span className="font-semibold text-zinc-950 dark:text-zinc-50">Size:</span> {project.size}
      </li>
      <li>
        <span className="font-semibold text-zinc-950 dark:text-zinc-50">Built in:</span> {project.deadline}
      </li>
      <li>
        <span className="font-semibold text-zinc-950 dark:text-zinc-50">Price:</span> {project.price}
      </li>
    </ul>
  );
}

// Honeyfrost-style hero: a row of panels, the active one expanded via
// animated flexGrow. Hover expands on desktop, tap/click expands on
// touch devices (hover doesn't exist there) — same interaction either way.
// Hover must "settle" on a panel for this long before it takes over — a
// quick pass across the row doesn't fire a switch every panel it crosses.
const HOVER_HOLD_MS = 90;

function subscribeToDesktopBreakpoint(onChange: () => void) {
  const mql = window.matchMedia("(min-width: 640px)");
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

export function PortfolioHero({ projects: allProjects }: Props) {
  // Отбор проектов для карусели делает portfolio/page.tsx по галочке
  // is_featured из базы — сюда приезжают уже только они. Слайс остался
  // страховкой: панели читаются хорошо, пока их немного, а галочку в
  // Table Editor можно поставить хоть всем шестнадцати.
  const projects = allProjects.slice(0, PORTFOLIO_HERO_SIZE);
  const [active, setActive] = useState(0);
  const current = projects[active];
  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  // Both the mobile carousel and the desktop panel row render into the DOM
  // at all times — only CSS (`sm:hidden` / `hidden sm:flex`) decides which
  // is visible. Next's `priority` preloads regardless of visibility, so
  // hardcoding it on both branches doubled the LCP-critical image request
  // (one of them always invisible). Tracking the actual breakpoint via
  // matchMedia lets only the branch that will actually paint get `priority`.
  // useSyncExternalStore (not setState-in-effect, see useHydrated.ts) —
  // getServerSnapshot returns false, so SSR/hydration always assumes mobile
  // first, then re-syncs to the real breakpoint right after.
  const isDesktop = useSyncExternalStore(
    subscribeToDesktopBreakpoint,
    () => window.matchMedia("(min-width: 640px)").matches,
    () => false,
  );

  const goTo = (i: number) =>
    setActive(((i % projects.length) + projects.length) % projects.length);

  const scheduleActive = (i: number) => {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    hoverTimeout.current = setTimeout(() => setActive(i), HOVER_HOLD_MS);
  };

  const cancelSchedule = () => {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
  };

  // Shared by mouse click and Enter/Space on the focused panel (see
  // role="link" below) — first activation expands the panel, a second one
  // (while already active) navigates to its detail page.
  const activatePanel = (i: number, isActive: boolean, slug: string) => {
    cancelSchedule();
    if (isActive) {
      router.push(`/portfolio/${slug}`);
    } else {
      setActive(i);
    }
  };

  return (
    <section className="relative overflow-x-clip pt-10 sm:pt-20">
      <PageGlow color="rgba(163,230,53,0.35)" />

      {/* ⚠️ min-w-0 на текстовом блоке — не украшение. Без него flex-элемент
          не сжимается ниже ширины своего содержимого (min-width: auto), и
          на 320px заголовок с подписью занимали 196 из 272 доступных: ряду
          стрелок (100px) места не оставалось, и правая уезжала за экран,
          где её срезал overflow-x-clip. Измерено, а не предположено. */}
      <div className="flex items-end justify-between gap-6">
        <div className="min-w-0">
          <h1
            className={`${displayFont.className} text-4xl leading-tight tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-5xl`}
          >
            Portfolio
          </h1>
          <p className="mt-3 max-w-xl text-zinc-600 dark:text-zinc-400">
           <b>Favourites:</b> Hover or tap a build to preview it, then click or tap again for the full story.
          </p>
        </div>

        <div className="flex shrink-0 gap-3">
          <ArrowButton
            direction="left"
            onClick={() => goTo(active - 1)}
            colorClassName="bg-lime-500 hover:bg-lime-600 dark:bg-lime-400 dark:hover:bg-lime-500 text-zinc-950"
          />
          <ArrowButton
            direction="right"
            onClick={() => goTo(active + 1)}
            colorClassName="bg-lime-500 hover:bg-lime-600 dark:bg-lime-400 dark:hover:bg-lime-500 text-zinc-950"
          />
        </div>
      </div>

      {/* Mobile-only: the hover-expanding panel row below reads fine on
          desktop (a pointer to hover with, plenty of horizontal room for 5
          panels) but breaks down on a phone — 4 collapsed ~64px panels plus
          gaps leave almost no room for the "expanded" one, and there's no
          hover at all on touch. Below `sm:` it's swapped for a plain
          single-image carousel instead: swipe left/right (drag + threshold)
          or the arrow buttons above, no expand/collapse choreography. The
          drag handler lives on the OUTER block (image + title/specs/CTA
          together), not just the photo — swiping anywhere over the card,
          including the text underneath, changes the project, not just a
          swipe that lands exactly on the picture. */}
      <div className="mt-10 sm:hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.slug}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) goTo(active + 1);
              else if (info.offset.x > 60) goTo(active - 1);
            }}
            className="cursor-grab select-none active:cursor-grabbing"
          >
            <div className="relative h-[420px] w-full overflow-hidden rounded-2xl">
              <Image
                src={current.image}
                alt={current.title}
                fill
                sizes="100vw"
                className="pointer-events-none object-cover"
                priority={!isDesktop}
              />
              <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-lime-300/90 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-950">
                {current.tag}
              </span>

              <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
                {projects.map((project, i) => (
                  <span
                    key={project.slug}
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      i === active ? "bg-lime-400" : "bg-white/70"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="mt-4">
              <h2
                className={`${displayFont.className} text-2xl uppercase leading-tight tracking-tight text-zinc-950 dark:text-zinc-50`}
              >
                {current.title}
              </h2>
              <p className="mt-2 text-zinc-600 dark:text-zinc-400">{current.summary}</p>
              <ProjectSpecs project={current} />
              <Button
                href={`/portfolio/${current.slug}`}
                size="lg"
                colorClassName="rounded-full bg-lime-500 text-zinc-950 hover:bg-lime-600 dark:bg-lime-400 dark:hover:bg-lime-500"
                className="group mt-5 gap-3"
              >
                Check this
                <ArrowCircle
                  direction="right"
                  variant="bare"
                  className="h-6 w-6 transition-transform duration-300 group-hover:-rotate-45"
                  colorClassName="text-zinc-950"
                />
              </Button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-10 hidden h-[420px] gap-3 sm:flex sm:h-[520px]">
        {projects.map((project, i) => {
          const isActive = i === active;
          return (
            <motion.div
              key={project.slug}
              onMouseEnter={() => scheduleActive(i)}
              onMouseLeave={cancelSchedule}
              onClick={() =>
                // On touch devices there's no hover to "preview" a panel
                // first — the old handler always navigated immediately, so
                // tapping any inactive panel skipped the preview entirely
                // and jumped straight to its detail page. First tap now
                // just activates/expands the panel (mirroring what hover
                // does on desktop); a second tap on the already-active
                // panel is what navigates.
                activatePanel(i, isActive, project.slug)
              }
              onKeyDown={(e) => {
                // role="link" + tabIndex make this focusable, but a plain
                // div doesn't get native Enter/Space activation the way a
                // real <a>/<button> would — without this, keyboard users
                // could Tab to a panel but never actually activate it.
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  activatePanel(i, isActive, project.slug);
                }
              }}
              role="link"
              tabIndex={0}
              aria-label={`View ${project.title}`}
              // Real flexGrow animation (not `layout`'s transform-scale
              // trick) — `layout` fakes a width change with a non-uniform
              // scaleX/scaleY transform, and that stretches the raster
              // <Image> underneath instead of letting it crop. Animating the
              // actual flexGrow value reflows for real each frame, so
              // object-cover keeps recomputing a correct crop as the box
              // resizes — cropped, not stretched, which is what the honest
              // "growing panel" look needs. initial={false} only guards the
              // very first paint (skips animating in from an unset value on
              // mount) — it doesn't reintroduce reflow-per-frame there.
              initial={false}
              animate={{ flexGrow: isActive ? 8 : 1 }}
              // A spring here (variable, physics-based duration) was ending
              // at a different moment than the <Image>'s own CSS
              // transition-all duration-500 below (fixed 500ms) — the photo's
              // own scale/brightness settled and visually "locked" while the
              // panel's width was still animating, which read as the image
              // suddenly braking. Switched to a fixed-duration tween that
              // matches the image's 500ms exactly (and Tailwind's default
              // transition-timing-function), so both finish in the same
              // frame instead of drifting apart.
              transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
              style={{ flexBasis: 0 }}
              className="relative min-w-[64px] shrink-0 cursor-pointer overflow-hidden rounded-2xl"
            >
              <Image
                src={project.image}
                alt={project.title}
                fill
                sizes="(min-width: 640px) 60vw, 100vw"
                className={`object-cover transition-all duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] ${
                  isActive ? "scale-100 brightness-100" : "scale-110 brightness-[0.55]"
                }`}
                priority={isDesktop && i === 0}
              />

              {isActive ? (
                <span className="absolute left-4 top-4 whitespace-nowrap rounded-full bg-lime-300/90 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-950 sm:left-6 sm:top-6">
                  {project.tag}
                </span>
              ) : (
                <>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-zinc-950/60 to-transparent" />
                  <span className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-white [writing-mode:vertical-rl]">
                    {project.title}
                  </span>
                </>
              )}
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.slug}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
          className="mt-4 hidden gap-6 sm:grid sm:grid-cols-[1fr_1.4fr_auto] sm:items-start sm:gap-10"
        >
          <h2
            className={`${displayFont.className} text-2xl uppercase leading-tight tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-3xl`}
          >
            {current.title}
          </h2>

          <div>
            <p className="text-zinc-600 dark:text-zinc-400">{current.summary}</p>
            <ProjectSpecs project={current} />
          </div>

          <Button
            href={`/portfolio/${current.slug}`}
            size="lg"
            colorClassName="rounded-full bg-lime-500 text-zinc-950 hover:bg-lime-600 dark:bg-lime-400 dark:hover:bg-lime-500"
            className="group shrink-0 gap-3"
          >
            Check this
            <ArrowCircle
              direction="right"
              variant="bare"
              className="h-6 w-6 transition-transform duration-300 group-hover:-rotate-45"
              colorClassName="text-zinc-950"
            />
          </Button>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
