import { COURSES } from "./data/course-catalog.js";
import { GOALS } from "./data/goals.js";
import { X86 } from "./data/courses/x86.js";
import { MQ, TOPIC, EXTRA } from "./data/review-questions.js";
import { loadProgress, saveProgress } from "./core/progress.js";
import { R, TOP, LOW, hex, createMachine, tickMachine } from "./core/x86-simulator.js";
import { createReviewUI } from "./ui/review.js";

const $=id=>document.getElementById(id);
const fmt=s=>s.replace(/`([^`]+)`/g,"<code>$1</code>");
let S,L,KEY;
const load=loadProgress;
const save=()=>saveProgress(KEY,S);
let cur=0,step=0,qi=0,M=null;
const ANS=op=>({eax:[16,8,48][op-1]});
const PARTS=[
{t:"Create the variables",need:["mov"],task:"Registers are your calculator’s variables. Put the first number, 12, in `eax` and the second, 4, in `ebx`. Leave `ecx` alone: it will be the operation key.",start:"; calculator variables\n",want:()=>({eax:12,ebx:4})},
{t:"Add and subtract",need:["add","sub"],task:"Store `eax + ebx` in `edx` and `eax - ebx` in `esi`. Keep `eax` and `ebx` unchanged.",start:"; add and subtract\n",want:()=>({eax:12,ebx:4,edx:16,esi:8})},
{t:"Multiply",need:["imul"],task:"Store `eax × ebx` in `edi`. Keep your earlier values unchanged.",start:"; multiply\n",want:()=>({eax:12,ebx:4,edx:16,esi:8,edi:48})},
{t:"Operation keys",need:["cmp","j"],keys:true,task:"`ecx` now holds the key pressed: 1 is add, 2 is subtract, 3 is multiply. Use `cmp` and jumps to copy the matching result into `eax`.",start:"; choose the answer using ecx\n",want:ANS},
{t:"Memory button",need:["push","pop","mov"],keys:true,task:"`push` the answer to save it, clear the screen with `mov eax, 0`, then `pop` the answer back into `eax`.",start:"; memory save and recall\n",want:ANS}];
function openPart(k){
 theme(0);
 L=X86;KEY=COURSES[0].key;S=load(KEY);S.build=S.build||[];S.draft=S.draft||[];cur=0;M=null;
 const p=PARTS[k],saved=S.build.slice(0,k).join("\n"),off=k?saved.split("\n").length:0;
 $("title").textContent="Build a calculator";$("stats").textContent="Part "+(k+1)+" of "+PARTS.length+": "+p.t;$("nav").innerHTML="";$("home").hidden=false;$("reset").hidden=true;
 $("view").innerHTML=`<h2>${p.t}</h2><p>${fmt(p.task)}</p>${k?"<p>Your saved code runs first:</p><pre id='prev'></pre>":""}<textarea id="code" spellcheck="false" autocapitalize="off" aria-label="Calculator code"></textarea>${p.keys?'<p><label>Key for Step and display: <select id="op"><option value="1">1: add</option><option value="2">2: subtract</option><option value="3">3: multiply</option></select></label></p>':""}<div class="row"><button class="main" id="run">Run and save</button><button id="one">Step</button><button id="clr">Restart program</button></div><p id="msg" aria-live="polite"></p><p id="next"></p><div class="regs" id="cpu"></div><p id="flags" class="reg"></p><div id="stack"></div>`;
 if(k)$("prev").textContent=saved;
 $("code").value=S.draft[k]??S.build[k]??p.start;
 const reset=()=>{M=null;show()},local=t=>t.replace(/[Ll]ine (\d+)/,(m,n)=>n>off?"line "+(n-off):"saved code line "+n);
 $("code").oninput=e=>{S.draft[k]=e.target.value;save();reset()};$("clr").onclick=reset;if(p.keys)$("op").onchange=reset;
 const make=(src,op)=>{const m=createMachine(src,L[cur].init);m.r.ecx=op;return m};
 const go=all=>{try{
  const own=$("code").value,src=k?saved+"\n"+own:own,key=p.keys?+$("op").value:0;
  if(all||!M||M.pc>=M.prog.length)M=make(src,key);
  const mine=M.prog.filter(x=>x.line>off);
  if(M.prog.some(x=>x.a[0]=="ecx"&&x.op!="cmp"&&x.op!="push"))throw Error("Don’t change ecx. It holds the operation key.");
  const missing=p.need.filter(n=>!mine.some(x=>n=="j"?x.op[0]=="j":x.op==n));
  const finishRun=m=>{while(m.pc<m.prog.length){tickMachine(m);if(m.n>10000)throw Error("Stopped after 10,000 steps. Your loop may never end.")}return m};
  if(!all){if(M.pc<M.prog.length)tickMachine(M);if(M.n>10000)throw Error("Stopped after 10,000 steps.");show(M.pc>=M.prog.length?"End of program. Press Run and save to check it.":"");$("next").textContent=local($("next").textContent);return}
  let fail="";
  for(const op of p.keys?[1,2,3]:[0]){const m=finishRun(make(src,op)),bad=Object.entries(p.want(op)).find(([r,v])=>m.r[r]!=v);
   if(bad||m.r.esp!=TOP){M=m;fail=(op?"With key "+op+", ":"")+(bad?bad[0]+" should be "+bad[1]+" but is "+m.r[bad[0]]+".":"the stack should be empty at the end.");break}}
  if(missing.length)fail="Use "+missing.map(n=>n=="j"?"a jump":n).join(" and ")+" in this part.";
  if(fail)return show(fail,"bad");
  M=finishRun(make(src,key));S.build[k]=own;S.draft[k]=own;save();show("Part saved to your calculator.","good");
  const n=k+1;
  if(n<PARTS.length&&S.done[n]){const b=document.createElement("button");b.textContent="Next part";b.className="main";b.onclick=()=>openPart(n);$("msg").append(" ",b)}
  else $("msg").append(n<PARTS.length?" Finish lesson "+(n+1)+" to unlock the next part.":" Your calculator is complete!");
 }catch(e){M=null;show(local(e.message),"bad")}};
 $("run").onclick=()=>go(true);$("one").onclick=()=>go(false);show();
}
function popup(text,label,go){
 const d=document.createElement("dialog");
 d.innerHTML=`<p>${text}</p><div class="row"><button class="main">${label}</button><button>Cancel</button></div>`;
 const [yes,no]=d.querySelectorAll("button");
 yes.onclick=()=>{d.close();go()};no.onclick=()=>d.close();d.onclose=()=>d.remove();
 document.body.append(d);d.showModal();
}
function lockLesson(c,s,need){
 const first=c.lessons.findIndex((l,i)=>!s.done[i])+1;
 popup("This part is locked because you haven’t completed lesson "+need+". "+(first<need?"Lesson "+first+" comes first. Go to lesson "+first+" now?":"Go to this lesson now?"),"Go to lesson "+first,()=>{start(c);open(first-1)});
}
function record(id,ok){
 S.miss=S.miss||{};S.seen=S.seen||[0,0];S.seen[1]++;if(ok)S.seen[0]++;
 const w=ok?(S.miss[id]||0)-1:Math.min((S.miss[id]||0)+2,6);
 if(w>0)S.miss[id]=w;else delete S.miss[id];save();
}
const review=createReviewUI({$,COURSES,MQ,TOPIC,EXTRA,fmt,save,record,lockLesson,activateCourse:(i,mode)=>{const c=COURSES[i];theme(i);L=c.lessons;KEY=c.key;S=load(KEY);M=null;return{c,s:S}}});
let tab="courses";
function theme(i){document.body.dataset.c=["x86","calc","ee","bin","geo"][i]||"hub"}
function home(){
 theme();
 const all=COURSES.map((c,i)=>{const s=load(c.key),n=c.lessons.filter((l,k)=>s.done[k]).length,t=c.lessons.length;
  return{c,s,n,t,g:GOALS[i],pct:Math.round(n/t*100),cls:n==t?"complete":n?"active":"",status:n==t?"Complete":n?"In progress":"Not started"}});
 const built=(all[0].s.build||[]).filter(Boolean).length;
 const sum=f=>all.reduce((a,x)=>a+f(x),0);
 $("title").textContent="Learning Zone";$("nav").innerHTML="";$("home").hidden=$("reset").hidden=true;
 $("stats").innerHTML=`<div class="tiles"><div class="tile"><b>${sum(x=>x.s.xp)}</b>XP</div><div class="tile"><b>${sum(x=>x.n)}/${sum(x=>x.t)}</b>lessons</div><div class="tile"><b>${sum(x=>+(x.c.lessons==X86?built==PARTS.length:x.n==x.t))}/${all.length}</b>goals</div></div>`;
 const v=$("view");v.innerHTML=`<nav aria-label="Home"><button data-t="courses">Courses</button><button data-t="goals">Goals</button><button data-t="practice">Practice</button><button data-t="mastery">Mastery</button></nav><div id="list"></div>`;
 v.querySelectorAll("[data-t]").forEach(b=>{b.setAttribute("aria-current",b.dataset.t==tab);b.onclick=()=>{tab=b.dataset.t;home()}});
 const button=(text,cls,fn)=>{const b=document.createElement("button");b.textContent=text;b.className=cls;b.onclick=fn;return b};
 all.forEach(({c,s,n,t,g,pct,cls,status})=>{
  if(tab=="practice")return review.practiceCard(c,s,n);
  if(tab=="mastery")return review.masteryCard(c,s,n);
  const d=document.createElement("div"),goals=tab=="goals",proj=goals&&c.lessons==X86;d.className="card";
  if(proj){pct=built*100/PARTS.length;cls=built==PARTS.length?"complete":built?"active":"";status=built==PARTS.length?"Complete":built?"In progress":"Not started"}
  d.innerHTML=`<span class="status ${cls}">${status}</span>${s.gold?'<span class="status gold">★ Golden mastery</span>':""}<h2>${goals?g.name:c.name}</h2><div>${goals?c.name+". "+g.about:c.blurb+"<br>Goal: "+g.name}</div><div class="bar"><i style="width:${pct}%"></i></div><small>${proj?built+" of "+PARTS.length+" parts built":n+" of "+t+" lessons"}, ${pct}%, ${s.xp} XP</small>`;
  if(proj)PARTS.forEach((p,k)=>{
   const have=(s.build||[])[k],prior=k==0||(s.build||[])[k-1];
   const ready=s.done[k]&&prior;
   const b=button((have?"✓ ":ready?"▶ ":"Locked: ")+"Part "+(k+1)+": "+p.t+(ready||have?"":!s.done[k]?" (finish lesson "+(k+1)+")":" (build part "+k+" first)"),"step",()=>{
    if(ready||have)return openPart(k);
    if(!s.done[k])return lockLesson(c,s,k+1);
    const m=PARTS.findIndex((x,i)=>!(s.build||[])[i]);
    popup("This part is locked because you haven’t built part "+(m+1)+" yet. Go to that part now?","Go to part "+(m+1),()=>openPart(m))});
   if(!ready&&!have)b.classList.add("locked");d.append(b)});
  else if(goals)c.lessons.forEach((l,k)=>{
   const open_=k==0||s.done[k-1],b=button((s.done[k]?"✓ ":open_?"▶ ":"Locked: ")+g.skills[k]+" (lesson "+(k+1)+")","step",()=>{if(open_||s.done[k]){start(c);open(k)}else lockLesson(c,s,k)});
   if(!open_&&!s.done[k])b.classList.add("locked");d.append(b)});
  else{const r=document.createElement("div");r.className="row";r.append(button(n==t?"Review":n?"Continue":"Start","main",()=>start(c)));d.append(r)}
  $("list").append(d)});
 [...$("list").children].forEach((d,i)=>d.dataset.c=["x86","calc","ee","bin","geo"][i]);
}
function start(c){
 theme(COURSES.indexOf(c));
 L=c.lessons;KEY=c.key;S=load(KEY);$("title").textContent=c.name;$("home").hidden=$("reset").hidden=false;
 open(Math.min(S.done.filter(Boolean).length,L.length-1));
}

const regs=()=>({...Object.fromEntries(R.map(x=>[x,0])),esp:TOP,...L[cur].init});
function show(msg="",cls=""){
 const m=M,next=m&&m.prog[m.pc];
 const r=m?m.r:regs(),hot=m?m.hot.split(" "):[];
 $("cpu").innerHTML=R.map(n=>`<div class="reg ${hot.includes(n)?"hot":""}"><span>${n}</span><b>${n=="esp"?hex(r[n]):r[n]}</b></div>`).join("");
 let rows="";
 if(r.esp>=LOW&&r.esp%4==0)for(let at=r.esp;at<TOP;at+=4)rows+=`<div class="reg"><span>${hex(at)}${at==r.esp?" ← esp":""}</span><b>${m?m.mem[at]|0:0}</b></div>`;
 $("stack").innerHTML="Stack (top first)"+(rows||`<div class="reg">empty</div>`);
 $("flags").textContent=Object.entries(m?m.f:{ZF:0,SF:0,CF:0,OF:0}).map(([k,v])=>k+"="+v).join("   ");
 $("next").textContent=next?"Next, line "+next.line+": "+next.s:"";
 $("msg").textContent=msg;$("msg").className=cls;
}
function finish(){
 const l=L[cur],ops=M.prog.map(p=>p.op);
 const missing=l.need.filter(n=>!ops.some(o=>n=="j"?o[0]=="j":o==n));
 if(missing.length)return show("Finished, but use "+missing.map(n=>n=="j"?"a jump":n).join(" and ")+" for this task.","bad");
 if(!l.goal(M.r))return show("Finished, but the registers don’t match the task yet. Check the values and try again.","bad");
 show();complete();
}
function complete(){
 if(!S.done[cur]){S.done[cur]=true;S.xp+=30;save();head()}
 $("msg").className="good";
 $("msg").textContent=cur<L.length-1?"Correct! Lesson complete.":"Correct! You finished the course.";
 if(cur<L.length-1){const b=document.createElement("button");b.textContent="Next lesson";b.className="main";b.onclick=()=>open(cur+1);$("msg").append(" ",b)}
}
function exec(all){
 const src=$("code").value;
 try{
  if(all||!M||M.src!==src||M.pc>=M.prog.length)M=createMachine(src,L[cur].init);
  const only=L[cur].only,bad=only&&M.prog.find(p=>!only.includes(p.op));
  if(bad){M=null;return show("Line "+bad.line+": this task allows only "+only.join(" and ")+".","bad")}
  if(!M.prog.length)return show("Write at least one instruction first.","bad");
  do{if(M.pc<M.prog.length)tickMachine(M);if(M.n>10000)throw Error("Stopped after 10,000 steps. Your loop may never end.")}while(all&&M.pc<M.prog.length);
  M.pc>=M.prog.length?finish():show();
 }catch(e){M=null;show(e.message,"bad")}
}
function head(){
 const n=S.done.filter(Boolean).length;
 $("stats").innerHTML=`${n} of ${L.length} lessons done, ${S.xp} XP<div class="bar"><i style="width:${n/L.length*100}%"></i></div>`;
 $("nav").innerHTML="";
 L.forEach((l,i)=>{const b=document.createElement("button");b.textContent=(i+1)+(S.done[i]?" ✓":"");b.title=l.t;b.disabled=i>0&&!S.done[i-1];b.setAttribute("aria-current",i==cur);b.onclick=()=>open(i);$("nav").append(b)});
}
function open(i){cur=i;step=0;qi=0;M=null;head();render()}
function render(){
 const l=L[cur],v=$("view");
 if(step==0){
  v.innerHTML=`<h2>${l.t}</h2>${l.read}<button class="main" id="go">Start quiz</button>`;
  $("go").onclick=()=>{step=1;render()};
 }else if(step==1){
  const [q,o,a,why]=l.q[qi];
  v.innerHTML=`<p>Question ${qi+1} of ${l.q.length}</p><h2>${fmt(q)}</h2><div id="opts"></div><p id="fb" aria-live="polite"></p><div class="row"><button class="main" id="sub" disabled>Submit</button><button id="back">Reread lesson</button></div>`;
  let pick=null;
  $("back").onclick=()=>{step=0;render()};
  o.forEach((text,k)=>{const b=document.createElement("button");b.className="opt";b.innerHTML=fmt(text);b.setAttribute("aria-pressed",false);b.onclick=()=>{
   pick=k;$("sub").disabled=false;$("fb").textContent="";
   [...$("opts").children].forEach(c=>{c.classList.remove("sel","no");c.setAttribute("aria-pressed",c==b)});
   b.classList.add("sel");
  };$("opts").append(b)});
  $("sub").onclick=()=>{
   const b=$("opts").children[pick];b.classList.remove("sel");record("l"+cur+"-"+qi,pick==a);
   if(pick!=a){b.classList.add("no");$("sub").disabled=true;$("fb").textContent="Not quite. Choose another answer and submit again.";$("fb").className="bad";return}
   b.classList.add("ok");[...$("opts").children].forEach(c=>c.disabled=true);
   $("fb").innerHTML="Correct. "+fmt(why);$("fb").className="good";
   const n=document.createElement("button");n.className="main";n.textContent="Continue";n.onclick=()=>{if(++qi==l.q.length)step=2;render()};$("sub").replaceWith(n);
  };
 }else if(l.ans!==undefined){
  v.innerHTML=`<h2>Your turn</h2><p>${fmt(l.task)}</p><div class="row"><input id="num" inputmode="decimal" aria-label="Your answer" placeholder="Number"><button class="main" id="check">Submit</button><button id="back">Reread lesson</button></div><p id="msg" aria-live="polite"></p>`;
  $("back").onclick=()=>{step=0;render()};
  $("check").onclick=()=>{const t=$("num").value.trim();
   if(t&&Math.abs(Number(t)-l.ans)<0.01)return complete();
   $("msg").textContent="Not quite. Check your work and try again.";$("msg").className="bad"};
  $("num").onkeydown=e=>{if(e.key=="Enter")$("check").click()};
 }else{
  v.innerHTML=`<h2>Your turn</h2><p>${fmt(l.task)}</p><textarea id="code" spellcheck="false" autocapitalize="off" aria-label="Assembly code"></textarea><div class="row"><button class="main" id="run">Run</button><button id="one">Step</button><button id="clr">Restart program</button><button id="back">Reread lesson</button></div><p id="msg" aria-live="polite"></p><p id="next"></p><div class="regs" id="cpu"></div><p id="flags" class="reg"></p><div id="stack"></div>`;
  $("code").value=S.code[cur]??l.start;
  $("code").oninput=e=>{S.code[cur]=e.target.value;M=null;save();show()};
  $("run").onclick=()=>exec(true);$("one").onclick=()=>exec(false);
  $("clr").onclick=()=>{M=null;show()};
  $("back").onclick=()=>{step=0;render()};
  show();
 }
}
let armed=false;
$("reset").onclick=e=>{
 if(!armed){armed=true;e.target.textContent="Tap again to erase progress";setTimeout(()=>{armed=false;e.target.textContent="Reset progress"},3000);return}
 armed=false;e.target.textContent="Reset progress";S={done:[],code:[],xp:0};save();open(0);
};
$("home").onclick=home;
home();
