import { hasSacramentMeeting, type Language, type Unit } from "../lib/directory";
import { LanguageBadge } from "./language-badge";

const meetingTimeFormat = new Intl.DateTimeFormat("en-US", { timeStyle: "short", timeZone: "UTC" });

function formatMeetingTime(time: string) {
  return meetingTimeFormat.format(new Date(`2000-01-01T${time.slice(0, 5)}:00Z`));
}

type UnitLanguageProps = { unit: Unit; languagesById: Map<string, Language> };

export function UnitLanguageBadges({ unit, languagesById }: UnitLanguageProps) {
  const language = unit.language_id && languagesById.get(unit.language_id);
  const subLanguage = unit.has_sub_congregation && unit.sub_congregation_language_id
    && languagesById.get(unit.sub_congregation_language_id);

  return <>
    {language && <LanguageBadge language={language} />}
    {subLanguage && <LanguageBadge language={subLanguage} subCongregation />}
  </>;
}

export function MeetingTimesStatus({ confirmedYear, year }: { confirmedYear?: number | null; year: number }) {
  if (confirmedYear === year) return null;
  return <span className="chip meeting-times-status">
    {year} times unconfirmed
  </span>;
}

export function SacramentTimeBadge({ unit }: { unit: Unit }) {
  if (!unit.sacrament_meeting_time) return null;
  return <span className="chip sacrament-time-badge">
    Sacrament at {formatMeetingTime(unit.sacrament_meeting_time)}
    {unit.sacrament_meeting_first != null && <>
      {" "}<span className="sacrament-order" aria-hidden="true">{unit.sacrament_meeting_first ? "①" : "②"}</span>
      <span className="visually-hidden">, {unit.sacrament_meeting_first ? "first meeting" : "second meeting"}</span>
    </>}
  </span>;
}

export function UnitFacts({ unit, languagesById, currentYear }: UnitLanguageProps & { currentYear: number }) {
  return <span className="chips">
    <UnitLanguageBadges unit={unit} languagesById={languagesById} />
    {unit.sacrament_meeting_first === false && unit.first_meeting_time && <span className="chip">
      First meeting at {formatMeetingTime(unit.first_meeting_time)}
    </span>}
    <SacramentTimeBadge unit={unit} />
    {hasSacramentMeeting(unit.kind) && <MeetingTimesStatus confirmedYear={unit.meeting_times_confirmed_year} year={currentYear} />}
    {unit.council_meeting_time && <span className="chip">Council at {formatMeetingTime(unit.council_meeting_time)}</span>}
  </span>;
}
