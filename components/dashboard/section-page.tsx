import { SubjectsSection } from "@/components/subjects/subjects-section";
import { PlannerSection } from "@/components/planner/planner-section";
import { CalendarSection } from "@/components/calendar/calendar-section";
import { SettingsSection } from "@/components/settings/settings-section";
import { FocusSection } from "@/components/focus/focus-section";

export const sections = ["subjects", "focus", "planner", "calendar", "settings"] as const;
export type Section = typeof sections[number];

export function SectionPage({ section, name, email = "", base = "/dashboard", preview = false }: { section: Section; name: string; email?: string; base?: string; preview?: boolean }) {
  if (section === "planner") return <PlannerSection base={base} preview={preview} />;
  if (section === "calendar") return <CalendarSection base={base} preview={preview} />;
  if (section === "focus") return <FocusSection base={base} />;
  if (section === "subjects") return <SubjectsSection base={base} preview={preview} />;
  return <SettingsSection name={name} email={email} preview={preview} />;
}
