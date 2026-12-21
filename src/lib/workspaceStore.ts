import type {
  WorkspaceRecord,
  WorkspaceRecordKind,
} from "../types.ts";

const DATABASE_NAME = "mybuddy-local-workspace";
const DATABASE_VERSION = 1;
const RECORDS_STORE = "records";
const OWNER_KIND_INDEX = "owner-kind";

let databasePromise: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("This browser does not support persistent workspace storage."),
    );
  }
  if (databasePromise) return databasePromise;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(RECORDS_STORE)) {
        const store = database.createObjectStore(RECORDS_STORE, {
          keyPath: "id",
        });
        store.createIndex(OWNER_KIND_INDEX, ["ownerId", "kind"]);
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("Could not open workspace storage."));
    };
    request.onblocked = () => {
      reject(new Error("Workspace storage is blocked by another open tab."));
    };
  }).catch((error: unknown) => {
    databasePromise = undefined;
    throw error;
  });

  databasePromise = opening;
  return opening;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      reject(request.error ?? new Error("Workspace storage request failed."));
    };
  });
}

export function createWorkspaceRecordId(): string {
  return crypto.randomUUID();
}

export async function listWorkspaceRecords<T extends WorkspaceRecord>(
  ownerId: string,
  kind: WorkspaceRecordKind,
): Promise<T[]> {
  if (!ownerId) throw new Error("A signed-in user is required.");
  const database = await openDatabase();
  const transaction = database.transaction(RECORDS_STORE, "readonly");
  const index = transaction.objectStore(RECORDS_STORE).index(OWNER_KIND_INDEX);
  const range = IDBKeyRange.only([ownerId, kind]);
  return requestResult(index.getAll(range)) as Promise<T[]>;
}

export async function getWorkspaceRecord<T extends WorkspaceRecord>(
  ownerId: string,
  kind: WorkspaceRecordKind,
  id: string,
): Promise<T | null> {
  if (!ownerId) throw new Error("A signed-in user is required.");
  const database = await openDatabase();
  const transaction = database.transaction(RECORDS_STORE, "readonly");
  const record = await requestResult(
    transaction.objectStore(RECORDS_STORE).get(id),
  ) as T | undefined;
  return record?.ownerId === ownerId && record.kind === kind ? record : null;
}

export async function saveWorkspaceRecords(
  ownerId: string,
  records: readonly WorkspaceRecord[],
): Promise<void> {
  if (!ownerId) throw new Error("A signed-in user is required.");
  if (records.some((record) => record.ownerId !== ownerId)) {
    throw new Error("Workspace records cannot cross user boundaries.");
  }
  if (records.length === 0) return;

  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(RECORDS_STORE, "readwrite");
    const store = transaction.objectStore(RECORDS_STORE);
    let ownershipError: Error | undefined;
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => {
      reject(
        ownershipError ??
          transaction.error ??
          new Error("Could not save workspace data."),
      );
    };
    transaction.onabort = () => {
      reject(
        ownershipError ??
          transaction.error ??
          new Error("Workspace save was aborted."),
      );
    };
    for (const record of records) {
      const request = store.get(record.id);
      request.onsuccess = () => {
        const existing = request.result as WorkspaceRecord | undefined;
        if (
          existing &&
          (existing.ownerId !== ownerId || existing.kind !== record.kind)
        ) {
          ownershipError = new Error(
            "A workspace record cannot be overwritten across user or record boundaries.",
          );
          transaction.abort();
          return;
        }
        try {
          store.put(record);
        } catch (error) {
          ownershipError = error instanceof Error
            ? error
            : new Error("Could not encode workspace data.");
          transaction.abort();
        }
      };
    }
  });
}

export async function deleteWorkspaceRecord(
  ownerId: string,
  kind: WorkspaceRecordKind,
  id: string,
): Promise<boolean> {
  if (!ownerId) throw new Error("A signed-in user is required.");
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(RECORDS_STORE, "readwrite");
    const store = transaction.objectStore(RECORDS_STORE);
    let deleted = false;
    const request = store.get(id);
    request.onsuccess = () => {
      const record = request.result as WorkspaceRecord | undefined;
      if (record?.ownerId === ownerId && record.kind === kind) {
        store.delete(id);
        deleted = true;
      }
    };
    transaction.oncomplete = () => resolve(deleted);
    transaction.onerror = () => {
      reject(transaction.error ?? new Error("Could not delete workspace data."));
    };
    transaction.onabort = () => {
      reject(transaction.error ?? new Error("Workspace deletion was aborted."));
    };
  });
}
