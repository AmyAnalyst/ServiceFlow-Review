// Synthetic timelines generated in memory. No event-log extracts.
(function(){
  const C="创建采购行", G="收货登记", S="供应商开票", I="收票登记", R="收货冲销", F="清账";
  function demo(...activities){
    return activities.map((label,i)=>["2030-01-"+String(i+1).padStart(2,"0")+" 09:00",label]);
  }
  globalThis.PACK={cases:{
    "单次匹配":demo(C,S,G,I,F),
    "冲销重核":demo(C,G,S,R,G,I,F),
    "多次收货":demo(C,G,G,S,I,G,G,S,I,F),
    "多次收票":demo(C,S,G,S,I,I,F)
  }};
})();
