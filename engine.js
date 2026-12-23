export const agents = {
 sales:{name:"Nandini",scenario:"Fictional workspace sales enquiry",greeting:"Hi, this is Nandini from Nova Workspaces. I’m following up on your workspace enquiry. May I know your name?",
 fields:[["name","Customer name","May I know your name?"],["location","Preferred location","Which area or city are you looking for?"],["team","Team size","How many people will need seats?"],["timeline","Move-in timeline","When are you planning to move in?"],["budget","Monthly budget","What monthly budget are you considering in rupees?"]],
 examples:["My name is Rohan", "Whitefield, Bengaluru", "We need 15 seats", "Next month", "₹75,000 per month"],
 sample:["My name is Rohan","Whitefield, Bengaluru","We need 15 seats","Next month","₹75,000 per month"],success:"Qualified lead",close:"Thanks! I've captured your requirements. A workspace specialist can follow up with the options. Have a great day."},
 reception:{name:"Arjun",scenario:"Fictional fitness studio reception",greeting:"Hello! I'm Arjun, the virtual receptionist at Aarambh Studio. I'd be happy to help with your appointment. May I know your name?",
 fields:[["name","Customer name","May I know your name?"],["service","Service","Which service would you like: a studio tour, trial class, or consultation?"],["date","Preferred date","Which day or date works for you?"],["time","Preferred time","What time would you prefer?"],["contact","Contact preference","Would you prefer a phone call or email confirmation?"]],
 examples:["I'm Ananya","A trial yoga class","This Saturday","10 AM","Email confirmation"],
 sample:["I'm Ananya","A trial yoga class","This Saturday","10 AM","Email confirmation"],success:"Appointment requested",close:"Thank you! I've noted your appointment request. A team member can confirm the availability. Have a lovely day."}
};
export function newSession(agent){return {agent,fields:{},messages:[],status:"Ready",active:false}}
export function missing(s){return agents[s.agent].fields.find(([key])=>!s.fields[key])}
export function startSession(s){return {...s,active:true,status:"In progress",messages:[{role:"agent",text:agents[s.agent].greeting}]}}
export function extract(key, value){
 const t=value.trim().replace(/[.!?]+$/,""); if(!t || t.length>180 || /^(yes|no|okay|ok|sure|hi|hello|thanks|thank you|maybe|not sure|i don't know)$/i.test(t))return null;
 if(key==="name"){const n=t.replace(/^(my name is|i am|i'm|this is|call me)\s+/i,"").trim();return /^[\p{L}][\p{L} .'-]{0,49}$/u.test(n)?n:null}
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
 const correction=text.match(/(?:change|update|correct)\s+(?:my\s+)?(name|location|team size|team|budget|timeline|service|date|time|contact preference|contact)\s+(?:to|is)\s+(.+)/i);
 if(correction){const key=({"team size":"team","contact preference":"contact"})[correction[1].toLowerCase()]||correction[1].toLowerCase();const val=agent.fields.some(([k])=>k===key)?extract(key,correction[2]):null;if(val)fields[key]=val;response=val?"I've updated that.":"I couldn't validate that update."}
 else if(/\b(price|pricing|cost|how much|available|availability|address)\b/i.test(text)&&(/\?/.test(text)||/^(what|how|where|is|are|do|can)\b/i.test(normalized))){response="Our team will confirm the exact details and availability."}
 else {
  let captured=false;
  if(ai && typeof ai==="object")for(const [key] of agent.fields){if(typeof ai[key]==="string"&&(!fields[key]||key===next?.[0])){const val=extract(key,ai[key]);if(val){fields[key]=val;captured=true}}}
  if(next&&!fields[next[0]]){const val=extract(next[0],text);if(val){fields[next[0]]=val;captured=true}}
  response=captured?"Thanks for sharing that.":"Could you clarify that for me?";
 }
 const pending=missing({...s,fields}); if(!pending){status=agent.success;response=agent.close;active=false}else response+=" "+pending[2];
 }
 return {...s,fields,status,active,messages:[...s.messages,{role:"user",text},{role:"agent",text:response}]}
}
export function endSession(s){return {...s,active:false,status:s.active?"Ended by caller":s.status}}
