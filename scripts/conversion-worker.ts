import { connectToDatabase } from '../src/server/db';
import { Product } from '../src/server/models';
import { convertDocumentUploadToImageAttachments, isConvertibleDocument } from '../src/server/conversion';
import { deleteUploadByUrl } from '../src/server/uploads';

const POLL_INTERVAL_MS = Number(process.env.CONVERSION_POLL_INTERVAL_MS || '60000');

let running = false;

function isManagedUploadUrl(value: string) {
  return value.startsWith('/uploads/') || value.startsWith('/api/uploads/file/');
}

function toAttachmentObject(attachment: unknown) {
  if (attachment && typeof attachment === 'object' && 'toObject' in attachment) {
    const candidate = attachment as { toObject?: () => Record<string, unknown> };
    if (typeof candidate.toObject === 'function') {
      return candidate.toObject();
    }
  }

  return attachment as Record<string, unknown>;
}

async function processConversions() {
  if (running) {
    return;
  }

  running = true;

  try {
    await connectToDatabase();
    const products = await Product.find({
      attachments: {
        $elemMatch: {
          url: { $regex: /\.(pdf|ppt|pptx)$/i },
        },
      },
    }).limit(25);

    for (const product of products) {
      let changed = false;
      const sourceUrlsToDelete: string[] = [];
      const nextAttachments: Array<Record<string, unknown>> = [];
      let nextImageUrl = product.image_url || null;

      for (const rawAttachment of product.attachments || []) {
        const attachment = toAttachmentObject(rawAttachment);
        const attachmentUrl = String(attachment.url || '');

        if (!isManagedUploadUrl(attachmentUrl) || !isConvertibleDocument(attachmentUrl)) {
          nextAttachments.push(attachment);
          continue;
        }

        try {
          const converted = await convertDocumentUploadToImageAttachments({
            sourceUrl: attachmentUrl,
            sourceName: String(attachment.source_name || attachment.name || 'document.pdf'),
            size: typeof attachment.size === 'number' ? attachment.size : null,
            uploadedAt: typeof attachment.uploaded_at === 'string' ? attachment.uploaded_at : null,
          });

          if (!nextImageUrl && converted[0]?.thumbnail_url) {
            nextImageUrl = converted[0].thumbnail_url;
          }

          nextAttachments.push(...converted);
          sourceUrlsToDelete.push(attachmentUrl);
          changed = true;
        } catch (error) {
          console.error(`Failed to convert attachment ${attachmentUrl}:`, error);
          nextAttachments.push({
            ...attachment,
            status: 'failed',
            converted_at: null,
          });
          changed = true;
        }
      }

      if (!changed) {
        continue;
      }

      product.set('attachments', nextAttachments);
      product.image_url = nextImageUrl;
      product.updated_at = new Date();
      await product.save();

      await Promise.all(
        sourceUrlsToDelete.map((url) => deleteUploadByUrl(url, 'http://localhost').catch(() => undefined))
      );
    }
  } catch (error) {
    console.error('Conversion worker cycle failed:', error);
  } finally {
    running = false;
  }
}

await processConversions();
setInterval(processConversions, POLL_INTERVAL_MS);
