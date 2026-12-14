import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from '../../../shared/errors/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_KNOWLEDGE_DATA_DIR = path.resolve(__dirname, '../data');

const SUPPORTED_EXTENSIONS = new Set(['.md', '.txt']);

function extractTitle(content, fallbackName) {
  const match = content.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : fallbackName;
}

export class FileSystemDocumentLoader {
  constructor({ dataDir = DEFAULT_KNOWLEDGE_DATA_DIR } = {}) {
    this.dataDir = dataDir;
  }

  async loadDocuments() {
    let entries;
    try {
      entries = await fs.readdir(this.dataDir, { withFileTypes: true });
    } catch {
      throw new AppError(`Knowledge base directory not accessible: ${this.dataDir}`, {
        statusCode: 500,
        code: 'KNOWLEDGE_DIR_UNAVAILABLE',
      });
    }

    const files = entries
      .filter(
        (entry) =>
          entry.isFile() &&
          SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLowerCase()),
      )
      .map((entry) => entry.name)
      .sort();

    const documents = [];

    for (const fileName of files) {
      const filePath = path.join(this.dataDir, fileName);
      const rawContent = await fs.readFile(filePath, 'utf8');
      const content = rawContent.trim();

      if (!content) {
        continue;
      }

      const category = path.basename(fileName, path.extname(fileName));

      documents.push({
        source: fileName,
        category,
        title: extractTitle(content, category),
        content,
      });
    }

    return documents;
  }
}
