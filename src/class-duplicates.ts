export interface ClassMember {
  id: string;
  name: string;
  rxcui: string;
  classes: { classId: string; name: string }[];
}

export interface ClassGroup {
  classId: string;
  className: string;
  medications: { id: string; name: string; rxcui: string }[];
}

export function classDuplicateGroups(meds: readonly ClassMember[]): ClassGroup[] {
  const byClass = new Map<string, { className: string; medications: ClassGroup["medications"] }>();
  for (const med of meds) {
    const seenOnRow = new Set<string>();
    for (const therapeuticClass of med.classes) {
      if (seenOnRow.has(therapeuticClass.classId)) continue;
      seenOnRow.add(therapeuticClass.classId);
      const group = byClass.get(therapeuticClass.classId) ?? {
        className: therapeuticClass.name,
        medications: [],
      };
      if (!group.medications.some((item) => item.id === med.id)) {
        group.medications.push({ id: med.id, name: med.name, rxcui: med.rxcui });
      }
      byClass.set(therapeuticClass.classId, group);
    }
  }
  const groups: ClassGroup[] = [];
  for (const [classId, group] of byClass) {
    if (group.medications.length < 2) continue;
    groups.push({
      classId,
      className: group.className,
      medications: [...group.medications].sort(compareMembers),
    });
  }
  return groups.sort((left, right) => left.classId.localeCompare(right.classId));
}

function compareMembers(
  left: { name: string; id: string },
  right: { name: string; id: string },
): number {
  const byName = left.name.localeCompare(right.name);
  if (byName !== 0) return byName;
  return left.id.localeCompare(right.id);
}
