Official court form PDF uploads for England & Wales

Place authoritative, blank PDF versions of official court forms in this folder using the exact filenames below. The system will use these PDFs when generating filled forms.

Required filenames:
- N1.pdf
- N244.pdf
- ET1.pdf

How to add:
1. Download the official blank PDF from the court website for your jurisdiction.
2. Save the file into `public/forms/uk/` with the required name.
3. If PDF form field names differ from the defaults, update the mapping JSON files in `lib/form-templates/templates/`.

Security note: Keep official forms under version control only if you are permitted to store them. For sensitive jurisdictions, host PDFs in a secure asset store and update `lib/form-templates` to point at the secure URL.
