// Offline Function Calling adapter. No private order IDs or network writes.
(function(root) {
  "use strict";
  const cases = root.PACK.cases;
  const names = Object.keys(cases);
  const descriptions = {
    history: "按时间截点读取采购行关键事件",
    inspect: "检查多次登记、冲销和缺失记录，返回核查建议",
    draft: "依据可见事件生成待人工核对的协办草稿"
  };
  const schemas = Object.entries(descriptions).map(([name,description])=>({
    type:"function",function:{name,description,strict:true,parameters:{
      type:"object",additionalProperties:false,required:["line","step"],
      properties:{line:{type:"integer",minimum:1,maximum:names.length},
                  step:{type:"integer",minimum:1,maximum:Math.max(...Object.values(cases).map(c=>c.length))}}
    }}
  }));
  function review(events) {
    const count = label=>events.filter(e=>e[1]===label).length;
    const goods=count("收货登记"), invoices=count("收票登记");
    const reversals=count("收货冲销")+count("收票冲销");
    let status, advice;
    if (reversals) {
      status="转人工核对冲销";
      advice="请核对冲销对应的原凭证和后续补录。核清关联前暂停自动催单。";
    } else if (goods>1 || invoices>1) {
      status="逐笔核对批次";
      advice="请核对分批到货、分票及每批凭证号，避免把多次登记直接判成重复入账。";
    } else if (!goods || !invoices) {
      status="等待登记";
      advice="当前缺少"+[!goods?"收货":"",!invoices?"收票":""].filter(Boolean).join("、")+"记录。供应商开票与系统收票分别统计。";
    } else {
      status="收货和收票均有记录";
      advice="单次登记已齐。金额、数量及实际付款情况仍以原始单据为准。";
    }
    return {goods,invoices,reversals,status,advice};
  }
  function invoke(call) {
    if (!call || call.type!=="function" || !Object.hasOwn(descriptions,call.function?.name)) throw Error("工具未开放");
    const {name,arguments:raw}=call.function;
    if(typeof raw!=="string" || raw.length>300) throw Error("参数格式错误");
    const args=JSON.parse(raw);
    if (!args || Object.keys(args).sort().join()!=="line,step") throw Error("字段不匹配");
    const {line,step}=args;
    if (!Number.isInteger(line)||line<1||line>names.length) throw Error("样本不存在");
    const all=cases[names[line-1]];
    if (!Number.isInteger(step)||step<1||step>all.length) throw Error("时间截点越界");
    const events=all.slice(0,step).map(e=>[...e]);
    if(name==="history") return events;
    const check=review(events);
    if(name==="inspect") return check;
    return ["采购协办草稿  #"+line+" / "+step,"截至 "+events.at(-1)[0]+" UTC",check.status,
      "收货 "+check.goods+" 次，收票 "+check.invoices+" 次，冲销 "+check.reversals+" 次。",
      check.advice,"","可见凭据",...events.map(e=>e.join("  "))].join("\n");
  }
  function workflow(line,step){
    const trace=[];
    function run(name){
      const call={type:"function",function:{name,arguments:JSON.stringify({line,step})}};
      const output=invoke(call);
      trace.push({call,output});
      return output;
    }
    return {events:run("history"),result:run("inspect"),draft:run("draft"),trace};
  }
  root.Review={invoke,workflow,schemas};
})(globalThis);
