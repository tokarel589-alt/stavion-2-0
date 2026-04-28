import { describe, expect, it } from "vitest";
import type { Firestore } from "firebase-admin/firestore";
import { deleteDocumentsByQuery } from "../src/firestoreDeleteByQuery.js";

type FakeDocRef = { id: string };

function makeDb(deletedPaths: string[]) {
  return {
    batch() {
      return {
        delete(ref: FakeDocRef) {
          deletedPaths.push(ref.id);
        },
        commit: async () => {}
      };
    }
  } as unknown as Firestore;
}

function makeQuerySequence(snaps: Array<{ empty: boolean; docs: FakeDocRef[] }>) {
  let i = 0;
  return {
    limit(_batchSize: number) {
      return {
        async get() {
          const chunk = snaps[i++] ?? { empty: true, docs: [] };
          const docs = chunk.docs.map((d) => ({
            ref: { id: d.id }
          }));
          return {
            empty: chunk.empty,
            docs,
            size: docs.length
          };
        }
      };
    }
  };
}

describe("deleteDocumentsByQuery", () => {
  it("returns 0 when the first snapshot is empty", async () => {
    const deleted: string[] = [];
    const query = makeQuerySequence([{ empty: true, docs: [] }]);

    await expect(deleteDocumentsByQuery(makeDb(deleted), query as never, 50)).resolves.toBe(0);
    expect(deleted).toEqual([]);
  });

  it("deletes one batch and stops when fewer than batchSize remain", async () => {
    const deleted: string[] = [];
    const query = makeQuerySequence([{ empty: false, docs: [{ id: "a" }, { id: "b" }] }]);

    await expect(deleteDocumentsByQuery(makeDb(deleted), query as never, 50)).resolves.toBe(2);
    expect(deleted).toEqual(["a", "b"]);
  });

  it("loops until an empty snapshot", async () => {
    const deleted: string[] = [];
    const query = makeQuerySequence([
      { empty: false, docs: [{ id: "1" }] },
      { empty: false, docs: [{ id: "2" }] },
      { empty: false, docs: [{ id: "3" }] },
      { empty: true, docs: [] }
    ]);

    await expect(deleteDocumentsByQuery(makeDb(deleted), query as never, 1)).resolves.toBe(3);
    expect(deleted).toEqual(["1", "2", "3"]);
  });
});
