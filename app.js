import {agents,newSession,startSession,turn,endSession,missing} from "./engine.js";
import {chooseVoice,selectableVoices,voiceGender,voiceId,speechRate} from "./voice.js";
const el=id=>document.getElementById(id);
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let state=newSession(document.body.dataset.agentTheme), recognition=null, speaking=false,listening=false,busy=false,sampleRunning=false,startedAt=0,elapsed=0,epoch=0,aiEnabled=false;
const voicePreference={sales:"",reception:""};
const synth=window.speechSynthesis;
let finishSpeech=null;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const controls=()=>{
 el("start").disabled=state.active||sampleRunning||busy;
 el("mic").disabled=!state.active||!Recognition||busy||sampleRunning||speaking||listening;
 el("end").disabled=!state.active&&!sampleRunning;
 el("message").disabled=!state.active||busy||sampleRunning;
 el("send").disabled=el("message").disabled;
 el("script").disabled=state.active||sampleRunning||busy;
 el("export").disabled=state.messages.length===0;
 el("orb").classList.toggle("speaking",speaking||listening);
 el("voiceState").textContent=listening?"Listening…":speaking?"Agent speaking…":busy?"Processing reply…":state.active?"Waiting for your reply":state.messages.length?"Call complete":"Ready to start a conversation";
 el("statusDot").classList.toggle("active",state.active);
 el("preview").disabled=!synth||state.active||speaking||sampleRunning||busy;
};
function stopSpeech(){
 finishSpeech?.();
 synth?.cancel();
}
function stopSound(){
 stopSpeech();
 const mic=recognition;
 recognition=null;
 listening=false;
 if(mic){try{mic.abort()}catch{}}
}
function highlight(node,text,values){
 const found=values.filter(Boolean).map(v=>v.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).sort((x,y)=>y.length-x.length);
 if(!found.length){node.append(text);return}
 text.split(new RegExp("(?<![\\p{L}\\p{N}])("+found.join("|")+")(?![\\p{L}\\p{N}])","iu")).forEach((part,i)=>{if(i%2){const m=document.createElement("mark");m.textContent=part;node.append(m)}else node.append(part)});
}
function render(){
 const agent=agents[state.agent];
 document.body.dataset.agentTheme=state.agent;
 document.querySelector('meta[name="theme-color"]').content=state.agent==="sales"?"#ffb000":"#00798c";
 el("line").textContent=state.messages.at(-1)?.text||"Start a call and I’ll ask the questions.";
 el("callTitle").textContent=agent.name;
 el("scenario").textContent=agent.scenario;
 el("status").textContent=state.active?"In call":state.messages.length?"Ended":"Ready";
 document.querySelectorAll("[data-agent]").forEach(b=>{const sel=b.dataset.agent===state.agent;b.classList.toggle("selected",sel);b.setAttribute("aria-pressed",String(sel))});
 const log=el("transcript");log.replaceChildren();
 for(const m of state.messages){const d=document.createElement("div");d.className="bubble "+m.role;const r=document.createElement("span");r.textContent=m.role==="agent"?agent.name:"You";d.append(r);if(m.role==="user")highlight(d,m.text,Object.values(state.fields));else d.append(m.text);log.append(d)}log.scrollTop=log.scrollHeight;
 const container=el("fields");container.replaceChildren();
 for(const [key,label] of agent.fields){const d=document.createElement("div");d.className="field"+(state.fields[key]?"":" emptyfield");const l=document.createElement("span");l.textContent=label;const v=document.createElement("strong");v.textContent=state.fields[key]||"Pending";d.append(l,v);container.append(d)}
 const count=Object.keys(state.fields).length;el("progress").textContent=count+" / "+agent.fields.length;el("bar").style.width=(count/agent.fields.length*100)+"%";
 el("disposition").textContent=state.status==="Ready"?"Not started":state.status;
 const examples=el("examples");examples.replaceChildren();
 for(const v of agent.examples){const b=document.createElement("button");b.textContent=v;b.disabled=!state.active||busy||sampleRunning;b.onclick=()=>submit(v);examples.append(b)}
 controls();
}
function refreshVoices(){
 const select=el("voiceChoice"),target=state.agent==="reception"?"male":"female",available=synth?.getVoices()||[];
 select.replaceChildren();
 const auto=document.createElement("option");auto.value="";auto.textContent="Auto-selected "+target;select.append(auto);
 for(const v of selectableVoices(available,state.agent)){const option=document.createElement("option");option.value=voiceId(v);option.textContent=v.name+" ("+v.lang+")"+(voiceGender(v)==="unknown"?" · gender unlisted":"");select.append(option)}
 const saved=voicePreference[state.agent];
 select.value=Array.from(select.options).some(o=>o.value===saved)?saved:"";
 const selected=chooseVoice(available,state.agent,select.value);
 if(!synth){el("voiceInfo").textContent="Speech playback is unavailable in this browser."}
 else if(selected){el("voiceInfo").textContent=selected.name+(voiceGender(selected)==="unknown"?" · manually selected; use the preview to verify.":" · "+target+" voice")}
 else{el("voiceInfo").textContent="No identifiable "+target+" English voice found. Select an unlisted voice manually or install one in your device settings."}
}
function speak(text, {preview=false}={}){
 if((!preview&&!el("voice").checked)||!synth)return Promise.resolve();
 const agent=state.agent;
 const selected=chooseVoice(synth.getVoices(),agent,voicePreference[agent]);
 if(!selected){refreshVoices();el("voiceInfo").textContent="No matching "+(agent==="reception"?"male":"female")+" voice available. Please select or install one; transcript remains available.";return Promise.resolve()}
 stopSpeech();
 return new Promise(resolve=>{
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.voice=selected;
  utterance.lang=selected.lang||"en-IN";
  utterance.rate=speechRate(el("speed").value);
  const complete=()=>{
   if(finishSpeech!==complete)return;
   clearTimeout(timeout);
   finishSpeech=null;
   speaking=false;
   controls();
   resolve();
  };
  const timeout=setTimeout(stopSpeech,Math.max(18000,text.length*160));
  utterance.onend=complete;
  utterance.onerror=complete;
  finishSpeech=complete;
  speaking=true;
  controls();
  try{synth.speak(utterance)}catch{complete()}
 });
}
function begin(){epoch++;stopSound();busy=false;startedAt=Date.now();elapsed=0;el("message").value="";el("timer").textContent="00:00";state=startSession(newSession(state.agent));render();return speak(state.messages.at(-1).text)}
function clearSession(agent=state.agent){epoch++;stopSound();busy=false;sampleRunning=false;startedAt=0;elapsed=0;state=newSession(agent);refreshVoices();el("message").value="";el("timer").textContent="00:00";render()}
function finish(){epoch++;stopSound();sampleRunning=false;busy=false;if(state.active)state=endSession(state);if(startedAt)elapsed=Math.floor((Date.now()-startedAt)/1000);startedAt=0;render()}
async function submit(value,{sample=false}={}){
 value=value.trim();if(!value||busy||!state.active||(!sample&&sampleRunning))return;
 const current=epoch;busy=true;stopSound();render();let extraction=null;
 if(aiEnabled&&!sample){
  try{
   const res=await fetch("/api/extract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({agent:state.agent,expected:missing(state)?.[0],message:value}),signal:AbortSignal.timeout(9000)});
   if(!res.ok)throw new Error("Extraction request failed");
   const data=await res.json();
   if(current!==epoch)return;
   extraction=data.fields;
   el("hint").textContent=data.mode==="gemini"?"Gemini extracted the reply. Local validation applied.":"Local extraction used. Enter fictional details only.";
  }catch{
   if(current===epoch)el("hint").textContent="AI service unavailable. Local extraction used instead.";
  }
 }
 if(current!==epoch)return;
 state=turn(state,value,extraction);busy=false;el("message").value="";if(!state.active&&startedAt){elapsed=Math.floor((Date.now()-startedAt)/1000);startedAt=0}render();await speak(state.messages.at(-1).text)
}
el("start").onclick=()=>begin();
el("end").onclick=finish;el("reset").onclick=()=>clearSession();
document.querySelectorAll("[data-agent]").forEach(b=>b.onclick=()=>{if(state.agent!==b.dataset.agent)clearSession(b.dataset.agent)});
el("messageForm").onsubmit=e=>{e.preventDefault();submit(el("message").value)};
el("voiceChoice").onchange=()=>{voicePreference[state.agent]=el("voiceChoice").value;refreshVoices()};
el("preview").onclick=()=>speak("Hello, I'm "+agents[state.agent].name+". How can I help you today?",{preview:true});
if(synth){if(typeof synth.addEventListener==="function")synth.addEventListener("voiceschanged",refreshVoices);else synth.onvoiceschanged=refreshVoices;}
el("voice").onchange=()=>{if(!el("voice").checked)stopSpeech()};
el("mic").onclick=()=>{
 if(el("mic").disabled)return;
 const mic=new Recognition();
 recognition=mic;
 mic.lang="en-IN";
 mic.interimResults=false;
 mic.maxAlternatives=1;
 mic.onresult=e=>{if(recognition===mic)submit(e.results[0][0].transcript)};
 mic.onerror=e=>{
  if(recognition!==mic)return;
  el("hint").textContent=e.error==="not-allowed"?"Microphone permission denied. Type your response instead.":"Speech recognition unavailable. Try typing your response.";
 };
 mic.onend=()=>{
  if(recognition!==mic)return;
  recognition=null;
  listening=false;
  controls();
 };
 try{
  mic.start();
  listening=true;
 }catch{
  recognition=null;
  el("hint").textContent="Could not start microphone. Please type instead.";
 }
 controls();
};
el("script").onclick=async()=>{
 if(el("script").disabled)return;
 sampleRunning=true;
 const opening=begin();
 const run=epoch;
 await opening;
 for(const phrase of agents[state.agent].sample){
  if(run!==epoch||!state.active)break;
  await wait(250);
  if(run!==epoch||!state.active)break;
  await submit(phrase,{sample:true});
 }
 if(run===epoch){sampleRunning=false;render()}
};
el("slipToggle").onclick=()=>{
 const expanded=document.querySelector(".slip").classList.toggle("open");
 el("slipToggle").setAttribute("aria-expanded",String(expanded));
};
el("export").onclick=()=>{if(!state.messages.length)return;const data={demo:true,agent:agents[state.agent].name,disposition:state.status,fields:state.fields,transcript:state.messages};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="voicelab-"+state.agent+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
setInterval(()=>{const t=startedAt?Math.floor((Date.now()-startedAt)/1000):elapsed;el("timer").textContent=String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0")},250);
if(!Recognition)el("hint").append(" Use typed replies in this browser.");
if(location.protocol!=="file:")fetch("/api/health",{signal:AbortSignal.timeout(3000)}).then(r=>r.ok?r.json():null).then(d=>{if(d?.mode==="gemini"){aiEnabled=true;el("engine").textContent="Gemini connected";el("hint").textContent="Use fictional data only. Replies are sent to the configured Gemini service."}}).catch(()=>{});
for(let index=0;index<48;index++){
 const bar=document.createElement("span");
 bar.style.setProperty("--i",index);
 bar.style.setProperty("--h",8+index*17%41+"px");
 el("orb").append(bar);
}
render();
refreshVoices();
