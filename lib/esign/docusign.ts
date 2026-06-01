import crypto from 'crypto';

export interface DocusignRecipient {
  name: string;
  email: string;
  roleName?: string;
}

interface DocusignEnvelopeResponse {
  envelopeId?: string;
}

interface DocusignRecipientViewResponse {
  url?: string;
}

function inferExtensionFromUrl(url: string): string {
  const pathname = (() => {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  })();

  if (pathname.endsWith('.docx')) return 'docx';
  if (pathname.endsWith('.txt')) return 'txt';
  return 'pdf';
}

async function tryCreateRealEnvelope(documentUrl: string, recipients: DocusignRecipient[], returnUrl: string) {
  const accessToken = process.env.DOCUSIGN_ACCESS_TOKEN;
  const accountId = process.env.DOCUSIGN_ACCOUNT_ID;
  const baseUrl = (process.env.DOCUSIGN_BASE_URL || 'https://demo.docusign.net').replace(/\/$/, '');

  if (!accessToken || !accountId) {
    return null;
  }

  const sourceBearer = process.env.DOCUSIGN_SOURCE_BEARER_TOKEN;
  const sourceResponse = await fetch(documentUrl, {
    headers: sourceBearer ? { Authorization: `Bearer ${sourceBearer}` } : undefined,
  });

  if (!sourceResponse.ok) {
    throw new Error(`DocuSign source fetch failed (${sourceResponse.status})`);
  }

  const documentBuffer = Buffer.from(await sourceResponse.arrayBuffer());
  const extension = inferExtensionFromUrl(documentUrl);
  const signers = recipients.map((recipient, index) => ({
    email: recipient.email,
    name: recipient.name,
    recipientId: String(index + 1),
    routingOrder: String(index + 1),
    clientUserId: recipient.email,
    tabs: {
      signHereTabs: [
        {
          anchorString: '/sn1/',
          anchorUnits: 'pixels',
          anchorXOffset: '0',
          anchorYOffset: '0',
        },
      ],
    },
  }));

  const envelopePayload = {
    emailSubject: 'Please review and sign this document',
    status: 'sent',
    documents: [
      {
        documentBase64: documentBuffer.toString('base64'),
        name: `document.${extension}`,
        fileExtension: extension,
        documentId: '1',
      },
    ],
    recipients: {
      signers,
    },
  };

  const envelopeResponse = await fetch(`${baseUrl}/restapi/v2.1/accounts/${accountId}/envelopes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(envelopePayload),
  });

  if (!envelopeResponse.ok) {
    throw new Error(`DocuSign envelope create failed (${envelopeResponse.status})`);
  }

  const envelopeData = (await envelopeResponse.json()) as DocusignEnvelopeResponse;
  if (!envelopeData.envelopeId) {
    throw new Error('DocuSign envelope creation returned no envelopeId');
  }

  let signingUrl = `${returnUrl.replace(/\/$/, '')}/esign/docusign/return?envelopeId=${encodeURIComponent(envelopeData.envelopeId)}`;

  const firstSigner = signers[0];
  if (firstSigner) {
    const recipientViewPayload = {
      returnUrl: signingUrl,
      authenticationMethod: 'none',
      email: firstSigner.email,
      userName: firstSigner.name,
      clientUserId: firstSigner.clientUserId,
      recipientId: firstSigner.recipientId,
    };

    const viewResponse = await fetch(
      `${baseUrl}/restapi/v2.1/accounts/${accountId}/envelopes/${envelopeData.envelopeId}/views/recipient`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(recipientViewPayload),
      }
    );

    if (viewResponse.ok) {
      const viewData = (await viewResponse.json()) as DocusignRecipientViewResponse;
      if (viewData.url) {
        signingUrl = viewData.url;
      }
    }
  }

  return {
    envelopeId: envelopeData.envelopeId,
    signingUrl,
    raw: envelopeData,
  };
}

export async function createEnvelope(documentUrl: string, recipients: DocusignRecipient[], returnUrl: string) {
  if (!process.env.DOCUSIGN_INTEGRATOR_KEY) {
    throw new Error('DocuSign not configured (DOCUSIGN_INTEGRATOR_KEY missing)');
  }

  if (!documentUrl || recipients.length === 0) {
    throw new Error('DocuSign envelope requires documentUrl and recipients');
  }

  const realEnvelope = await tryCreateRealEnvelope(documentUrl, recipients, returnUrl);
  if (realEnvelope) {
    return realEnvelope;
  }

  const envelopeId = crypto.randomUUID();

  // Development fallback when account token/account id are not configured.
  const signingUrl = `${returnUrl.replace(/\/$/, '')}/esign/docusign/return?envelopeId=${encodeURIComponent(envelopeId)}`;

  return {
    envelopeId,
    signingUrl,
    raw: { documentUrl, recipients },
  };
}

export async function handleWebhookNotification(body: any) {
  // Stub: parse DocuSign Connect notifications and return normalized events
  // Real implementation should verify signatures and update envelope status accordingly
  const events: Array<{ envelopeId: string; status: string; completedAt?: string; details?: any }> = [];

  try {
    // If we received a raw XML payload (DocuSign Connect), try to extract envelope id/status
    if (typeof body === 'string') {
      const xml = body as string;
      const envMatch = xml.match(/<EnvelopeID>([^<]+)<\/EnvelopeID>/i) || xml.match(/<EnvelopeId>([^<]+)<\/EnvelopeId>/i);
      const statusMatch = xml.match(/<Status>([^<]+)<\/Status>/i);
      const completedMatch = xml.match(/<CompletedDateTime>([^<]+)<\/CompletedDateTime>/i) || xml.match(/<CompletedAt>([^<]+)<\/CompletedAt>/i);
      if (envMatch) {
        events.push({ envelopeId: String(envMatch[1]), status: String((statusMatch && statusMatch[1]) || 'UNKNOWN'), completedAt: completedMatch ? completedMatch[1] : undefined, details: { raw: xml } });
      }
    } else if (body?.envelopeId) {
      events.push({ envelopeId: String(body.envelopeId), status: String(body?.status || 'UNKNOWN'), completedAt: body?.completedAt });
    } else if (Array.isArray(body?.envelopes)) {
      for (const e of body.envelopes) {
        events.push({ envelopeId: String(e.envelopeId || e.id), status: String(e.status || 'UNKNOWN'), completedAt: e.completedAt });
      }
    } else if (Array.isArray(body?.EnvelopeStatuses)) {
      for (const es of body.EnvelopeStatuses) {
        const id = es?.EnvelopeID || es?.EnvelopeId || es?.envelopeId || es?.id;
        const status = es?.Status || es?.status;
        const completed = es?.CompletedDateTime || es?.completedAt || es?.completedDate;
        if (id) events.push({ envelopeId: String(id), status: String(status || 'UNKNOWN'), completedAt: completed });
      }
    }
  } catch (err) {
    // swallow
  }

  return events;
}
