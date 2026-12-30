"use strict";
const test=require("node:test"), assert=require("node:assert/strict");
require("./sample.js");
require("./tools.js");
const {invoke,workflow,schemas}=Review;
const call=(name,args)=>({type:"function",function:{name,arguments:JSON.stringify(args)}});
test("核对合成示例字段",()=>{
  assert.deepEqual(Object.keys(PACK.cases),["单次匹配","冲销重核","多次收货","多次收票"]);
  for (const rows of Object.values(PACK.cases)) {
    for(const [i,row] of rows.entries()){
      assert.equal(row.length,2);
      assert.match(row[0],/^\d{4}-\d\d-\d\d \d\d:\d\d$/);
      assert.match(row[1],/^(创建采购行|供应商开票|收货登记|收票登记|收货冲销|收票冲销|清账|解除付款冻结)$/);
      if(i) assert.ok(row[0]>=rows[i-1][0]);
    }
  }
});
test("逐步回放四个样本，草稿只含当时可见的凭据",()=>{
  let total=0;
  for(const [i,rows] of Object.values(PACK.cases).entries()){
    for(let step=1;step<=rows.length;step++){
      const {events,result,draft,trace}=workflow(i+1,step);
      assert.deepEqual(events,rows.slice(0,step));
      assert.deepEqual(draft.split("可见凭据\n")[1].split("\n"),events.map(e=>e.join("  ")));
      assert.ok(draft.includes(result.status));
      assert.deepEqual(trace.map(t=>t.call.function.name),schemas.map(s=>s.function.name));
      for(const t of trace) assert.deepEqual(t.output,invoke(t.call));
      total++;
    }
  }
  assert.equal(total,29);
});
test("供应商开票和系统收票分开计数",()=>{
  assert.equal(workflow(1,2).result.invoices,0);
  assert.equal(workflow(1,3).result.status,"等待登记");
  assert.equal(workflow(1,4).result.status,"收货和收票均有记录");
});
test("冲销后的重新登记仍需核对原凭证",()=>{
  assert.equal(workflow(2,3).result.reversals,0);
  for(const n of [4,5,6,7]) assert.equal(workflow(2,n).result.status,"转人工核对冲销");
});
test("多次收货与多次收票均触发批次核对",()=>{
  assert.equal(workflow(3,7).result.status,"逐笔核对批次");
  assert.equal(workflow(4,6).result.status,"逐笔核对批次");
});
test("拒绝越界、额外参数、未知工具和非法 JSON",()=>{
  for(const args of [{line:0,step:1},{line:1,step:6},{line:1,step:0},{line:1,step:1.1},
    {line:"2",step:2},{line:1,step:1,override:true},{}])assert.throws(()=>invoke(call("inspect",args)));
  for(const name of ["pay","constructor","__proto__"])assert.throws(()=>invoke(call(name,{line:1,step:1})));
  assert.throws(()=>invoke({type:"function",function:{name:"draft",arguments:"{"}}));
});
