import { unitNameWithType, type Building, type Language, type Unit } from "../lib/directory";
import { BuildingThumbnailCard } from "./building-thumbnail-card";
import { MeetingTimesStatus, SacramentTimeBadge, UnitLanguageBadges } from "./unit-facts";

export function CongregationCard({ unit, building, languagesById, currentYear, leaderSubtitle, showSacramentTime, id, onNavigate }: {
  unit: Unit;
  building?: Building;
  languagesById: Map<string, Language>;
  currentYear: number;
  leaderSubtitle?: string;
  showSacramentTime?: boolean;
  id?: string;
  onNavigate?: () => void;
}) {
  return <BuildingThumbnailCard id={id} href={`/units/${unit.id}`} name={unitNameWithType(unit)} building={building}
    badges={<UnitLanguageBadges unit={unit} languagesById={languagesById} />} onNavigate={onNavigate}>
    {leaderSubtitle && <small>{leaderSubtitle}</small>}
    {showSacramentTime && <SacramentTimeBadge unit={unit} />}
    <MeetingTimesStatus confirmedYear={unit.meeting_times_confirmed_year} year={currentYear} />
  </BuildingThumbnailCard>;
}
