export type FormTemplateId = 'N1' | 'N244' | 'ET1' | 'CC1' | 'GENERIC';

export interface FormTemplateField {
  key: string;
  label: string;
  source: 'clientName' | 'matterTitle' | 'matterType' | 'jurisdiction' | 'description' | 'notes';
}

export interface FormTemplate {
  id: FormTemplateId;
  name: string;
  jurisdiction: string;
  description: string;
  // Relative path (from project root) to the blank PDF used for this template.
  pdfPath?: string;
  // Mapping from our logical field key to the PDF form field name.
  fieldMap?: Record<string, string>;
  fields: FormTemplateField[];
}

export const FORM_TEMPLATES: FormTemplate[] = [
  {
    id: 'N1',
    name: 'N1 Claim Form Pack',
    jurisdiction: 'England & Wales',
    description: 'General civil claim filing packet with parties, relief sought, and matter summary.',
    pdfPath: 'public/forms/uk/N1.pdf',
    fieldMap: {
      clientName: 'ClaimantName',
      matterTitle: 'ClaimTitle',
      jurisdiction: 'CourtName',
      description: 'ParticularsOfClaim',
      notes: 'FilingNotes',
    },
    fields: [
      { key: 'clientName', label: 'Claimant / Client', source: 'clientName' },
      { key: 'matterTitle', label: 'Matter Title', source: 'matterTitle' },
      { key: 'jurisdiction', label: 'Court / Jurisdiction', source: 'jurisdiction' },
      { key: 'description', label: 'Brief Particulars of Claim', source: 'description' },
      { key: 'notes', label: 'Filing Notes', source: 'notes' },
    ],
  },
  {
    id: 'N244',
    name: 'N244 Application Pack',
    jurisdiction: 'England & Wales',
    description: 'Application notice packet for urgent or procedural relief.',
    pdfPath: 'public/forms/uk/N244.pdf',
    fieldMap: {
      clientName: 'ApplicantName',
      matterTitle: 'ApplicationTitle',
      jurisdiction: 'CourtName',
      description: 'OrderSought',
      notes: 'SupportingNotes',
    },
    fields: [
      { key: 'clientName', label: 'Applicant', source: 'clientName' },
      { key: 'matterTitle', label: 'Matter Title', source: 'matterTitle' },
      { key: 'jurisdiction', label: 'Court / Jurisdiction', source: 'jurisdiction' },
      { key: 'description', label: 'Order Sought / Reasons', source: 'description' },
      { key: 'notes', label: 'Supporting Notes', source: 'notes' },
    ],
  },
  {
    id: 'ET1',
    name: 'ET1 Employment Tribunal Pack',
    jurisdiction: 'England & Wales',
    description: 'Employment tribunal starter packet for claimant-side filings.',
    pdfPath: 'public/forms/uk/ET1.pdf',
    fieldMap: {
      clientName: 'ClaimantName',
      matterTitle: 'ClaimTitle',
      jurisdiction: 'TribunalName',
      description: 'ClaimSummary',
      notes: 'EvidenceNotes',
    },
    fields: [
      { key: 'clientName', label: 'Claimant', source: 'clientName' },
      { key: 'matterTitle', label: 'Matter Title', source: 'matterTitle' },
      { key: 'jurisdiction', label: 'Tribunal / Jurisdiction', source: 'jurisdiction' },
      { key: 'description', label: 'Claim Summary', source: 'description' },
      { key: 'notes', label: 'Witness / Evidence Notes', source: 'notes' },
    ],
  },
  {
    id: 'CC1',
    name: 'US Civil Cover Sheet Pack',
    jurisdiction: 'United States',
    description: 'Civil filing cover sheet summary packet for US litigation matters.',
    fields: [
      { key: 'clientName', label: 'Plaintiff / Client', source: 'clientName' },
      { key: 'matterTitle', label: 'Matter Title', source: 'matterTitle' },
      { key: 'jurisdiction', label: 'Court / Jurisdiction', source: 'jurisdiction' },
      { key: 'description', label: 'Nature of Suit', source: 'description' },
      { key: 'notes', label: 'Filing Notes', source: 'notes' },
    ],
  },
  {
    id: 'GENERIC',
    name: 'Generic Filing Packet',
    jurisdiction: 'Any',
    description: 'Catch-all filing summary for matters without a specialized form template.',
    // No pdfPath for generic template; it will render a simple summary PDF instead.
    fields: [
      { key: 'clientName', label: 'Client', source: 'clientName' },
      { key: 'matterTitle', label: 'Matter Title', source: 'matterTitle' },
      { key: 'matterType', label: 'Matter Type', source: 'matterType' },
      { key: 'jurisdiction', label: 'Jurisdiction', source: 'jurisdiction' },
      { key: 'description', label: 'Matter Summary', source: 'description' },
      { key: 'notes', label: 'Notes', source: 'notes' },
    ],
  },
];

export function getFormTemplate(formId: string): FormTemplate | undefined {
  return FORM_TEMPLATES.find((template) => template.id === formId);
}

export function getAvailableFormTemplates(): FormTemplate[] {
  return FORM_TEMPLATES.slice();
}
