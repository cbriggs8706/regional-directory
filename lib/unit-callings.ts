import { compareCallingOrder, type Assignment, type CallingType, type Directory, type Organization, type Position, type Unit } from "./directory";
import { standardCallingGroups, standardGroupFor, standardGroupsForUnit, standardRoleIndex, type StandardCalling, type StandardCallingGroup } from "./standard-callings";

export type CallingVacancy = { kind: "vacancy"; key: string; name: string } & (
  | { calling: CallingType; position?: Position; standardRole?: never }
  | { calling?: never; position?: never; standardRole: StandardCalling }
);

type CallingCard = CallingVacancy | {
  kind: "holder"; assignment: Assignment; calling: CallingType; position: Position; canAddAnother: boolean;
} | { kind: "retired"; key: string; name: string };

export function getUnitCallings(unit: Unit, directory: Directory) {
  const organizations = directory.organizations.filter((organization) => organization.level === unit.level).sort(compareCallingOrder);
  const groups: { key: string; name: string; organization?: Organization; template?: StandardCallingGroup }[] =
    organizations.map((organization) => ({
      key: organization.id, name: organization.name, organization, template: standardGroupFor(organization.name, organization.level),
    }));
  for (const template of standardGroupsForUnit(unit.kind)) {
    if (!groups.some((group) => group.template === template)) {
      groups.push({ key: template, name: standardCallingGroups[template].name, template });
    }
  }

  const callings = directory.calling_types.filter((calling) => calling.level === unit.level).sort(compareCallingOrder);
  const positions = new Map(directory.positions.filter((position) => position.unit_id === unit.id)
    .map((position) => [position.calling_type_id, position]));
  const positionIds = new Set([...positions.values()].map(({ id }) => id));
  const assignmentsByPosition = new Map<string, Assignment[]>();
  for (const assignment of directory.assignments) {
    if (!positionIds.has(assignment.position_id)) continue;
    const holders = assignmentsByPosition.get(assignment.position_id) ?? [];
    holders.push(assignment);
    assignmentsByPosition.set(assignment.position_id, holders);
  }
  const contacts = new Map(directory.contacts.map((person) => [person.id, person]));
  const holderName = ({ contact_id }: Assignment) => contacts.get(contact_id)?.name ?? "Unknown holder";

  const callingGroups = groups.map(({ key, name, organization, template }) => {
    const roles = callings.filter((calling) => calling.organization_id === organization?.id).map((calling) => {
      const position = positions.get(calling.id);
      const holders = position ? assignmentsByPosition.get(position.id) ?? [] : [];
      const current = holders.filter((assignment) => !assignment.released_on)
        .sort((a, b) => holderName(a).localeCompare(holderName(b)));
      const legacyCounselor = template === "bishopric"
        ? /^(bishopric )?(first|second|1st|2nd) counselor$/i.test(calling.name.trim())
        : template === "stake-presidency"
          && /^(stake presidency )?(first|second|1st|2nd) counselor$/i.test(calling.name.trim());
      const cards: CallingCard[] = [];
      if (position && current.length > 0) {
        current.forEach((assignment, index) => cards.push({
          kind: "holder", assignment, calling, position,
          canAddAnother: index === 0 && !position.retired_on && !legacyCounselor,
        }));
      } else if (!legacyCounselor) {
        cards.push(position?.retired_on
          ? { kind: "retired", key: calling.id, name: calling.name }
          : { kind: "vacancy", key: calling.id, name: calling.name, calling, position });
      }
      return { calling, position, holders, current, cards, legacyCounselor };
    });

    let cards = roles.flatMap((role) => role.cards);
    if (template && standardCallingGroups[template].kind === unit.kind) {
      const standard = standardCallingGroups[template];
      const numbered = new Map<number, typeof roles[number]>();
      for (const role of roles) {
        const index = standardRoleIndex(template, role.calling.name);
        if (index >= 0 && index < standard.roles.length && !numbered.has(index)) numbered.set(index, role);
      }
      const numberedRoles = new Set(numbered.values());
      const unnumbered = roles.filter((role) => !numberedRoles.has(role));
      const shared = unnumbered.filter(({ calling, position, legacyCounselor }) => !legacyCounselor && !position?.retired_on && (template === "high-council"
        ? /council|member/i.test(calling.name) && !/clerk|secretary/i.test(calling.name)
        : /coun[sc]ell?or/i.test(calling.name)));
      const sharedRoles = new Set(shared);
      const unassignedCards = shared.flatMap((role) => role.cards);
      const sharedCouncilRole = template === "high-council" ? shared[0] : undefined;

      cards = standard.roles.flatMap((title, index): CallingCard[] => {
        const configured = numbered.get(index);
        if (configured) return configured.cards;
        const sharedCard = unassignedCards.shift();
        if (sharedCard) return [sharedCard];
        const vacancy = { kind: "vacancy" as const, key: `${template}-${index}`, name: title };
        return [sharedCouncilRole ? { ...vacancy, calling: sharedCouncilRole.calling, position: sharedCouncilRole.position }
          : { ...vacancy, standardRole: { group: template, index } }];
      });
      cards.push(...unassignedCards, ...unnumbered.filter((role) => !sharedRoles.has(role)).flatMap((role) => role.cards));
    }
    if (template === "high-council") {
      const nextVacancy = cards.find((card) => card.kind === "vacancy");
      cards = cards.filter((card) => card.kind !== "vacancy");
      if (nextVacancy) cards.push(nextVacancy);
    }

    return { key, name, organization, roles, cards };
  });

  return { groups: callingGroups, contacts, holderName };
}

export type UnitCallingData = ReturnType<typeof getUnitCallings>;
