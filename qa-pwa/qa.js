// Only copied to the standalone QA build. This adapter has no remote credentials.
(() => {
  const id = n => "00000000-0000-4000-8000-"+String(n).padStart(12,"0");
  const uid=id(1), now=new Date().toISOString(), day=new Date().toLocaleDateString("sv-SE");
  const user={id:uid,email:"teste@example.invalid",role:"authenticated",aud:"authenticated",app_metadata:{},user_metadata:{full_name:"Equipe QA"},created_at:now};
  const sessionKey="sb-vizzuqa-auth-token";
  localStorage.setItem(sessionKey,JSON.stringify({user,access_token:"synthetic-only",refresh_token:"synthetic-only",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+86400}));
  if(location.pathname.length>1&&location.pathname.endsWith("/"))history.replaceState(null,"",location.pathname.slice(0,-1)+location.search+location.hash);
  if(["/login","/signup","/"].includes(location.pathname))location.replace("/teste.html");
  const row=n=>({id:id(n),created_at:now,updated_at:now,user_id:uid});
  const contact={completed:0,last_visit:null,upcoming:null,purchases:0,spent:0,last_purchase:null,unbilled:0,vip:false,phone:null,email:null,preferences:null,birth_date:null,notes:null,follow_up:null};
  const key="vizzu:qa-local-v1";
  const db=JSON.parse(localStorage.getItem(key)||"null")||{
    clients:["Ana Exemplo","Bruno Teste","Clara Modelo","Davi Simulado"].map((name,i)=>({...row(10+i),...contact,name,vip:i===0})),
    appointments:[9,14,17].map((h,i)=>({...row(50+i),appointment_date:day,appointment_time:h.toString().padStart(2,"0")+":00:00",client_id:id(10+i),service_id:id(20+i),barbeiro_id:id(30),status:"confirmed",booking_source:"balcao"})),
    services:["Corte clássico","Barba","Corte e barba"].map((name,i)=>({...row(20+i),name,price:[60,35,90][i],duration:30,duration_minutes:30,active:true})),
    profiles:[{...row(30),display_name:"Alex Teste",full_name:"Alex Teste",role:"barbeiro",active:true}],
    barbershop_settings:[{...row(40),company_name:"Estúdio QA",onboarding_completed:true,primary_color_hex:"#17558c",secondary_color_hex:"#172044",working_hours:{}}],
    platform_subscriptions:[{...row(2),status:"active",plan_type:"premium",payment_status:"paid",start_date:day,end_date:null}],
    user_roles:[{...row(3),role:"admin",profile_id:null,barbershop_user_id:null}]
  };
  const persist=()=>localStorage.setItem(key,JSON.stringify(db));
  const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json",...headers}});
  const unsupported=()=>json({message:"Ação indisponível na versão de teste local."},400);
  const original=window.fetch.bind(window);
  window.fetch=async(input,opts={})=>{
    const url=new URL(input.url||input,location.href);
    if(url.origin===location.origin)return original(input,opts);
    if(url.origin!=="https://vizzuqa.invalid")return unsupported();
    const path=url.pathname, table=path.split("/").pop();
    if(path==="/auth/v1/user")return json(user);
    if(path==="/auth/v1/logout")return new Response(null,{status:204});
    if(!path.startsWith("/rest/v1/"))return unsupported();
    const method=opts.method||input.method||"GET", headers=new Headers(opts.headers||input.headers);
    const args=typeof opts.body==="string"?JSON.parse(opts.body):{};
    if(table==="save_customer_crm"){
      const item=db.clients.find(x=>x.id===args.p_id)||{...row(0),...contact,id:crypto.randomUUID()};
      Object.assign(item,{name:args.p_name,phone:args.p_phone,email:args.p_email,birth_date:args.p_birth,preferences:args.p_preferences,notes:args.p_notes,vip:args.p_vip,follow_up:args.p_follow_up,updated_at:new Date().toISOString()});
      if(!db.clients.includes(item))db.clients.push(item);
      persist();return json(item.id);
    }
    if(table==="save_business_appointments_with_source"){
      const appointments=args._appointment_dates.map(date=>{
        const item=db.appointments.find(x=>x.id===args._appointment_id)||{...row(0),id:crypto.randomUUID(),status:"confirmed"};
        Object.assign(item,{client_id:args._client_id,service_id:args._service_ids[0],barbeiro_id:args._barber_id,appointment_date:date,appointment_time:args._appointment_time,notes:args._notes});
        if(!db.appointments.includes(item))db.appointments.push(item);
        return item;
      });
      persist();return json({appointments});
    }
    if(path.includes("/rpc/"))return unsupported();
    let rows=[...(db[table==="crm_directory"?"clients":table]||[])];
    for(const [name,expr] of url.searchParams){
      const [op,...parts]=expr.split("."),v=parts.join(".");
      if(["select","limit","order","offset","or","and"].includes(name))continue;
      rows=rows.filter(r=>{
        const val=String(r[name]);
        switch(op){
          case "eq": return val===v;
          case "neq": return val!==v;
          case "in": return v.slice(1,-1).split(",").includes(val);
          case "gte":return val>=v;
          case "lte":return val<=v;
          case "lt":return val<v;
          case "gt":return val>v;
          default:return true;
        }
      });
    }
    if(method==="PATCH"&&table==="appointments"){rows.forEach(r=>Object.assign(r,args));persist()}
    else if(!["GET","HEAD"].includes(method))return unsupported();
    if(table==="appointments")rows=rows.map(r=>{
      const services=db.services.find(s=>s.id===r.service_id);
      return {...r,services,clients:db.clients.find(c=>c.id===r.client_id),total_price:services?.price||0};
    });
    const total=rows.length, offset=Number(url.searchParams.get("offset"));
    rows=rows.slice(offset,offset+Number(url.searchParams.get("limit")||500));
    const single=headers.get("accept")?.includes("vnd.pgrst.object");
    return json(single?rows[0]||null:rows,200,{"content-range":"*/"+total});
  };
  document.addEventListener("click",e=>{
    const a=e.target.closest("a[href]");
    if(a&&a.origin!==location.origin)e.preventDefault();
  },true);
  document.addEventListener("DOMContentLoaded",()=>{
    const style=document.createElement("style");
    style.textContent='.vz-bar>div:first-child:after{content:"QA";font:700 10px system-ui;color:white;padding:3px 5px;background:#ffffff26;border-radius:5px}@media(max-width:365px){.vz-bar>div:first-child:after{display:none}}';
    document.head.append(style);
  });
})();
