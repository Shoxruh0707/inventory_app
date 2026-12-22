import test from 'node:test';
import assert from 'node:assert/strict';
import {OperationGate, boxSalePrices, imageReferences, parseBoxComposition} from '../src/operation.ts';
test('a pending mutation stays locked across screen replacement',()=>{
 const gate=new OperationGate();
 const saleScreen=()=>gate.acquire();
 const reopenedScreen=()=>gate.acquire();
 assert.equal(saleScreen(),true);
 assert.equal(reopenedScreen(),false);
 gate.release();
 assert.equal(reopenedScreen(),true);
});

test("operation locks are isolated by key and reject duplicate submit", () => {
  const gate = new OperationGate();
  assert.equal(gate.acquire("product:17"), true);
  assert.equal(gate.acquire("product:17"), false);
  assert.equal(gate.acquire("sale:17"), true);
  gate.release("product:17");
  assert.equal(gate.acquire("product:17"), true);
});

test("image references preserve retained and temporary order including empty", () => {
  assert.deepEqual(
    imageReferences([
      { id: 9, path: "/uploads/old.jpg" },
      { tempId: "tmp-b", path: "/uploads/tmp.jpg", data: "secret" },
      { id: 4, path: "/uploads/second.jpg" },
    ]),
    [{ id: 9 }, { tempId: "tmp-b" }, { id: 4 }],
  );
  assert.deepEqual(imageReferences([]), []);
});

test("box composition expands multiplicities and rejects invalid ranges", () => {
  assert.deepEqual(parseBoxComposition("38,39x2,40"), ["38", "39", "39", "40"]);
  assert.deepEqual(parseBoxComposition("38-40x2"), ["38", "38", "39", "39", "40", "40"]);
  assert.throws(() => parseBoxComposition("38,39x0"), /sizeRange/);
  assert.throws(() => parseBoxComposition("38,,40"), /sizeRange/);
  assert.throws(() => parseBoxComposition("40-38"), /sizeRange/);
});

test("box prices follow the selected composition and the last edited field", () => {
  const pairCount = parseBoxComposition("38,39x2,40").length;
  assert.deepEqual(boxSalePrices("pair", "", pairCount), { pairPrice: "", boxPrice: "" });
  assert.deepEqual(boxSalePrices("pair", "250000", 0), { pairPrice: "250000", boxPrice: "" });
  assert.deepEqual(boxSalePrices("pair", "250000", pairCount), { pairPrice: "250000", boxPrice: "1000000" });
  assert.deepEqual(boxSalePrices("pair", "250000", 6), { pairPrice: "250000", boxPrice: "1500000" });
  assert.deepEqual(boxSalePrices("box", "800000", pairCount), { pairPrice: "200000", boxPrice: "800000" });
  assert.deepEqual(boxSalePrices("box", "", pairCount), { pairPrice: "", boxPrice: "" });
});
