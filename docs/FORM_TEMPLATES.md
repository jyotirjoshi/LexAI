**Form Templates**

- **Purpose:** Replace generic filing packets with official court-form templates and accurate PDF field mappings.

Placement:
- Put official blank PDFs under `public/forms/<jurisdiction>/` (e.g., `public/forms/uk/N1.pdf`).
- Update mapping files under `lib/form-templates/templates/` if field names do not align.

Available templates (examples): N1, N244, ET1. The codebase ships with sensible default mappings in `lib/form-templates` but you should verify field names.

How to add a new form template:
1. Add the blank PDF to `public/forms/<jurisdiction>/` with a unique filename.
2. Create a mapping JSON in `lib/form-templates/templates/` named `<SLUG>.mapping.json` with keys: `id`, `pdf`, `fieldMap`.
3. Extend `lib/form-templates/index.ts` to add a new `FormTemplate` entry referencing the `pdfPath` and `fieldMap`.
4. Optionally, add the template to UI via the Forms page if you'd like it surfaced to users.

Example mapping (lib/form-templates/templates/N1.mapping.json):
```
{
  "id": "N1",
  "pdf": "public/forms/uk/N1.pdf",
  "fieldMap": { "clientName": "ClaimantName", "matterTitle": "ClaimTitle" }
}
```

If you want, I can ingest a zipped bundle of official forms and populate mappings automatically. Provide the PDFs and any preferred field-name overrides.
