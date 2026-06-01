declare module 'mailparser' {
  export interface ParsedAttachment {
    filename?: string;
    contentType?: string;
    size?: number;
  }

  export interface ParsedMail {
    headers: Map<string, unknown>;
    to?: { text?: string } | null;
    from?: { text?: string } | null;
    subject?: string | null;
    text?: string | null;
    html?: string | null;
    date?: Date | null;
    attachments: ParsedAttachment[];
  }

  export function simpleParser(input: string | Buffer): Promise<ParsedMail>;
}
