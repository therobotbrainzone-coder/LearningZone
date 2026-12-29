import { COURSES } from "./data/course-catalog.js";
import { GOALS } from "./data/goals.js";
import { X86 } from "./data/courses/x86.js";

const R=["eax","ebx","ecx","edx","esi","edi","esp"];
const TOP=0x1000,LOW=TOP-256;
const hex=v=>"0x"+(v>>>0).toString(16).toUpperCase().padStart(4,"0");
const $=id=>document.getElementById(id);
const fmt=s=>s.replace(/`([^`]+)`/g,"<code>$1</code>");
let S,L,KEY;
function load(key){try{const s=JSON.parse(localStorage.getItem(key));if(s&&Array.isArray(s.done))return s}catch(e){}return{done:[],code:[],xp:0}}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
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
 const make=(src,op)=>{const m=machine(src);m.r.ecx=op;return m};
 const go=all=>{try{
  const own=$("code").value,src=k?saved+"\n"+own:own,key=p.keys?+$("op").value:0;
  if(all||!M||M.pc>=M.prog.length)M=make(src,key);
  const mine=M.prog.filter(x=>x.line>off);
  if(M.prog.some(x=>x.a[0]=="ecx"&&x.op!="cmp"&&x.op!="push"))throw Error("Don’t change ecx. It holds the operation key.");
  const missing=p.need.filter(n=>!mine.some(x=>n=="j"?x.op[0]=="j":x.op==n));
  const finishRun=m=>{while(m.pc<m.prog.length){tick(m);if(m.n>10000)throw Error("Stopped after 10,000 steps. Your loop may never end.")}return m};
  if(!all){if(M.pc<M.prog.length)tick(M);if(M.n>10000)throw Error("Stopped after 10,000 steps.");show(M.pc>=M.prog.length?"End of program. Press Run and save to check it.":"");$("next").textContent=local($("next").textContent);return}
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
const MQ=[[
"After `mov eax, 4`, `mov ebx, eax`, `mov eax, 9`, what is in `ebx`?|4|9|0","Which register is the stack pointer?|`esp`|`esi`|`eax`","`eax` is 10. After `sub eax, 15` it holds?|-5|5|25","`eax` is 7. After `add eax, eax` it holds?|14|7|49","Which flag is set when a result is zero?|ZF|CF|OF","Which flag is set when a result is negative?|SF|ZF|CF","`eax` is 0. Which flags does `sub eax, 1` set?|CF and SF|Only ZF|Only OF","Which flag reports unsigned overflow?|CF|OF|SF","Which flag reports signed overflow?|OF|CF|ZF","Which flag does `inc` leave unchanged?|CF|ZF|SF","`ecx` is 5. After two `dec ecx` it holds?|3|4|7","`mov eax, 3`, `imul eax, 4`, `inc eax` leaves what in `eax`?|13|12|16","`cmp eax, ebx` with equal values sets?|ZF to 1|ZF to 0|`eax` to 0","After `cmp`, `jne` jumps when the values are?|Different|Equal|Either, it always jumps","After `cmp eax, 5`, `jg` jumps when `eax` is?|Greater than 5|Less than 5|Equal to 5","When does `jmp` jump?|Always|Only if ZF is 1|Only if SF is 1","A loop runs `add eax, 2` while `ecx` counts down from 4 to 0. `eax` starts at 0 and ends at?|8|6|4","`push 5`, `push 8`, `pop eax`, `pop ebx`. What is in `ebx`?|5|8|13","`esp` is 0x1000. After `push eax` it is?|0x0FFC|0x1004|0x0FFF","What does `push eax`, `push ebx`, `pop eax`, `pop ebx` do?|Swaps the two|Nothing|Copies `eax` into both"],[
"Limit of `2x + 3` as x approaches 4?|11|9|8","Limit of `(x² − 1)/(x − 1)` as x approaches 1?|2|0|1","Limit of `(x² − 25)/(x − 5)` as x approaches 5?|10|5|0","Limit of `x²` as x approaches −3?|9|−9|−6","Limit of the constant `5` as x approaches 2?|5|2|10","Derivative of `x²`?|`2x`|`x`|`x²/2`","Derivative of `x⁴`?|`4x³`|`4x⁴`|`x³`","Derivative of `3x³`?|`9x²`|`3x²`|`9x³`","Derivative of `12`?|0|12|1","Derivative of `5x + 2`?|5|`5x`|7","Derivative of `x² + 3x`?|`2x + 3`|`2x`|`x + 3`","If `f(x) = x³`, what is `f'(2)`?|12|8|6","If `f(x) = 4x² − x`, what is `f'(1)`?|7|3|8","Derivative of `(x + 1)²`?|`2(x + 1)`|`x + 1`|2","Derivative of `(3x)²`?|`18x`|`6x`|`9x`","Derivative of `(2x + 1)⁴`?|`8(2x + 1)³`|`4(2x + 1)³`|`8x³`","What is `∫3x² dx`?|`x³ + C`|`6x + C`|`3x³ + C`","What is `∫1 dx`?|`x + C`|0|`1 + C`","Integral of `x` from 0 to 2?|2|4|1","Integral of `2x` from 1 to 3?|8|4|9"],[
"Unit of voltage?|Volt|Ampere|Watt","Unit of resistance?|Ohm|Volt|Watt","Unit of power?|Watt|Joule|Ampere","Current is?|The flow of charge|The push on charge|Opposition to flow","Which is Ohm's law?|`V = I × R`|`V = I / R`|`V = R / I`","2 A through `5 Ω` needs what voltage?|10 V|2.5 V|7 V","9 V across `3 Ω` gives what current?|3 A|27 A|6 A","12 V drives 2 A. Resistance?|`6 Ω`|`24 Ω`|`10 Ω`","At the same voltage, doubling resistance makes current?|Halve|Double|Stay the same","`5 Ω`, `10 Ω` and `15 Ω` in series total?|`30 Ω`|`15 Ω`|`10 Ω`","Two `10 Ω` resistors in parallel total?|`5 Ω`|`20 Ω`|`10 Ω`","`4 Ω` and `12 Ω` in parallel total?|`3 Ω`|`16 Ω`|`8 Ω`","What is the same through resistors in series?|Current|Voltage|Resistance","What is the same across resistors in parallel?|Voltage|Current|Resistance","Adding a resistor in parallel makes total resistance?|Go down|Go up|Stay the same","A device draws 3 A at 12 V. Power?|36 W|4 W|15 W","2 A through `5 Ω` uses what power?|20 W|10 W|50 W","10 V across `50 Ω` uses what power?|2 W|5 W|500 W","Doubling voltage across a resistor multiplies power by?|4|2|1","12 V across two `6 Ω` resistors in series gives what current?|1 A|2 A|4 A"],[
"What is `0010` in decimal?|2|1|10","What is `1000` in decimal?|8|4|1000","What is `1111` in decimal?|15|16|8","What is 6 in binary?|`110`|`101`|`011`","What comes after `0111`?|`1000`|`0112`|`1111`","How many values fit in 4 bits?|16|15|8","How many bits are in a byte?|8|4|16","What is `0xF` in decimal?|15|16|6","What is `1010` in hex?|A|B|10A","What is `0x10` in decimal?|16|10|2","`1010 AND 0110`?|`0010`|`1110`|`1100`","`1010 OR 0101`?|`1111`|`0000`|`1010`","`1111 XOR 0101`?|`1010`|`0101`|`1111`","`NOT 1001` in 4 bits?|`0110`|`1001`|`1111`","Any value XOR itself gives?|0|1|The same value","`0001 << 3`?|`1000`|`0100`|`0011`","What is `12 >> 2`?|3|6|48","Shifting left by 1 with no bits lost does what?|Doubles|Halves|Adds 1","-1 in 8 bits is?|`11111111`|`10000001`|`00000001`","The range of a signed byte is?|-128 to 127|0 to 255|-255 to 255"],["What is a right angle in degrees?|90|180|45", "Degrees on a straight line?|180|90|360", "Degrees in a full turn?|360|180|100", "An angle under 90° is?|Acute|Obtuse|Right", "Two angles make a right angle. One is 30°. The other?|60°|150°|70°", "Two angles make a straight line. One is 110°. The other?|70°|80°|250°", "The angles of a triangle add to?|180°|360°|90°", "Angles of 50° and 60° leave a third of?|70°|80°|110°", "Each angle of an equilateral triangle?|60°|90°|45°", "An isosceles triangle has at least how many equal sides?|2|0|1", "Area of a 6 by 4 rectangle?|24|20|10", "Perimeter of a 6 by 4 rectangle?|20|24|10", "Area of a triangle with base 8 and height 5?|20|40|13", "Area of a square with side 7?|49|28|14", "Diameter of a circle with radius 5?|10|25|2.5", "Circumference of a circle with radius 3?|`6π`|`9π`|`3π`", "Area of a circle with radius 4?|`16π`|`8π`|`4π`", "Radius of a circle with diameter 12?|6|24|3", "A right triangle has shorter sides 3 and 4. Hypotenuse?|5|7|25", "The longest side of a right triangle is the?|Hypotenuse|Radius|Base"]];
function masteryCard(c,s,n){
 const i=COURSES.indexOf(c),total=MQ[i].length,have=(s.mq||[]).length,open_=n==c.lessons.length,d=document.createElement("div"),b=document.createElement("button");
 d.className="card"+(s.gold?" won":"");
 d.innerHTML=`<span class="status ${s.gold?"gold":have?"active":""}">${s.gold?"★ Golden mastery":!open_?"Locked":have?"In progress":"Not started"}</span><h2>${c.name}</h2><div class="bar"><i style="width:${have/total*100}%${s.gold?";background:#e8b923":""}"></i></div><small>${have} of ${total} questions answered correctly</small><div class="row"></div>`;
 b.className="main";b.textContent=!open_&&!s.gold?"Locked: finish all lessons":have==total?"Practice again":have?"Continue mastery":"Start mastery";
 b.onclick=()=>open_||s.gold?mastery(i):lockLesson(c,s,c.lessons.length);
 d.lastChild.append(b);$("list").append(d);
}
function mastery(i){
 theme(i);
 const c=COURSES[i],total=MQ[i].length;L=c.lessons;KEY=c.key;S=load(KEY);M=null;
 S.mq=S.mq||[];if(S.mq.length>=total){S.mq=[];save()}
 const queue=MQ[i].map((q,k)=>k).filter(k=>!S.mq.includes(k));
 $("title").textContent=c.name+" mastery";$("nav").innerHTML="";$("home").hidden=false;$("reset").hidden=true;
 const ask=()=>{
  $("stats").innerHTML=`${S.mq.length} of ${total} correct<div class="bar"><i style="width:${S.mq.length/total*100}%"></i></div>`;
  if(!queue.length){S.gold=true;save();$("view").innerHTML=`<div class="card won"><h2>★ Golden mastery earned</h2><p>You answered all ${total} questions in ${c.name}.</p></div>`;return}
  const k=queue[0],[q,right,...wrong]=MQ[i][k].split("|"),opts=[right,...wrong].sort(()=>Math.random()-.5);
  $("view").innerHTML=`<h2>${fmt(q)}</h2><div id="opts"></div><p id="fb" aria-live="polite"></p><div class="row"><button class="main" id="sub" disabled>Submit</button></div>`;
  let pick=null;
  opts.forEach(text=>{const b=document.createElement("button");b.className="opt";b.innerHTML=fmt(text);b.onclick=()=>{pick=text;$("sub").disabled=false;[...$("opts").children].forEach(x=>x.classList.toggle("sel",x==b))};$("opts").append(b)});
  $("sub").onclick=()=>{
   const ok=pick==right;record("m"+k,ok);queue.shift();if(ok){S.mq.push(k);save()}else queue.push(k);
   [...$("opts").children].forEach((x,j)=>{x.disabled=true;x.classList.remove("sel");if(opts[j]==right)x.classList.add("ok");else if(opts[j]==pick)x.classList.add("no")});
   $("fb").innerHTML=ok?"Correct.":"Not quite. The answer is "+fmt(right)+". This question will come back.";$("fb").className=ok?"good":"bad";
   const next=document.createElement("button");next.className="main";next.textContent="Continue";next.onclick=ask;$("sub").replaceWith(next);
  };
 };
 ask();
}
const TOPIC=["04111111122233333444","00000111111112223333","00200000011111122221","00000011112222233344","00000011112222333344"];
const EXTRA=[[
"0|Which copies `ebx` into `eax`?|`mov eax, ebx`|`mov ebx, eax`|`add eax, ebx`","0|After `mov esi, 8` and `mov esi, 2`, `esi` holds?|2|8|10","0|How many bits does `eax` hold?|32|16|8",
"1|`eax` is 9. After `sub eax, 9`, which flag is set?|ZF|SF|CF","1|`mov ebx, 6`, `add ebx, ebx`, `sub ebx, 2` leaves what in `ebx`?|10|12|8","1|In `add ecx, edx`, which register changes?|`ecx`|`edx`|Both",
"2|`ecx` is 10. After `imul ecx, 5` it holds?|50|15|2","2|Which adds 1 to `ebx`?|`inc ebx`|`dec ebx`|`imul ebx, 1`","2|`mov edx, 2`, `inc edx`, `imul edx, edx` leaves?|9|5|6",
"3|Which jump means jump if less?|`jl`|`jg`|`je`","3|`cmp eax, ebx` does which calculation?|`eax - ebx`|`eax + ebx`|`eax * ebx`","3|`je` jumps when?|ZF is 1|ZF is 0|SF is 1",
"4|In which order does the stack give values back?|Last in, first out|First in, first out|Smallest first","4|`pop ebx` changes `esp` by?|+4|−4|0","4|`push 3`, `push 4`, `pop eax`, `push 6`, `pop ebx`. `eax` is?|4|3|6"],[
"0|Limit of `x + 7` as x approaches 2?|9|7|2","0|Limit of `(x² − 16)/(x − 4)` as x approaches 4?|8|4|0","0|Limit of `2x²` as x approaches 3?|18|12|36",
"1|Derivative of `x⁶`?|`6x⁵`|`x⁵`|`6x⁶`","1|Derivative of `4x`?|4|`4x`|0","1|If `f(x) = x²`, what is `f'(5)`?|10|25|5",
"2|Derivative of `(x + 4)³`?|`3(x + 4)²`|`(x + 4)²`|`3x²`","2|Derivative of `(2x)³`?|`24x²`|`6x²`|`12x²`","2|The chain rule multiplies by the derivative of the?|Inside|Outside|Constant",
"3|What is `∫4x³ dx`?|`x⁴ + C`|`12x² + C`|`4x⁴ + C`","3|Integral of `3` from 0 to 4?|12|3|7","3|Integration reverses?|Differentiation|Multiplication|Limits"],[
"0|10 V across `2 Ω` gives what current?|5 A|20 A|8 A","0|3 A through `4 Ω` needs what voltage?|12 V|7 V|1.33 V","0|Which opposes current?|Resistance|Voltage|Power",
"1|`2 Ω` and `8 Ω` in series total?|`10 Ω`|`1.6 Ω`|`6 Ω`","1|`20 Ω` and `30 Ω` in parallel total?|`12 Ω`|`50 Ω`|`25 Ω`","1|A parallel total is always?|Less than the smallest resistor|More than the largest resistor|Their average",
"2|4 A at 5 V uses what power?|20 W|9 W|1.25 W","2|6 V across `12 Ω` uses what power?|3 W|0.5 W|72 W","2|A watt measures?|Rate of energy use|Charge|Resistance"],[
"0|What is `0101` in decimal?|5|3|101","0|What is 9 in binary?|`1001`|`1010`|`0111`","0|The rightmost bit is worth?|1|2|0",
"1|What is `0xFF` in decimal?|255|256|30","1|What is `0x1A` in decimal?|26|110|17","1|One hex digit stands for how many bits?|4|8|16",
"2|`1100 OR 0011`?|`1111`|`0000`|`1100`","2|AND gives 1 when?|Both bits are 1|Either bit is 1|The bits differ","2|What does `xor eax, eax` leave in `eax`?|0|1|The same value",
"3|`0110 << 1`?|`1100`|`0011`|`0111`","3|What is `20 >> 1`?|10|40|19","3|Shifting left by 2 multiplies by?|4|2|8",
"4|What is -2 in 8 bits?|`11111110`|`10000010`|`11111101`","4|As a signed byte, `11111100` is?|-4|252|-3","4|To negate in two’s complement, flip the bits and?|Add 1|Subtract 1|Shift left"],["0|An angle of 135° is?|Obtuse|Acute|Right", "0|Half of a right angle is?|45°|90°|30°", "0|Three equal angles make a full turn. Each is?|120°|90°|60°", "1|Angles of 20° and 30° leave a third of?|130°|50°|150°", "1|A triangle with three equal sides is?|Equilateral|Isosceles only|Right", "1|How many right angles can a triangle have at most?|1|2|3", "2|Area of a 9 by 2 rectangle?|18|22|11", "2|Perimeter of a square with side 5?|20|25|10", "2|Area of a triangle with base 6 and height 6?|18|36|12", "3|Diameter is how many times the radius?|2|3.14|4", "3|Circumference of a circle with diameter 8?|`8π`|`16π`|`4π`", "3|Area of a circle with radius 2?|`4π`|`2π`|`8π`", "4|Shorter sides 5 and 12. Hypotenuse?|13|17|15", "4|Which set forms a right triangle?|6, 8, 10|2, 3, 4|5, 5, 5", "4|Hypotenuse 10, one side 6. Other side?|8|4|16"]];
function record(id,ok){
 S.miss=S.miss||{};S.seen=S.seen||[0,0];S.seen[1]++;if(ok)S.seen[0]++;
 const w=ok?(S.miss[id]||0)-1:Math.min((S.miss[id]||0)+2,6);
 if(w>0)S.miss[id]=w;else delete S.miss[id];save();
}
function pool(i,s){
 const all=[],add=(id,l,q)=>{if(s.done[l])all.push({id,l,q})};
 COURSES[i].lessons.forEach((x,l)=>x.q.forEach(([q,o,a],j)=>add("l"+l+"-"+j,l,[q,o[a],...o.filter((v,k)=>k!=a)])));
 MQ[i].forEach((t,k)=>add("m"+k,+TOPIC[i][k],t.split("|")));
 EXTRA[i].forEach((t,k)=>{const [l,...q]=t.split("|");add("e"+k,+l,q)});
 return all;
}
function practiceCard(c,s,n){
 const i=COURSES.indexOf(c),items=pool(i,s),miss=s.miss||{},seen=s.seen||[0,0],by={};
 items.forEach(x=>{if(miss[x.id])by[x.l]=(by[x.l]||0)+miss[x.id]});
 const weak=Object.keys(by).sort((a,b)=>by[b]-by[a])[0],review=items.filter(x=>miss[x.id]).length;
 const d=document.createElement("div"),b=document.createElement("button");d.className="card";
 d.innerHTML=`<h2>${c.name}</h2><div class="bar"><i style="width:${n/c.lessons.length*100}%"></i></div><small>${n} of ${c.lessons.length} lessons done<br>Accuracy: ${seen[1]?Math.round(seen[0]/seen[1]*100)+"% of "+seen[1]+" answers":"no answers tracked yet"}<br>To review: ${review}${weak===undefined?"":"<br>Weakest lesson: "+c.lessons[weak].t}</small><div class="row"></div>`;
 b.className="main";b.textContent=items.length?"Start practice":"Locked: finish lesson 1";b.onclick=()=>items.length?practice(i):lockLesson(c,s,1);
 d.lastChild.append(b);$("list").append(d);
}
function practice(i){
 theme(i);
 const c=COURSES[i];L=c.lessons;KEY=c.key;S=load(KEY);M=null;
 const miss=S.miss||{},mix=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
 const items=mix(pool(i,S)),bad=items.filter(x=>miss[x.id]).sort((a,b)=>miss[b.id]-miss[a.id]).slice(0,7);
 const round=mix([...bad,...items.filter(x=>!bad.includes(x))].slice(0,10));
 let at=0,score=0;
 $("title").textContent=c.name+" practice";$("nav").innerHTML="";$("home").hidden=false;$("reset").hidden=true;
 const ask=()=>{
  if(at==round.length){$("stats").textContent="Round complete";$("view").innerHTML=`<h2>${score} of ${round.length} correct</h2><button class="main" id="again">Practice again</button>`;$("again").onclick=()=>practice(i);return}
  const x=round[at],[q,right,...wrong]=x.q,opts=mix([right,...wrong]);
  $("stats").textContent="Question "+(at+1)+" of "+round.length+(miss[x.id]?" · review":"");
  $("view").innerHTML=`<h2>${fmt(q)}</h2><div id="opts"></div><p id="fb" aria-live="polite"></p><div class="row"><button class="main" id="sub" disabled>Submit</button></div>`;
  let choice=null;
  opts.forEach(text=>{const b=document.createElement("button");b.className="opt";b.innerHTML=fmt(text);b.onclick=()=>{choice=text;$("sub").disabled=false;[...$("opts").children].forEach(y=>y.classList.toggle("sel",y==b))};$("opts").append(b)});
  $("sub").onclick=()=>{
   const good=choice==right;record(x.id,good);score+=good;at++;
   [...$("opts").children].forEach((y,j)=>{y.disabled=true;y.classList.remove("sel");if(opts[j]==right)y.classList.add("ok");else if(opts[j]==choice)y.classList.add("no")});
   $("fb").innerHTML=good?"Correct.":"Not quite. The answer is "+fmt(right)+".";$("fb").className=good?"good":"bad";
   const next=document.createElement("button");next.className="main";next.textContent="Continue";next.onclick=ask;$("sub").replaceWith(next);
  };
 };
 ask();
}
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
  if(tab=="practice")return practiceCard(c,s,n);
  if(tab=="mastery")return masteryCard(c,s,n);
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

function assemble(src){
 const prog=[],labels={};
 src.split("\n").forEach((raw,i)=>{
  let s=raw.split(";")[0].trim().toLowerCase(),m;
  if(m=s.match(/^([a-z_]\w*):/)){if(Object.hasOwn(labels,m[1]))throw Error("Line "+(i+1)+": label “"+m[1]+"” is used twice");labels[m[1]]=prog.length;s=s.slice(m[0].length).trim()}
  if(!s)return;
  const op=s.split(/\s+/)[0],a=s.slice(op.length).split(",").map(x=>x.trim()).filter(Boolean);
  prog.push({op,a,line:i+1,s});
 });
 const num=x=>/^-?(0x[0-9a-f]+|\d+)$/.test(x);
 for(const p of prog){
  const fail=t=>{throw Error("Line "+p.line+": "+t)};
  if(p.a.some(x=>num(x)&&Math.abs(Number(x.replace("-","")))>(x[0]=="-"?0x80000000:0xffffffff)))fail("number does not fit in 32 bits");
  if(p.op=="push"){if(p.a.length!=1||!(R.includes(p.a[0])||num(p.a[0])))fail("push needs one register or number")}
  else if(p.op=="pop"){if(p.a.length!=1||!R.includes(p.a[0]))fail("pop needs one register")}
  else if(/^(jmp|je|jne|jg|jl|jge|jle)$/.test(p.op)){if(p.a.length!=1||!Object.hasOwn(labels,p.a[0]))fail("jump needs an existing label")}
  else if(/^(inc|dec)$/.test(p.op)){if(p.a.length!=1||!R.includes(p.a[0]))fail(p.op+" needs one register")}
  else if(/^(mov|add|sub|imul|and|or|xor|cmp)$/.test(p.op)){if(p.a.length!=2||!R.includes(p.a[0])||!(R.includes(p.a[1])||num(p.a[1])))fail("use "+p.op+" register, register or number")}
  else fail("unknown instruction “"+p.op+"”");
 }
 return{prog,labels}
}
const regs=()=>({...Object.fromEntries(R.map(x=>[x,0])),esp:TOP,...L[cur].init});
const val=(r,x)=>R.includes(x)?r[x]|0:(x[0]=="-"?-Number(x.slice(1)):Number(x))|0;
function machine(src){return{...assemble(src),src,mem:{},r:regs(),f:{ZF:0,SF:0,CF:0,OF:0},pc:0,n:0,hot:""}}
function tick(m){
 const p=m.prog[m.pc++];m.n++;m.hot="";
 const {op,a}=p,{r,f}=m;
 if(op[0]=="j"){
  const lt=f.SF!=f.OF,go={jmp:1,je:f.ZF,jne:!f.ZF,jg:!f.ZF&&!lt,jl:lt,jge:!lt,jle:f.ZF||lt}[op];
  if(go)m.pc=m.labels[a[0]];return}
 if(op=="push"||op=="pop"){
  const at=op=="push"?r.esp-4:r.esp;
  if(op=="pop"&&r.esp==TOP)throw Error("Line "+p.line+": the stack is empty, nothing to pop");
  if(at<LOW||at>=TOP||at%4)throw Error("Line "+p.line+": "+(op=="push"&&at==LOW-4?"stack overflow":"esp does not point into the stack"));
  if(op=="push"){m.mem[at]=val(r,a[0]);r.esp=at;m.hot="esp"}
  else{const v=m.mem[at]|0;r.esp+=4;r[a[0]]=v;m.hot=a[0]+" esp"}
  return}
 const d=a[0],x=r[d]|0;
 let y=1;
 if(a[1]!==undefined)y=val(r,a[1]);
 if(op=="mov"){r[d]=y;m.hot=d;return}
 let v,full;
 if(op=="add"||op=="inc"){full=x+y;v=full|0;f.OF=+(full!=v);if(op=="add")f.CF=+((x>>>0)+(y>>>0)>0xffffffff)}
 else if(op=="sub"||op=="dec"||op=="cmp"){full=x-y;v=full|0;f.OF=+(full!=v);if(op!="dec")f.CF=+((x>>>0)<(y>>>0))}
 else if(op=="imul"){v=Math.imul(x,y);f.CF=f.OF=+(BigInt(x)*BigInt(y)!=BigInt(v));r[d]=v;m.hot=d;return}
 else{v=op=="and"?x&y:op=="or"?x|y:x^y;f.CF=f.OF=0}
 f.ZF=+(v==0);f.SF=+(v<0);
 if(op!="cmp"){r[d]=v;m.hot=d}
}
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
  if(all||!M||M.src!==src||M.pc>=M.prog.length)M=machine(src);
  const only=L[cur].only,bad=only&&M.prog.find(p=>!only.includes(p.op));
  if(bad){M=null;return show("Line "+bad.line+": this task allows only "+only.join(" and ")+".","bad")}
  if(!M.prog.length)return show("Write at least one instruction first.","bad");
  do{if(M.pc<M.prog.length)tick(M);if(M.n>10000)throw Error("Stopped after 10,000 steps. Your loop may never end.")}while(all&&M.pc<M.prog.length);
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
