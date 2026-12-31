// English practice context, experimental and opt-in. No persistence or training.
export const EXAMPLES=Object.freeze([
  {category:"greeting", user:"Hi! How are you today?", assistant:"I am well, thank you! How are you?"},
  {category:"correction", user:"Correct my English: He go to work.", assistant:"He goes to work. Use goes with he."},
  {category:"phrase", user:"How do I greet someone in English?", assistant:"You can say: Hello, nice to meet you."},
  {category:"courtesy", user:"What do I say when someone says sorry?", assistant:"You can say: No problem."},
  {category:"work", user:"How can I politely ask for more time?", assistant:"Could I have a little more time, please?"},
  {category:"smalltalk", user:"Tell me about your weekend.", assistant:"I had a quiet weekend. What did you do?"},
]);
const roleIds={user:8192,assistant:8193};
export function cleanMessage(value,max=250){
 if(typeof value!=="string")throw Error("Message must be text");
 const text=value.trim();
 if(!text||text.length>max||/<\|(?:user|assistant)\|>|<bos>|<eos>|<pad>|<unk>/i.test(text))throw Error("Invalid practice text");
 return text;
}
export function nearestExample(input){
 const s=input.toLowerCase();
 let category=/correct|grammar|mistake|fix my english/.test(s)?"correction":/thank|sorry|apologi|polite reply/.test(s)?"courtesy":/introduc|say|phrase|pronounc/.test(s)?"phrase":/morning|evening|how are|how is|hello|^hi\b/.test(s)?"greeting":/work|meeting|email|deadline/.test(s)?"work":"smalltalk";
 return EXAMPLES.find(x=>x.category===category);
}
export function buildPracticeIds(tok,prompt,{history=[],useExample=true,maxTokens=96}={}){
 const current=cleanMessage(prompt);
 if(!Array.isArray(history)||history.length>8)throw Error("History must be at most eight messages");
 if(history.length%2!==0)throw Error("History must contain complete user/assistant pairs");
 const pairs=[];
 for(let i=0;i<history.length;i+=2){
   const u=history[i],a=history[i+1];
   if(u?.role!=="user"||a?.role!=="assistant")throw Error("Invalid history roles");
   pairs.push([cleanMessage(u.content),cleanMessage(a.content)]);
 }
 const encodePair=([u,a])=>[roleIds.user,...tok.enc(u),roleIds.assistant,...tok.enc(a),2];
 const end=[roleIds.user,...tok.enc(current),roleIds.assistant];
 if(end.length+1>maxTokens)throw Error("Prompt exceeds practice budget");
 const ids=[1];
 const e=nearestExample(current), sample=useExample?encodePair([e.user,e.assistant]):[];
 // Prefer newest complete turn. Drop oldest whole turns, never split role delimiters.
 const retained=[];
 let left=maxTokens-1-end.length;
 for(const pair of pairs.reverse()){
   const seq=encodePair(pair);if(seq.length>left)break;
   retained.unshift(seq);left-=seq.length;
 }
 if(sample.length<=left)ids.push(...sample);
 for(const seq of retained)ids.push(...seq);
 ids.push(...end);
 return {ids,historyPairs:retained.length,exampleUsed:sample.length>0&&sample.length<=left};
}
