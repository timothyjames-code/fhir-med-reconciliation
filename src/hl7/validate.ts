import { componentValue, field, fieldPresent, segment, type Hl7Message } from "./parse";

export interface ValidationIssue {
  path: string;
  message: string;
}

function requireField(message: Hl7Message, segmentName: string, index: number, label: string, issues: ValidationIssue[]): void {
  const node = segment(message, segmentName);
  if (!node) {
    issues.push({ path: segmentName, message: `${segmentName} segment is missing.` });
    return;
  }
  if (!fieldPresent(field(node, index))) {
    issues.push({ path: `${segmentName}-${index}`, message: `${segmentName}-${index} ${label} is missing.` });
  }
}

export function messageCode(message: Hl7Message): { code: string; trigger: string; structure: string } {
  const msh = segment(message, "MSH");
  const typeField = field(msh, 9);
  return {
    code: componentValue(typeField, 1, 1, message.encoding),
    trigger: componentValue(typeField, 2, 1, message.encoding),
    structure: componentValue(typeField, 3, 1, message.encoding),
  };
}

export function validateHl7(message: Hl7Message): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  requireField(message, "MSH", 9, "Message Type", issues);
  requireField(message, "MSH", 10, "Message Control ID", issues);
  requireField(message, "MSH", 12, "Version ID", issues);
  requireField(message, "PID", 3, "Patient Identifier List", issues);

  const type = messageCode(message);
  if (type.code === "ADT") requireField(message, "PV1", 2, "Patient Class", issues);
  if (type.code === "RDE" || type.trigger === "O11") {
    requireField(message, "ORC", 1, "Order Control", issues);
    requireField(message, "RXE", 2, "Give Code", issues);
  }
  return issues;
}
