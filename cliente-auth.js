(async()=>{
 const $=id=>document.getElementById(id), status=$('status'), page=document.body.dataset.page;
 const cfg=window.tonicoDeliveryConfig;
 if(!cfg?.url||!cfg.publicKey||!window.supabase){status.textContent='Serviço indisponível. Tente novamente.';document.querySelectorAll('button').forEach(b=>b.disabled=true);return;}
 const client=window.supabase.createClient(cfg.url,cfg.publicKey);
 const msg=t=>status.textContent=t;
 if(page==='minha-conta'){
  const {data,error}=await client.auth.getUser();
  if(error||!data.user){location.replace('/login');return;}
  const u=data.user; $('nome').textContent=u.user_metadata?.nome||'Olá!';$('email').textContent=u.email||'';$('telefone').textContent=u.user_metadata?.telefone||'';$('perfil').hidden=false;
  $('sair').onclick=async()=>{const {error}=await client.auth.signOut();if(error)msg('Não foi possível sair. Tente novamente.');else location.replace('/login');};return;
 }
 const form=$('solicitar'), verify=$('verificar');let email='';
 form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;msg('Enviando código…');email=form.elements.email.value.trim();const cadastro=page==='cadastro';
 try{const options={shouldCreateUser:cadastro};if(cadastro)options.data={nome:form.elements.nome.value.trim(),telefone:form.elements.telefone.value.trim(),privacidade_aceita:true};const {error}=await client.auth.signInWithOtp({email,options});if(error)throw error;form.hidden=true;verify.hidden=false;msg('Se o endereço estiver habilitado, você receberá um código. Confira também o spam.');verify.elements.codigo.focus();}catch{msg('Não foi possível enviar o código. Confira o e-mail e tente novamente mais tarde.');}finally{b.disabled=false;}};
 verify.onsubmit=async e=>{e.preventDefault();const b=verify.querySelector('button');b.disabled=true;try{const {error}=await client.auth.verifyOtp({email,token:verify.elements.codigo.value.trim(),type:'email'});if(error)throw error;location.replace('/minha-conta');}catch{msg('Código inválido ou expirado. Confira ou solicite outro.');}finally{b.disabled=false;}};
 $('voltar').onclick=()=>{verify.reset();verify.hidden=true;form.hidden=false;msg('');};
})();
