// The Web Speech API does not expose voice gender. Match known names explicitly,
// prioritize Indian English, and never silently substitute an opposite/unknown voice.
const MALE=/\b(male|man|ravi|rishi|prabhat|arjun|aditya|daniel|david|mark|alex|james|guy|ryan|tom|fred|george|arthur|thomas|andrew|matthew|brian|roger|christopher|william|benjamin|liam|aaron|oliver|lee|russell|kumar|mohan|vikram|madhur|hemant|veer)\b/i;
const FEMALE=/\b(female|woman|raveena|heera|swara|neerja|aditi|kajal|nandini|anya|samantha|zira|jenny|aria|susan|karen|moira|tessa|victoria|ava|emma|amy|joanna|natasha|sonia|hazel|serena|salli|kimberly|nicole|lisa|veena)\b/i;
export function voiceGender(voice){
 const text=String(voice?.name||"")+" "+String(voice?.voiceURI||"").replace(/[-_.]/g," ");
 const male=MALE.test(text),female=FEMALE.test(text);
 return male===female?"unknown":male?"male":"female";
}
export function voiceId(voice){return voice.voiceURI||voice.name+" ("+voice.lang+")"}
export function englishVoices(voices){return Array.from(voices||[]).filter(v=>/^en(?:[-_]|$)/i.test(v.lang||""))}
function priority(voice){return /^en[-_]in$/i.test(voice.lang||"")?0:1}
export function chooseVoice(voices,agent,override=""){
 const available=englishVoices(voices); const gender=agent==="reception"?"male":"female";
 if(override){const chosen=available.find(v=>voiceId(v)===override);if(chosen&&voiceGender(chosen)!==(gender==="male"?"female":"male"))return chosen}
 return available.filter(v=>voiceGender(v)===gender).sort((a,b)=>priority(a)-priority(b))[0]||null;
}
export function selectableVoices(voices,agent){
 const target=agent==="reception"?"male":"female",other=target==="male"?"female":"male";
 return englishVoices(voices).filter(v=>voiceGender(v)!==other).sort((a,b)=>(voiceGender(a)===target?0:1)-(voiceGender(b)===target?0:1)||priority(a)-priority(b))
}
export const DEFAULT_RATE=1.1;
export function speechRate(value){const rate=Number(value);return Number.isFinite(rate)&&rate>=0.9&&rate<=1.2?rate:DEFAULT_RATE}
