export interface DosageInstruction {
  text?: string;
  route?: { text?: string };
  doseAndRate?: Array<{
    doseQuantity?: { value?: number; unit?: string };
  }>;
  timing?: {
    code?: { text?: string };
    repeat?: {
      frequency?: number;
      period?: number;
      periodUnit?: string;
    };
  };
}

export type MedicationSource = "MedicationRequest" | "MedicationStatement";

export interface PatientSummary {
  id: string | null;
  name: string;
  birthDate: string | null;
  gender: string | null;
}

export interface MedicationRow {
  id: string;
  source: MedicationSource;
  name: string;
  rxNormCode: string | null;
  status: string | null;
  authoredOn: string | null;
  dosageTexts: string[];
  dosage: DosageInstruction | undefined;
  unresolvedMedicationId?: string;
}

export interface ChartNotice {
  id: string;
  tone: "info" | "warning";
  text: string;
}

export interface ChartData {
  patient: PatientSummary;
  medications: MedicationRow[];
  notices: ChartNotice[];
}

export interface DosageDisplay {
  text: string;
  pending: boolean;
}
