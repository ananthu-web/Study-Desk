import { SubjectArt } from "@/components/subjects/subject-art";
import { dayDistance, dayLabel } from "@/components/planner/dates";
import { eventKinds, type CalEvent } from "@/components/calendar/types";

type Subject = { id: string; name: string; colour: string };
const kindName = (event: CalEvent) => eventKinds.find(kind => kind.id === event.kind)!.label.toUpperCase();
const timeLabel = (time: string) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(`1970-01-01T${time}:00Z`));
function countdown(date: string, today: string) {
  const gap = dayDistance(today, date);
  return gap === 0 ? "Today" : gap === 1 ? "Tomorrow" : `In ${gap} days`;
}

// Real, saved events for Home's "Coming up". The sample desk keeps its labelled example instead.
export function UpcomingEvents({ events, loading, error, today, subjects }: { events: CalEvent[]; loading: boolean; error: boolean; today: string; subjects: Subject[] }) {
  if (loading && !events.length) return <p className="desk-next-note" role="status">Looking ahead…</p>;
  if (error && !events.length) return <p className="desk-next-note" role="status">Couldn’t load your events.<br />Open the calendar to try again.</p>;
  if (!events.length) return <p className="desk-next-note">Nothing on the horizon yet.<br />Your exams and deadlines will have a home here.</p>;
  const [first, ...rest] = events, subject = subjects.find(item => item.id === first.subjectId);
  return <>
    <div className="desk-deadline"><span className="desk-deadline-date"><strong>{Number(first.date.slice(8))}</strong>{dayLabel(first.date, { month: "short" }).toUpperCase()}</span>
      <div><span className="desk-event-type">{kindName(first)}</span><h3>{first.title}</h3>{subject && <p>{subject.name}</p>}<span className="desk-countdown">{countdown(first.date, today)} · {dayLabel(first.date, { weekday: "short", day: "numeric", month: "short" })}{first.time ? ` · ${timeLabel(first.time)}` : ""}</span></div>
      {subject && <span className={`desk-thumb is-large subject-colour-${subject.colour}`}><SubjectArt name={subject.name} colour={subject.colour as never} /></span>}</div>
    {!!rest.length && <ul className="desk-upcoming-list" aria-label="Later events">{rest.slice(0, 2).map(event => <li key={event.id}><span className={`desk-upcoming-dot is-${event.kind}`} aria-hidden="true" /><span className="desk-upcoming-title">{event.title}</span><span className="desk-upcoming-when">{countdown(event.date, today)}</span></li>)}</ul>}
  </>;
}
