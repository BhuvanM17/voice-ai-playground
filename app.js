import {agents,newSession,startSession,turn,endSession,missing} from "./engine.js";
import {chooseVoice,selectableVoices,voiceGender,voiceId,speechRate} from "./voice.js";
const el=id=>document.getElementById(id);
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let state=newSession("sales"), recognition=null, speaking=false,listening=false,busy=false,sampleRunning=false,startedAt=0,elapsed=0,epoch=0,aiEnabled=false;
const voicePreference={sales:"",reception:""};
const synth=window.speechSynthesis;
let activeUtterance=null;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const controls=()=>{
 el("start").disabled=state.active||sampleRunning||busy;
 el("mic").disabled=!state.active||!Recognition||busy||sampleRunning||speaking||listening;
 el("end").disabled=!state.active&&!sampleRunning;
 el("message").disabled=!state.active||busy||sampleRunning;
 el("send").disabled=el("message").disabled;
 el("script").disabled=state.active||sampleRunning||busy;
 el("export").disabled=state.messages.length===0;
 el("orb").classList.toggle("active",state.active);
 el("orb").classList.toggle("speaking",speaking||listening);
 el("voiceState").textContent=listening?"Listening…":speaking?"Agent speaking…":busy?"Processing reply…":state.active?"Waiting for your reply":state.messages.length?"Call complete":"Ready to start a conversation";
 el("statusDot").style.background=state.active?"#16834e":state.messages.length?"#8490a5":"#8490a5";
 el("preview").disabled=!synth||state.active||speaking||sampleRunning||busy;
};
function stopSound(){if(synth)synth.cancel();activeUtterance=null;speaking=false;if(recognition){try{recognition.abort()}catch{}recognition=null}listening=false}
function render(){
 const agent=agents[state.agent];el("agentAvatar").textContent=agent.name[0];el("agentAvatar").className="avatar "+(state.agent==="sales"?"a1":"a2");el("callTitle").textContent=agent.name;el("scenario").textContent=agent.scenario;
 el("status").textContent=state.active?"In call":state.messages.length?"Ended":"Ready";
 document.querySelectorAll("[data-agent]").forEach(b=>{const sel=b.dataset.agent===state.agent;b.classList.toggle("selected",sel);b.setAttribute("aria-pressed",String(sel))});
 const log=el("transcript");log.replaceChildren();
 if(!state.messages.length){const d=document.createElement("div");d.className="empty";const icon=document.createElement("div");icon.className="empty-icon";icon.setAttribute("aria-hidden","true");for(let i=0;i<3;i++)icon.append(document.createElement("span"));const title=document.createElement("strong");title.textContent="No conversation yet";const p=document.createElement("p");p.textContent="Start a call or run a sample to see the transcript here.";d.append(icon,title,p);log.append(d)}
 for(const m of state.messages){const d=document.createElement("div");d.className="bubble "+m.role;const r=document.createElement("span");r.textContent=m.role==="agent"?agent.name:"You";d.append(r,document.createTextNode(m.text));log.append(d)}log.scrollTop=log.scrollHeight;
 const container=el("fields");container.replaceChildren();
 for(const [key,label] of agent.fields){const d=document.createElement("div");d.className="field"+(state.fields[key]?"":" emptyfield");const l=document.createElement("span");l.textContent=label;const v=document.createElement("strong");v.textContent=state.fields[key]||"Pending";d.append(l,v);container.append(d)}
 const count=Object.keys(state.fields).length;el("progress").textContent=count+" / "+agent.fields.length;el("bar").style.width=(count/agent.fields.length*100)+"%";
 el("disposition").textContent=state.status==="Ready"?"Not started":state.status;
 el("summary").textContent=count?agent.fields.filter(([k])=>state.fields[k]).map(([k,label])=>label+": "+state.fields[k]).join(" • "):"Call insights appear as the conversation progresses.";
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
 voicePreference[state.agent]=select.value;
 const selected=chooseVoice(available,state.agent,select.value);
 if(!synth){el("voiceInfo").textContent="Speech playback is unavailable in this browser."}
 else if(selected){el("voiceInfo").textContent=selected.name+(voiceGender(selected)==="unknown"?" · manually selected; use the preview to verify.":" · "+target+" voice")}
 else{el("voiceInfo").textContent="No identifiable "+target+" English voice found. Select an unlisted voice manually or install one in your device settings."}
}
function speak(text, {preview=false}={}){
 if((!preview&&!el("voice").checked)||!synth)return Promise.resolve();
 const agent=state.agent,current=epoch;
 const selected=chooseVoice(synth.getVoices(),agent,voicePreference[agent]);
 if(!selected){refreshVoices();el("voiceInfo").textContent="No matching "+(agent==="reception"?"male":"female")+" voice available. Please select or install one; transcript remains available.";return Promise.resolve()}
 synth.cancel();
 return new Promise(resolve=>{
 const u=new SpeechSynthesisUtterance(text);u.voice=selected;u.lang=selected.lang||"en-IN";u.rate=speechRate(el("speed").value);u.pitch=1;
 let done=false;const complete=()=>{if(done)return;done=true;clearTimeout(timeout);if(current===epoch&&activeUtterance===u){activeUtterance=null;speaking=false;controls()}resolve()};
 const timeout=setTimeout(()=>{if(current===epoch&&activeUtterance===u)synth.cancel();complete()},Math.max(18000,text.length*160));
 u.onend=complete;u.onerror=complete;activeUtterance=u;speaking=true;controls();synth.speak(u);
 });
}
function begin(){epoch++;stopSound();busy=false;startedAt=Date.now();elapsed=0;state=startSession(newSession(state.agent));render();return speak(state.messages.at(-1).text)}
function clearSession(agent=state.agent){epoch++;stopSound();busy=false;sampleRunning=false;startedAt=0;elapsed=0;state=newSession(agent);refreshVoices();el("message").value="";el("timer").textContent="00:00";render()}
function finish(){epoch++;stopSound();sampleRunning=false;busy=false;if(state.active)state=endSession(state);if(startedAt)elapsed=Math.floor((Date.now()-startedAt)/1000);startedAt=0;render()}
async function submit(value,{sample=false}={}){
 value=value.trim();if(!value||busy||!state.active||(!sample&&sampleRunning))return;
 const current=epoch;busy=true;stopSound();render();let extraction=null;
 if(aiEnabled&&!sample){try{const res=await fetch("/api/extract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({agent:state.agent,expected:missing(state)?.[0],message:value}),signal:AbortSignal.timeout(9000)});if(res.ok){const data=await res.json();extraction=data.fields;el("hint").textContent=data.mode==="gemini"?"Gemini extracted the reply; local validation applied.":"Local extraction used. Enter fictional details only."}else throw Error()}catch{el("hint").textContent="AI service unavailable. Local extraction used instead."}}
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
el("voice").onchange=()=>{if(!el("voice").checked&&"speechSynthesis" in window){window.speechSynthesis.cancel();speaking=false;controls()}};
el("mic").onclick=()=>{if(!Recognition||!state.active||speaking||busy)return;const current=epoch;recognition=new Recognition();recognition.lang="en-IN";recognition.interimResults=false;recognition.maxAlternatives=1;recognition.onstart=()=>{if(current===epoch){listening=true;controls()}};recognition.onresult=e=>{if(current===epoch)submit(e.results[0][0].transcript)};recognition.onerror=e=>{if(current===epoch)el("hint").textContent=e.error==="not-allowed"?"Microphone permission denied. Type your response instead.":"Speech recognition unavailable. Try typing your response."};recognition.onend=()=>{if(current===epoch){listening=false;recognition=null;controls()}};try{recognition.start()}catch{el("hint").textContent="Could not start microphone. Please type instead."}};
el("script").onclick=async()=>{if(state.active||sampleRunning)return;sampleRunning=true;const promise=begin();const run=epoch;await promise;for(const phrase of agents[state.agent].sample){if(run!==epoch||!state.active)return;await wait(250);if(run!==epoch||!state.active)return;await submit(phrase,{sample:true})}if(run===epoch){sampleRunning=false;render()}};
el("export").onclick=()=>{if(!state.messages.length)return;const data={demo:true,agent:agents[state.agent].name,disposition:state.status,fields:state.fields,transcript:state.messages};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="voicelab-"+state.agent+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
setInterval(()=>{const t=startedAt?Math.floor((Date.now()-startedAt)/1000):elapsed;el("timer").textContent=String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0")},250);
if(!Recognition)el("hint").textContent="Voice input needs a supported browser (such as Chrome); typed replies still work.";
if(location.protocol!=="file:")fetch("/api/health",{signal:AbortSignal.timeout(3000)}).then(r=>r.ok?r.json():null).then(d=>{if(d?.mode==="gemini"){aiEnabled=true;el("engine").textContent="Gemini connected";el("hint").textContent="Use fictional data only. Replies are sent to the configured Gemini service."}}).catch(()=>{});
render();
refreshVoices();
