function a(e,t=new Date){return e?e.status==="active"&&e.end_date&&new Date(e.end_date).getTime()<=t.getTime()?"expired":e.status:null}export{a as g};
