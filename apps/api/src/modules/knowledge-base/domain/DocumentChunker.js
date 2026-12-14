import crypto from 'node:crypto';

function createDeterministicUuid(seed) {
  const hash = crypto.createHash('sha256').update(seed).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `5${hash.slice(13, 16)}`,
    `8${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
}

function splitMarkdownSections(content) {
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const lines = normalized.split('\n');
  const sections = [];
  let currentHeading = null;
  let buffer = [];

  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      if (buffer.length > 0) {
        sections.push({
          section: currentHeading,
          text: buffer.join('\n').trim(),
        });
        buffer = [];
      }
      currentHeading = line.replace(/^##\s+/, '').trim();
      buffer.push(line);
    } else if (/^#\s+/.test(line) && !currentHeading && sections.length === 0) {
      currentHeading = line.replace(/^#\s+/, '').trim();
    } else {
      buffer.push(line);
    }
  }

  if (buffer.length > 0) {
    const remaining = buffer.join('\n').trim();
    if (remaining) {
      sections.push({
        section: currentHeading,
        text: remaining,
      });
    }
  }

  return sections;
}

function splitOversizedText(text, chunkSize, chunkOverlap) {
  if (text.length <= chunkSize) {
    return [text];
  }

  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const pieces = [];
  let current = '';

  for (const paragraph of paragraphs) {
    const candidate = current ? `${current}\n\n${paragraph}` : paragraph;

    if (candidate.length <= chunkSize) {
      current = candidate;
      continue;
    }

    if (current) {
      pieces.push(current);
      const overlapSlice =
        chunkOverlap > 0 ? current.slice(-chunkOverlap).trim() : '';
      current = overlapSlice ? `${overlapSlice}\n${paragraph}` : paragraph;
    } else {
      current = paragraph;
    }

    while (current.length > chunkSize) {
      pieces.push(current.slice(0, chunkSize).trim());
      const step = Math.max(1, chunkSize - chunkOverlap);
      current = current.slice(step).trim();
    }
  }

  if (current) {
    pieces.push(current);
  }

  return pieces;
}

export class DocumentChunker {
  constructor({ chunkSize = 550, chunkOverlap = 100 } = {}) {
    if (chunkSize <= 0) {
      throw new Error('DocumentChunker chunkSize must be greater than 0');
    }
    if (chunkOverlap < 0 || chunkOverlap >= chunkSize) {
      throw new Error('DocumentChunker chunkOverlap must be >= 0 and < chunkSize');
    }

    this.chunkSize = chunkSize;
    this.chunkOverlap = chunkOverlap;
  }

  chunkDocument(document) {
    const sections = splitMarkdownSections(document.content);
    const chunks = [];
    let chunkIndex = 0;

    for (const sectionEntry of sections) {
      const textBlocks = splitOversizedText(
        sectionEntry.text,
        this.chunkSize,
        this.chunkOverlap,
      );

      for (const block of textBlocks) {
        const contextualContent = document.title
          ? `[${document.title}]\n${block}`
          : block;

        chunks.push({
          id: createDeterministicUuid(`${document.source}:${chunkIndex}`),
          content: contextualContent,
          metadata: {
            source: document.source,
            title: document.title,
            category: document.category,
            section: sectionEntry.section ?? document.title,
            chunkIndex,
          },
        });

        chunkIndex += 1;
      }
    }

    return chunks;
  }

  chunkDocuments(documents) {
    return documents.flatMap((doc) => this.chunkDocument(doc));
  }
}
