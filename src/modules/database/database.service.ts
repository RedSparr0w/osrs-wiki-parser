import { createClient } from '@libsql/client';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/libsql';
import * as path from 'path';
import * as schema from './schema';

@Injectable()
export class DatabaseService implements OnModuleInit {
  private db: ReturnType<typeof drizzle<typeof schema>>;
  private client: ReturnType<typeof createClient>;

  constructor() {
    const dbPath = path.join(process.cwd(), process.env.DB_PATH as string);
    this.client = createClient({
      url: `file:/${dbPath}`,
    });

    this.db = drizzle(this.client, { schema });
    // Start creating required tables immediately to avoid startup races
    const createWikiPage = `
      CREATE TABLE IF NOT EXISTS wiki_page (
        id INTEGER NOT NULL PRIMARY KEY,
        aliases TEXT DEFAULT '[]',
        html TEXT,
        model TEXT,
        namespace INTEGER,
        parent_id INTEGER,
        revision_id INTEGER,
        full_revision_id INTEGER,
        text TEXT,
        timestamp INTEGER,
        title TEXT NOT NULL
      );
    `;

    const createPageTag = `
      CREATE TABLE IF NOT EXISTS page_tag (
        page_id INTEGER NOT NULL,
        tag TEXT NOT NULL,
        PRIMARY KEY (page_id, tag)
      );
    `;

    // Fire-and-forget table creation; onModuleInit remains as a fallback.
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    this.client.execute(createWikiPage).catch((e) => {
      // eslint-disable-next-line no-console
      console.error('Failed to create wiki_page table on constructor', e);
    });
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    this.client.execute(createPageTag).catch((e) => {
      // eslint-disable-next-line no-console
      console.error('Failed to create page_tag table on constructor', e);
    });
  }

  async onModuleInit() {
    const createWikiPage = `
      CREATE TABLE IF NOT EXISTS wiki_page (
        id INTEGER NOT NULL PRIMARY KEY,
        aliases TEXT DEFAULT '[]',
        html TEXT,
        model TEXT,
        namespace INTEGER,
        parent_id INTEGER,
        revision_id INTEGER,
        full_revision_id INTEGER,
        text TEXT,
        timestamp INTEGER,
        title TEXT NOT NULL
      );
    `;

    const createPageTag = `
      CREATE TABLE IF NOT EXISTS page_tag (
        page_id INTEGER NOT NULL,
        tag TEXT NOT NULL,
        PRIMARY KEY (page_id, tag)
      );
    `;

    const execSql = async (sql: string, name: string) => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore Execute may not be in the inferred type in some environments
        await this.client.execute(sql);
      } catch (err) {
        try {
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore
          await (this.db as any).execute?.(sql);
        } catch (e) {
          // eslint-disable-next-line no-console
          console.error(`Failed to ensure ${name} table exists`, e || err);
        }
      }
    };

    await execSql(createWikiPage, 'wiki_page');
    await execSql(createPageTag, 'page_tag');
  }

  getDb() {
    return this.db;
  }
}
