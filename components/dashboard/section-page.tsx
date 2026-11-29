import { SubjectsSection } from "@/components/subjects/subjects-section";
import { LogoutButton } from "@/components/auth/logout-button";
import { PlannerSection } from "@/components/planner/planner-section";
import { CalendarSection } from "@/components/calendar/calendar-section";
import { FocusSection } from "@/components/focus/focus-section";
import { ThemePreference } from "./theme-preference";
import { PageHero } from "./page-hero";

export const sections = ["subjects", "focus", "planner", "calendar", "settings"] as const;
export type Section = typeof sections[number];

export function SectionPage({ section, name, base = "/dashboard", preview = false }: { section: Section; name: string; base?: string; preview?: boolean }) {
  if (section === "planner") return <PlannerSection base={base} preview={preview} />;
  if (section === "calendar") return <CalendarSection base={base} preview={preview} />;
  if (section === "focus") return <FocusSection base={base} />;
  if (section === "subjects") return <SubjectsSection base={base} preview={preview} />;
  return <><PageHero><div className="desk-heading"><div><p className="desk-kicker">MAKE YOURSELF AT HOME</p><h1>Your space, <em>your way.</em></h1><p>A few small choices for a more comfortable desk.</p></div></div></PageHero><div className="desk-sheet"><section className="desk-settings-section"><div className="desk-section-heading"><div><h2>Appearance</h2><p>Choose what feels comfortable. System follows your device.</p></div></div><ThemePreference /></section><section className="desk-settings-section"><h2>Your account</h2><p className="desk-settings-name">{name}</p><p>{preview ? "Fictional student for this design preview." : "Signed in to your private study space."}</p>{preview ? <p className="desk-dialog-note">Logout is available in your signed-in workspace.</p> : <LogoutButton />}</section><p className="desk-settings-note">Timer preferences and more personal touches will arrive with their features.</p></div></>;
}
