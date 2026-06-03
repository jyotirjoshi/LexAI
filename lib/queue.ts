/**
 * In-memory document processing queue
 * Processes AI analysis asynchronously — prevents server choke on bulk uploads
 * Replace with BullMQ + Redis for production scale
 */

interface QueueJob {
  id: string;
  documentId: string;
  firmId: string;
  userId: string;
  text: string;
  status: 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';
  createdAt: Date;
  error?: string;
}

const jobs = new Map<string, QueueJob>();
let processing = false;

export function enqueueDocumentAnalysis(
  documentId: string,
  firmId: string,
  userId: string,
  text: string
): string {
  const id = `${documentId}-${Date.now()}`;
  jobs.set(id, { id, documentId, firmId, userId, text, status: 'PENDING', createdAt: new Date() });
  void processQueue();
  return id;
}

export function getJobStatus(jobId: string): QueueJob | null {
  return jobs.get(jobId) ?? null;
}

async function processQueue() {
  if (processing) return;
  processing = true;

  try {
    for (const [id, job] of Array.from(jobs)) {
      if (job.status !== 'PENDING') continue;

      job.status = 'PROCESSING';
      try {
        const { analyzeDocument } = await import('@/lib/anthropic');
        const prisma = (await import('@/lib/db')).default;

        const analysis = await analyzeDocument(job.text);

        await prisma.document.update({
          where: { id: job.documentId },
          data: {
            summary: analysis.summary,
            riskScore: analysis.riskScore,
            riskFactors: JSON.stringify(analysis.riskFactors),
            keyTerms: JSON.stringify(analysis.keyTerms),
            parties: JSON.stringify(analysis.parties),
          },
        });

        // Chunk and index
        const chunks = chunkText(job.text);
        if (chunks.length > 0) {
          await prisma.documentChunk.createMany({
            data: chunks.map((content, idx) => ({
              documentId: job.documentId,
              content,
              chunkIndex: idx,
            })),
            skipDuplicates: true,
          });
        }

        job.status = 'DONE';
      } catch (err) {
        job.status = 'FAILED';
        job.error = err instanceof Error ? err.message : 'Unknown error';
      }

      // Clean up old completed jobs (keep last 200)
      if (jobs.size > 200) {
        const sorted = Array.from(jobs.entries()).sort((a, b) => a[1].createdAt.getTime() - b[1].createdAt.getTime());
        for (const [key] of sorted.slice(0, jobs.size - 200)) {
          jobs.delete(key);
        }
      }
    }
  } finally {
    processing = false;
  }
}

function chunkText(text: string, size = 600): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length && chunks.length < 500; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}
