#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import readline from 'readline';
import { createEnvelope } from '@/lib/esign/docusign';

async function prompt(q: string) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise<string>((res) => rl.question(q, (ans) => { rl.close(); res(ans); }));
}

async function main() {
  console.log('DocuSign live-mode test harness');

  const integrator = process.env.DOCUSIGN_INTEGRATOR_KEY;
  const accessToken = process.env.DOCUSIGN_ACCESS_TOKEN;
  const accountId = process.env.DOCUSIGN_ACCOUNT_ID;

  if (!integrator) {
    console.error('DOCUSIGN_INTEGRATOR_KEY is required in .env for this script to run in live-mode.');
    process.exitCode = 2;
    return;
  }

  const documentUrl = process.env.DOCUSIGN_TEST_DOCUMENT_URL || (await prompt('Document URL to send (public HTTP URL): '));
  const recipientEmail = process.env.DOCUSIGN_TEST_RECIPIENT_EMAIL || (await prompt('Recipient email: '));
  const recipientName = process.env.DOCUSIGN_TEST_RECIPIENT_NAME || (await prompt('Recipient name: '));
  const returnUrl = process.env.DOCUSIGN_TEST_RETURN_URL || (await prompt('Return URL after signing (e.g. https://yourapp.example/): '));

  if (!documentUrl || !recipientEmail || !recipientName || !returnUrl) {
    console.error('Missing required inputs. Aborting.');
    process.exitCode = 3;
    return;
  }

  try {
    console.log('Creating envelope...');
    const res = await createEnvelope(documentUrl, [{ email: recipientEmail, name: recipientName }], returnUrl);
    console.log('Envelope result:');
    console.log(JSON.stringify(res, null, 2));
    console.log('\nOpen the signing URL in a browser to complete signing:');
    // `res` may be a partial type; access signingUrl defensively
    const signing = (res as any)?.signingUrl || (res as any)?.raw?.signingUrl || '<no-signing-url>';
    console.log(signing);
  } catch (err) {
    console.error('Error creating envelope:', err);
    process.exitCode = 1;
  }
}

main();
