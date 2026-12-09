import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { BSON, type Db, type Document } from "mongodb";

/**
 * A backup is the whole database in one encrypted file:
 *   "JXBK1" | IV (12 bytes) | auth tag (16 bytes) | AES-256-GCM ciphertext of gzip(NDJSON lines `{ collection, document }`)
 * Documents are canonical Extended JSON, so ObjectIds, dates and decimals survive the round trip. GCM is
 * authenticated: a wrong key or a single altered byte is detected on decryption, never restored silently.
 * It holds personal data (accounts, password hashes, messages…), which is why it is always encrypted.
 */

const MAGIC = Buffer.from("JXBK1");
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

/** Reads the 32-byte key from its 64-hex-character form (openssl rand -hex 32). */
const parseKey = (hexKey: string) => {
  const key = Buffer.from(hexKey, "hex");
  if (key.length !== 32) throw new Error("The backup key must be 64 hexadecimal characters (openssl rand -hex 32)");
  return key;
};

export const encryptArchive = (plain: Buffer, hexKey: string) => {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", parseKey(hexKey), iv);
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), ciphertext]);
};

/** @throws when the file is not a backup, the key is wrong or the file was altered. */
export const decryptArchive = (encrypted: Buffer, hexKey: string) => {
  if (!encrypted.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("This file is not a JSXpress backup");
  const iv = encrypted.subarray(MAGIC.length, MAGIC.length + IV_LENGTH);
  const tag = encrypted.subarray(MAGIC.length + IV_LENGTH, MAGIC.length + IV_LENGTH + TAG_LENGTH);
  const decipher = createDecipheriv("aes-256-gcm", parseKey(hexKey), iv);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(encrypted.subarray(MAGIC.length + IV_LENGTH + TAG_LENGTH)), decipher.final()]);
  } catch {
    throw new Error("Cannot decrypt the backup: wrong key or corrupted file");
  }
};

/** Every document of every collection, as gzipped NDJSON. Held in memory: fine for a showcase site's database. */
export const exportDatabase = async (db: Db) => {
  const lines: string[] = [];
  // Collections only: a view is a query over another collection, whose documents are already in the backup
  for (const { name } of await db.listCollections({ type: "collection" }, { nameOnly: true }).toArray()) {
    if (name.startsWith("system.")) continue;
    for await (const document of db.collection(name).find()) {
      lines.push(BSON.EJSON.stringify({ collection: name, document }, { relaxed: false }));
    }
  }
  return { archive: gzipSync(lines.join("\n")), documentCount: lines.length };
};

export const createEncryptedBackup = async (db: Db, hexKey: string) => {
  const { archive, documentCount } = await exportDatabase(db);
  return { encrypted: encryptArchive(archive, hexKey), documentCount };
};

/** The documents of a backup, by collection. Decrypting is all it takes to check a key and a file. */
export const readArchive = (encrypted: Buffer, hexKey: string) => {
  const byCollection = new Map<string, Document[]>();
  for (const line of gunzipSync(decryptArchive(encrypted, hexKey)).toString("utf8").split("\n")) {
    if (!line) continue;
    const { collection, document } = BSON.EJSON.parse(line, { relaxed: false }) as { collection: string; document: Document };
    const documents = byCollection.get(collection) ?? [];
    documents.push(document);
    byCollection.set(collection, documents);
  }
  return byCollection;
};

/**
 * Puts a backup back into the database, keeping every _id.
 * Without `replace`, it refuses to touch a collection that already holds documents. With it, each collection of the
 * backup is emptied first; collections the backup does not know are left alone.
 * @returns Number of documents restored per collection.
 */
export const restoreArchive = async (db: Db, encrypted: Buffer, hexKey: string, { replace = false } = {}) => {
  const byCollection = readArchive(encrypted, hexKey);

  if (!replace) {
    for (const name of byCollection.keys()) {
      if ((await db.collection(name).estimatedDocumentCount()) > 0) {
        throw new Error(`Collection "${name}" is not empty: restore into an empty database, or pass --replace`);
      }
    }
  }

  const restored: Record<string, number> = {};
  for (const [name, documents] of byCollection) {
    if (replace) await db.collection(name).deleteMany({});
    await db.collection(name).insertMany(documents, { ordered: false });
    restored[name] = documents.length;
  }
  return restored;
};
