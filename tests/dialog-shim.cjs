'use strict';
/* Minimal dialog for VM tests. Native focus trap/layout are browser checks. */
module.exports=function dialogShim(elements){
  const events={},dialog={open:false,showModal(){this.open=true;},close(){this.open=false;events.close?.({});},addEventListener(name,fn){events[name]=fn;}};
  elements['kid-confirm']=dialog;
  for(const id of ['confirm-title','confirm-message','confirm-accept','confirm-cancel'])elements[id]={textContent:'',focus(){}};
  return {dialog,events};
};
