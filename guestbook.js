const GB_PROJECT_URL='https://stvktcgcaxllpakokjor.supabase.co';
const GB_PUBLISHABLE_KEY='sb_publishable_e4fziI3LBHhfgtAhhdNTsA_htZLWX7T';
const GB_ENDPOINT=GB_PROJECT_URL.replace(/\/+$/,'')+'/rest/v1/guestbook';
const GB_PAGE_SIZE=1000;
const gbStatus=document.querySelector('#gb-status');

function showGuestbookError(error){
 console.error('Guestbook request failed:',error);
 gbStatus.textContent='टिप्पणी लोड वा पठाउन सकिएन। Supabase सेटिङ जाँचेर फेरि प्रयास गर्नुहोस्।';
}
async function fetchGuestbookPage(params,offset=0){
 const pageParams=new URLSearchParams(params);
 if(!pageParams.has('limit'))pageParams.set('limit',String(GB_PAGE_SIZE));
 const response=await fetch(GB_ENDPOINT+'?'+pageParams,{headers:{'apikey':GB_PUBLISHABLE_KEY,'Range-Unit':'items','Range':offset+'-'+(offset+GB_PAGE_SIZE-1)}});
 if(!response.ok)throw new Error('HTTP '+response.status+': '+(await response.text()).slice(0,200));
 const rows=await response.json();
 if(!Array.isArray(rows))throw new Error('Unexpected guestbook response');
 return rows;
}
async function fetchAllGuestbook(){
 const params=new URLSearchParams({select:'id,name,message,created_at',order:'id.asc'});
 const rows=[];
 for(let offset=0;;offset+=GB_PAGE_SIZE){
  const page=await fetchGuestbookPage(params,offset);
  rows.push(...page);
  if(page.length<GB_PAGE_SIZE)break;
 }
 const collator=new Intl.Collator('ne',{sensitivity:'base',numeric:true});
 return rows.sort((a,b)=>collator.compare(a.name,b.name)||a.created_at.localeCompare(b.created_at)||String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));
}
function renderGuestbook(rows,wall){
 wall.replaceChildren();
 rows.forEach(row=>{
  const note=document.createElement('article'),message=document.createElement('div'),name=document.createElement('small');
  note.className='note';message.textContent=row.message;name.textContent='— '+row.name;
  note.append(message,name);wall.appendChild(note);
 });
}
function downloadGuestbookBackup(rows,button){
 const backup=new Blob([JSON.stringify(rows,null,2)],{type:'application/json'});
 const link=document.createElement('a'),url=URL.createObjectURL(backup);
 link.href=url;link.download='guestbook-backup-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),0);
 gbStatus.textContent=rows.length?'सबै टिप्पणीहरूको ब्याकअप डाउनलोड भयो।':'डाउनलोड गरिएको ब्याकअपमा कुनै टिप्पणी छैन।';
 button.disabled=false;
}

const guestbookForm=document.querySelector('#gb');
if(guestbookForm){
 const wall=document.querySelector('#wall'),submitButton=document.querySelector('#gb-submit');
 async function loadRecentGuestbook(){
  gbStatus.textContent='टिप्पणी लोड हुँदैछ…';
  const params=new URLSearchParams({select:'id,name,message,created_at',order:'created_at.desc,id.desc',limit:'5'});
  const rows=await fetchGuestbookPage(params);
  renderGuestbook(rows,wall);
  gbStatus.textContent=rows.length?'पछिल्ला टिप्पणीहरू देखाइएका छन्।':'अहिलेसम्म कुनै टिप्पणी छैन।';
 }
 if(!GB_PROJECT_URL||!GB_PUBLISHABLE_KEY){
  guestbookForm.querySelectorAll('input,textarea,button').forEach(el=>el.disabled=true);
  gbStatus.textContent='साझा टिप्पणी सुरु गर्न Supabase सेटअप आवश्यक छ। README.txt मा निर्देशन हेर्नुहोस्।';
 }else{
  loadRecentGuestbook().catch(showGuestbookError);
  guestbookForm.onsubmit=async event=>{
   event.preventDefault();
   const name=document.querySelector('#nm').value.trim(),message=document.querySelector('#msg').value.trim();
   if(!name||!message)return;
   submitButton.disabled=true;gbStatus.textContent='टिप्पणी पठाइँदैछ…';
   try{
    const response=await fetch(GB_ENDPOINT,{method:'POST',headers:{'apikey':GB_PUBLISHABLE_KEY,'Content-Type':'application/json','Prefer':'return=minimal'},body:JSON.stringify({name,message})});
    if(!response.ok)throw new Error('HTTP '+response.status+': '+(await response.text()).slice(0,200));
    guestbookForm.reset();await loadRecentGuestbook();
   }catch(error){showGuestbookError(error)}
   finally{submitButton.disabled=false}
  };
 }
}

const allComments=document.querySelector('#all-comments'),exportButton=document.querySelector('#gb-export');
if(allComments){
 if(!GB_PROJECT_URL||!GB_PUBLISHABLE_KEY){
  exportButton.disabled=true;
  gbStatus.textContent='साझा टिप्पणी सुरु गर्न Supabase सेटअप आवश्यक छ। README.txt मा निर्देशन हेर्नुहोस्।';
 }else{
  async function loadAllGuestbook(){
   gbStatus.textContent='सबै टिप्पणी लोड हुँदैछन्…';
   const rows=await fetchAllGuestbook();
   renderGuestbook(rows,allComments);
   gbStatus.textContent=rows.length?'सबै टिप्पणी नामअनुसार देखाइएका छन्।':'अहिलेसम्म कुनै टिप्पणी छैन।';
   return rows;
  }
  loadAllGuestbook().catch(showGuestbookError);
  exportButton.onclick=async()=>{
   exportButton.disabled=true;gbStatus.textContent='ब्याकअप तयार हुँदैछ…';
   try{downloadGuestbookBackup(await fetchAllGuestbook(),exportButton)}
   catch(error){showGuestbookError(error);exportButton.disabled=false}
  };
 }
}
