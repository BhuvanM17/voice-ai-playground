export const agents = {
 sales:{
  name:"Nandini",
  scenario:"Fictional event catering enquiry",
  greeting:"Hi, this is Nandini from Tamarind Catering. I can help you plan food for your event. Who am I speaking with?",
  fields:[
   ["name","Customer name","Who am I speaking with?","What name should I use?"],
   ["location","Event location","Where are you holding the event?","Which neighbourhood or city is the event in?"],
   ["team","Guest count","How many guests are you expecting?","About how many people are coming? An estimate is fine."],
   ["timeline","Event date","When is the event?","Do you have a date in mind, even if it's tentative?"],
   ["budget","Catering budget","What budget should I work with for the catering?","Could you give me an approximate catering budget in rupees?"]
  ],
  examples:["My name is Rohan","Whitefield, Bengaluru","About 40 guests","Next Saturday","₹30,000 total"],
  sample:["My name is Rohan","Whitefield, Bengaluru","About 40 guests","Next Saturday","₹30,000 total"],
  success:"Qualified lead",
  close:({name})=>`That gives me a good starting point, ${name}. The catering team can follow up with menu options for your event.`
 },
 reception:{
  name:"Arjun",
  scenario:"Fictional fitness studio reception",
  greeting:"Hi, you've reached Aarambh Studio. I'm Arjun, and I can help with your appointment. What's your name?",
  fields:[
   ["name","Customer name","What's your name?","What name should I put on the request?"],
   ["service","Service","What would you like to book? We offer studio tours, trial classes, and consultations.","Would you like a studio tour, a trial class, or a consultation?"],
   ["date","Preferred date","What day works for you?","Could you give me a day or date, like this Saturday?"],
   ["time","Preferred time","And what time suits you?","Do you have a time in mind, like 10 AM, or would morning or afternoon work better?"],
   ["contact","Contact preference","Should the studio team follow up by email or phone?","Would you prefer an email or a phone call?"]
  ],
  examples:["I'm Ananya","A trial yoga class","This Saturday","10 AM","Email confirmation"],
  sample:["I'm Ananya","A trial yoga class","This Saturday","10 AM","Email confirmation"],
  success:"Appointment requested",
  close:({name,contact})=>`I've noted your appointment request, ${name}. The studio team can confirm availability by ${contact==="Email"?"email":"phone"}.`
 }
};
export function newSession(agent){return {agent,fields:{},messages:[],status:"Ready",active:false}}
export function missing(s){return agents[s.agent].fields.find(([key])=>!s.fields[key])}
export function startSession(s){return {...s,active:true,status:"In progress",messages:[{role:"agent",text:agents[s.agent].greeting}]}}
export function extract(key, value){
 const t=value.trim().replace(/[.!?]+$/,""); if(!t || t.length>180 || /^(yes|no|okay|ok|sure|hi|hello|thanks|thank you|maybe|not sure|i don't know)$/i.test(t))return null;
 if(key==="name"){const n=t.replace(/^(my name is|i am|i['’]m|this is|it['’]s|call me)\s+/i,"").trim();return /^[\p{L}][\p{L} .'’-]{0,49}$/u.test(n)?n:null}
 if(key==="team"){const n=t.match(/\b(\d{1,5})\b/);return n&&Number(n[1])>0?String(Number(n[1])):null}
 if(key==="budget"){const n=t.match(/(?:₹|rs\.?|inr)?\s*\d[\d,]*(?:\.\d+)?\s*(?:k|lakh|lac|thousand)?/i);return n?n[0].trim():null}
 if(key==="time")return /\b(?:morning|afternoon|evening|noon|midday|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}:\d{2})\b/i.test(t)?t:null;
 if(key==="contact")return /email/i.test(t)?"Email":/phone|call/i.test(t)?"Phone call":null;
 if(key==="date"||key==="timeline")return /\d|today|tomorrow|week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday|asap|immediate/i.test(t)?t:null;
 if(key==="service")return /tour|trial|class|consultation|yoga|fitness/i.test(t)?t:null;
 if(key==="location")return /^[\p{L}0-9][\p{L}0-9 ,.'-]{1,79}$/u.test(t)?t:null;
 return null;
}
export function turn(s, input, ai=null) {
 if(!s.active||!input.trim())return s;
 const agent=agents[s.agent], text=input.trim().slice(0,500), fields={...s.fields}, normalized=text.toLowerCase();
 let response,status="In progress",active=true;
 if(/\b(wrong number|not interested|stop calling|do not call|unsubscribe)\b/i.test(text)){status=/wrong number/i.test(text)?"Wrong number":"Not interested";response="Understood. I'll close this conversation. Thank you for your time.";active=false}
 else if(/\b(human|real person|representative|call me back|callback|call later)\b/i.test(text)){status="Human follow-up";response="Of course. I've marked your request for a team member to follow up. Thank you.";active=false}
 else {
 const next=missing(s);
 const correction=text.match(/(?:change|update|correct)\s+(?:(?:my|the)\s+)?(name|event location|location|guest count|team size|team|catering budget|budget|event date|timeline|service|date|time|contact preference|contact)\s+(?:to|is)\s+(.+)/i);
 let captured=false;
 if(correction){
  const label=correction[1].toLowerCase();
  const key=({"event location":"location","guest count":"team","team size":"team","catering budget":"budget","event date":"timeline","contact preference":"contact"})[label]||label;
  const value=agent.fields.some(([field])=>field===key)?extract(key,correction[2]):null;
  if(value){
   fields[key]=value;
   response=key==="name"?`I'll call you ${value}.`:"I've updated that.";
  }else{
   response="I didn't catch the new detail. You can try the update again.";
  }
 }
 else if(/\b(price|pricing|cost|how much|available|availability|address)\b/i.test(text)&&(/\?/.test(text)||/^(what|how|where|is|are|do|can)\b/i.test(normalized))){response="Our team will confirm the exact details and availability."}
 else {
  if(ai && typeof ai==="object")for(const [key] of agent.fields){if(typeof ai[key]==="string"&&(!fields[key]||key===next?.[0])){const val=extract(key,ai[key]);if(val){fields[key]=val;captured=true}}}
  if(next&&!fields[next[0]]){const val=extract(next[0],text);if(val){fields[next[0]]=val;captured=true}}
  if(!s.fields.name&&fields.name)response=`Nice to meet you, ${fields.name}.`;
 }
 const pending=missing({...s,fields});
 if(!pending){
  status=agent.success;
  response=agent.close(fields);
  active=false;
 }else if(response){
  response+=` ${pending[2]}`;
 }else{
  response=captured?pending[2]:pending[3];
 }
 }
 return {...s,fields,status,active,messages:[...s.messages,{role:"user",text},{role:"agent",text:response}]}
}
export function endSession(s){return {...s,active:false,status:s.active?"Ended by caller":s.status}}
