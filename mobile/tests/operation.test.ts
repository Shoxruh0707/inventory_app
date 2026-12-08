import test from 'node:test';
import assert from 'node:assert/strict';
import {OperationGate, imageReferences, parseBoxComposition} from '../src/operation.ts';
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
  assert.throws(() => parseBoxComposition("38,39x0"), /sizeRange/);
  assert.throws(() => parseBoxComposition("38,,40"), /sizeRange/);
});
